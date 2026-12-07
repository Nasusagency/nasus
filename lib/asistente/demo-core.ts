/**
 * Demo en vivo de la página (sin registro): el estado vive en el navegador y viaja en cada mensaje.
 * Nada se guarda en el servidor. Parte pura (sin red): aplica lo que decidió la IA sobre el estado.
 */
import {
  fmtCantidad, fmtMonto, formatearFaltantes, formatearFechaMX, parseFechaRecordatorio, formatearDeudas, formatearRegistro, formatearStock, normalizar, redondear, sanitizarMovimientos,
  type FilaStock, type LineaRegistro, type Saldo,
} from "./core";

export const DEMO_MAX_PRODUCTOS = 30;
export const DEMO_MAX_DEUDAS = 30;
export const DEMO_MAX_MENSAJES = 12;
export const DEMO_MAX_CITAS = 20;

/** Qué quiere llevar la persona: cambia el saludo, los ejemplos y, en «citas», agrega la agenda. */
export type Giro = "inventario" | "pedidos" | "citas";
export const esGiro = (v: unknown): v is Giro => v === "inventario" || v === "pedidos" || v === "citas";

export interface DemoProducto { nombre: string; unidad: string; stock: number }
export interface DemoDeuda { contraparte: string; saldo: number }
export interface DemoCita { texto: string; cuando: string }
export interface DemoEstado { productos: DemoProducto[]; deudas: DemoDeuda[]; citas: DemoCita[]; n: number }
export interface UsoHerramienta { name: string; input: Record<string, unknown> }

export const estadoVacio = (): DemoEstado => ({ productos: [], deudas: [], citas: [], n: 0 });

const cadena = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const numero = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 1e9 ? v : 0);

/** El estado viene del navegador: no se confía en su forma ni en su tamaño. */
export function sanearEstado(raw: unknown): DemoEstado {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const productos = (Array.isArray(o.productos) ? o.productos : []).slice(0, DEMO_MAX_PRODUCTOS).flatMap((p) => {
    const x = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
    const nombre = cadena(x.nombre, 80);
    return nombre ? [{ nombre, unidad: cadena(x.unidad, 20) || "pza", stock: redondear(numero(x.stock)) }] : [];
  });
  const deudas = (Array.isArray(o.deudas) ? o.deudas : []).slice(0, DEMO_MAX_DEUDAS).flatMap((d) => {
    const x = (d && typeof d === "object" ? d : {}) as Record<string, unknown>;
    const contraparte = cadena(x.contraparte, 80);
    const saldo = redondear(numero(x.saldo), 2);
    return contraparte && saldo > 0 ? [{ contraparte, saldo }] : [];
  });
  const citas = (Array.isArray(o.citas) ? o.citas : []).slice(0, DEMO_MAX_CITAS).flatMap((c) => {
    const x = (c && typeof c === "object" ? c : {}) as Record<string, unknown>;
    const texto = cadena(x.texto, 200);
    const cuando = cadena(x.cuando, 40);
    return texto && !Number.isNaN(Date.parse(cuando)) ? [{ texto, cuando: new Date(cuando).toISOString() }] : [];
  });
  return { productos, deudas, citas, n: Math.max(0, Math.min(1000, Math.round(numero(o.n)))) };
}

const filtrar = (texto: unknown) => (typeof texto === "string" ? texto.trim() : "");
const coincide = (a: string, b: string) => { const x = normalizar(a), y = normalizar(b); return !!x && !!y && (x.includes(y) || y.includes(x)); };

const FUERA_DE_DEMO = "Eso lo hace la versión completa por WhatsApp. Pruébala 5 días gratis con tu número.";

