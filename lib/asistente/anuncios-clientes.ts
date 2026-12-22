/**
 * Clientes por anuncio (Pro Max). Puro: sin red ni base. Une tres cosas que ya existen: el anuncio con el que alguien
 * escribió al WhatsApp del negocio, su ficha en «Clientes» (por teléfono) y sus compras registradas. Una compra cuenta
 * para el último anuncio que la persona abrió antes de comprar. Sin compras no hay costo por cliente: nunca se inventa.
 */
import { canonicoNumero, normalizar, redondear, type Movimiento } from "./core";
import type { MetricaAnuncio } from "./anuncios";

export interface Origen { id: string; contacto: string; nombre: string | null; anuncio_id: string; titulo: string | null; campana_id: string | null; campana: string | null; created_at: string }
export interface FilaClientes { clave: string; nombre: string; personas: number; clientes: number; ventas: number; gasto: number | null; moneda: string; costoCliente: number | null }
export interface ClientesPorAnuncio { filas: FilaClientes[]; sinLigar: Array<{ id: string; nombre: string | null; termina: string }> }

export function clientesPorAnuncio(origenes: Origen[], contactos: Array<{ nombre: string; clave: string; telefono: string | null }>, movs: Movimiento[], metricas: MetricaAnuncio[], desde: string): ClientesPorAnuncio {
  const claves = new Map<string, Set<string>>();
  for (const c of contactos) {
    const n = c.telefono ? canonicoNumero(c.telefono) : "";
    if (n) claves.set(n, (claves.get(n) ?? new Set<string>()).add(c.clave));
  }
  const ventas = new Map<string, Array<{ t: number; monto: number }>>();
  for (const m of movs) {
    if (m.tipo !== "salida" || m.anulado_at || !m.contraparte) continue;
    const k = normalizar(m.contraparte).slice(0, 80);
    ventas.set(k, [...(ventas.get(k) ?? []), { t: Date.parse(m.created_at), monto: Number(m.monto ?? 0) }]);
  }
  const grupos = new Map<string, FilaClientes & { _p: Set<string>; _c: Set<string> }>();
  const porPersona = new Map<string, Origen[]>();
  for (const o of origenes) {
    const persona = canonicoNumero(o.contacto) || o.contacto;
    porPersona.set(persona, [...(porPersona.get(persona) ?? []), o]);
  }
  const sinLigar: ClientesPorAnuncio["sinLigar"] = [];
  for (const [persona, lista] of porPersona) {
    lista.sort((a, b) => a.created_at.localeCompare(b.created_at));
    for (const o of lista) {
      const clave = o.campana_id ?? `ad:${o.anuncio_id}`;
      const g = grupos.get(clave) ?? { clave, nombre: o.campana ?? o.titulo ?? `Anuncio …${o.anuncio_id.slice(-4)}`, personas: 0, clientes: 0, ventas: 0, gasto: null, moneda: "MXN", costoCliente: null, _p: new Set<string>(), _c: new Set<string>() };
      g._p.add(persona);
      grupos.set(clave, g);
    }
    const suyas = claves.get(persona);
    if (!suyas) { const u = lista[lista.length - 1]; sinLigar.push({ id: u.id, nombre: u.nombre, termina: persona.slice(-4) }); continue; }
    for (const v of [...suyas].flatMap((k) => ventas.get(k) ?? [])) {
      const o = lista.findLast((x) => Date.parse(x.created_at) <= v.t);
      if (!o) continue;
      const g = grupos.get(o.campana_id ?? `ad:${o.anuncio_id}`)!;
      g._c.add(persona); g.ventas += v.monto;
    }
  }
  const gasto = new Map<string, { gasto: number; moneda: string }>();
  for (const m of metricas) if (m.plataforma === "meta" && m.fecha >= desde) gasto.set(m.campana_id, { gasto: (gasto.get(m.campana_id)?.gasto ?? 0) + Number(m.gasto), moneda: m.moneda });
  const filas = [...grupos.values()].map(({ _p, _c, ...g }) => {
    const x = gasto.get(g.clave);
    return { ...g, personas: _p.size, clientes: _c.size, ventas: redondear(g.ventas, 2), gasto: x ? redondear(x.gasto, 2) : null, moneda: x?.moneda ?? "MXN", costoCliente: x && _c.size ? redondear(x.gasto / _c.size, 2) : null };
  }).sort((a, b) => b.ventas - a.ventas || b.clientes - a.clientes || b.personas - a.personas);
  return { filas, sinLigar: sinLigar.reverse().slice(0, 20) };
}