export function aplicarUsos(entrada: DemoEstado, usos: UsoHerramienta[], ahora: Date = new Date()): { respuesta: string; estado: DemoEstado } {
  const estado: DemoEstado = { productos: entrada.productos.map((p) => ({ ...p })), deudas: entrada.deudas.map((d) => ({ ...d })), citas: entrada.citas.map((c) => ({ ...c })), n: entrada.n };
  const agenda = () => estado.citas.slice().sort((a, b) => a.cuando.localeCompare(b.cuando));
  const partes: string[] = [];

  for (const uso of usos.slice(0, 4)) {
    const input = uso.input ?? {};
    switch (uso.name) {
      case "registrar_movimientos": {
        const items = sanitizarMovimientos(input.movimientos);
        if (!items.length) { partes.push("No alcancé a entender qué registrar. ¿Me dices producto y cantidad? Por ejemplo: «Entraron 50 kg de azúcar»."); break; }
        const lineas: LineaRegistro[] = [];
        const rechazados: string[] = [];
        for (const item of items) {
          let prod = estado.productos.find((p) => normalizar(p.nombre) === normalizar(item.producto));
          let nuevo = false;
          if (!prod) {
            if (estado.productos.length >= DEMO_MAX_PRODUCTOS) { rechazados.push(item.producto); continue; }
            prod = { nombre: item.producto, unidad: item.unidad, stock: 0 };
            estado.productos.push(prod);
            nuevo = true;
          }
          prod.stock = redondear(prod.stock + (item.tipo === "entrada" ? item.cantidad : -item.cantidad));
          if (item.fiado && item.monto && item.contraparte) {
            const d = estado.deudas.find((x) => normalizar(x.contraparte) === normalizar(item.contraparte!));
            if (d) d.saldo = redondear(d.saldo + item.monto, 2);
            else if (estado.deudas.length < DEMO_MAX_DEUDAS) estado.deudas.push({ contraparte: item.contraparte, saldo: item.monto });
          }
          estado.n++;
          lineas.push({ tipo: item.tipo, cantidad: item.cantidad, unidad: prod.unidad, producto: prod.nombre, contraparte: item.contraparte, monto: item.monto, fiado: item.fiado, stock: prod.stock, aviso: prod.stock < 0, nuevo });
        }
        if (lineas.length) partes.push(formatearRegistro(lineas, estado.n, null).split("\n").slice(0, -1).join("\n"));
        if (rechazados.length) partes.push(`En la demo solo caben ${DEMO_MAX_PRODUCTOS} productos.`);
        break;
      }
      case "consultar_stock": {
        const filtro = filtrar(input.producto);
        let filas: FilaStock[] = estado.productos.map((p) => ({ producto: { id: p.nombre, nombre: p.nombre, unidad: p.unidad, stock_minimo: null }, stock: p.stock, bajo: p.stock < 0 }));
        if (input.faltantes === true && !filtro) { partes.push(formatearFaltantes(filas)); break; }
        if (filtro) {
          filas = filas.filter((f) => coincide(f.producto.nombre, filtro));
          if (!filas.length) { partes.push(`No tengo registrado «${filtro}». Dime cuánto tienes, por ejemplo: «Tengo 20 kg de ${filtro}».`); break; }
        }
        partes.push(formatearStock(filas, filtro || undefined));
        break;
      }
      case "consultar_deudas": {
        const filtro = filtrar(input.contraparte);
        const saldos: Saldo[] = estado.deudas.filter((d) => !filtro || coincide(d.contraparte, filtro)).sort((a, b) => b.saldo - a.saldo);
        partes.push(formatearDeudas(saldos, filtro || undefined));
        break;
      }
      case "registrar_pago": {
        const contraparte = cadena(input.contraparte, 80);
        const monto = numero(input.monto);
        if (!contraparte || monto <= 0) { partes.push("¿Quién pagó y cuánto? Por ejemplo: «Don Juan pagó $200»."); break; }
        const d = estado.deudas.find((x) => coincide(x.contraparte, contraparte));
        if (d) d.saldo = redondear(d.saldo - monto, 2);
        estado.deudas = estado.deudas.filter((x) => x.saldo > 0.009);
        const resta = d && d.saldo > 0.009 ? d.saldo : 0;
        partes.push(`💵 Pago de ${contraparte}: ${fmtMonto(monto)}.\n${resta ? `Todavía debe ${fmtMonto(resta)}.` : "No le queda deuda registrada."}`);
        break;
      }
      case "resumen": {
        const total = estado.deudas.reduce((s, d) => s + d.saldo, 0);
        const faltan = estado.productos.filter((p) => p.stock <= 0).length;
        partes.push([
          `📊 Resumen del día: ${estado.n} movimientos, ${estado.productos.length} productos.`,
          ...(faltan ? [`Se acabaron ${faltan} producto${faltan === 1 ? "" : "s"}.`] : []),
          estado.deudas.length ? `Pendiente de cobro: ${fmtMonto(redondear(total, 2))} (${estado.deudas.length}).` : "Nadie te debe nada.",
          ...(estado.citas.length ? [`Pendientes en tu agenda: ${estado.citas.length}.`] : []),
        ].join("\n"));
        break;
      }
      case "recordar": {
        const texto = cadena(input.texto, 200);
        const cuando = parseFechaRecordatorio(input.cuando, ahora);
        if (!texto) { partes.push("¿Qué quieres que agende?"); break; }
        if (!cuando) { partes.push("¿Para cuándo? Dímelo con día y hora, por ejemplo: «mañana a las 10»."); break; }
        if (estado.citas.length >= DEMO_MAX_CITAS) { partes.push(`En la demo caben ${DEMO_MAX_CITAS} citas.`); break; }
        estado.citas.push({ texto, cuando: cuando.toISOString() });
        partes.push(`📅 Agendado el ${formatearFechaMX(cuando)}:\n${texto}\nEn tu WhatsApp te aviso a esa hora.`);
        break;
      }
      case "consultar_recordatorios": {
        const lista = agenda();
        partes.push(lista.length ? `📅 Tu agenda:\n${lista.map((c, i) => `${i + 1}. ${formatearFechaMX(new Date(c.cuando))} — ${c.texto}`).join("\n")}` : "No tienes nada agendado. Dime, por ejemplo: «Agenda a Laura mañana a las 5».");
        break;
      }
      case "cancelar_recordatorio": {
        const lista = agenda();
        const pos = typeof input.posicion === "number" ? Math.round(input.posicion) : 0;
        const q = filtrar(input.texto);
        const objetivo = pos >= 1 && pos <= lista.length ? lista[pos - 1] : q ? lista.find((c) => coincide(c.texto, q)) : undefined;
        if (!objetivo) { partes.push(lista.length ? "No encontré esa cita. Pregúntame «¿Qué citas tengo?» y dime el número." : "No tienes nada agendado."); break; }
        estado.citas.splice(estado.citas.findIndex((c) => c.texto === objetivo.texto && c.cuando === objetivo.cuando), 1);
        partes.push(`Listo, cancelé: ${objetivo.texto}`);
        break;
      }
      case "responder": partes.push(cadena(input.texto, 600)); break;
      default: partes.push(FUERA_DE_DEMO);
    }
  }
  return { respuesta: partes.filter(Boolean).join("\n\n") || "¿Me lo escribes con producto y cantidad?", estado };
}

export { fmtCantidad };
