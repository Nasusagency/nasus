import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { LISTA_PUESTOS } from "@/lib/academia/futbol";
import type { Distribuidora } from "@/lib/academia/distribuidora-mundo";
import type { Empresa } from "@/lib/academia/empresa-mundo";
import { EDICION, guionDe, type Guion, type Origen } from "@/lib/academia/guion";
import { abrirDia, actuar, cerrarDia, cerrarPorJunta, entrar, mandarEscrito, nuevaSemana, vistaGuia, type Accion, type Semana } from "@/lib/academia/semana";
import { azar, frasesDe } from "./academia-robots";

/**
 * La edición de una historia es como la de un libro. Si aquí falla una huella, cambió lo que pasa o lo que cuesta algo: súbele uno a
 * `EDICION` (lib/academia/guion.ts) y agrega aquí la huella nueva, sin borrar la anterior. Corregir un texto no la mueve.
 */
const HUELLAS: Record<Guion["tipo"], Record<number, string>> = {
  club: { 1: "e3fff91b4b3a2187" },
  empresa: { 1: "478ef34b6643048c" },
  distribuidora: { 1: "2df365f36784584c" },
};

const T0 = Date.UTC(2027, 0, 11, 20);
const E = (giro: string, lugar: string, problema: string) => ({ giro, lugar, problema }) as Empresa, D = (giro: string, lugar: string, problema: string) => ({ tipo: "distribuidora", giro, lugar, problema }) as Distribuidora;
const MUESTRA: Record<Guion["tipo"], Origen[]> = {
  club: [1, 2, 3].map((semilla) => ({ semilla })),
  empresa: [E("globos", "oslo", "rival"), E("pasteles", "guadalajara", "deuda"), E("robots", "luna", "mala-fama"), E("jabones", "merida", "desconocida"), E("comics", "cairo", "equipo")].map((empresa, i) => ({ semilla: i + 1, empresa })),
  distribuidora: [D("medicinas", "guadalajara", "desorden"), D("refacciones", "leon", "enojados"), D("abarrotes", "veracruz", "cartera"), D("utiles", "toluca", "clientes"), D("limpieza", "merida", "cansados")].map((empresa, i) => ({ semilla: i + 1, empresa })),
};
/** Solo números y claves: lo que lleva espacios es texto para leer, y cambiarlo no cambia lo que pasa. `platica` es para la familia. */
const hueso = (x: unknown) => JSON.stringify(x, (k, y) => (k === "platica" ? undefined : typeof y === "string" && /[\s¿¡]/.test(y) ? "" : typeof y === "function" ? undefined : y));

/** Una partida completa sin azar: cinco personas que escogen siempre igual, para que lo único que pueda moverla sea la historia. */
function corre(o: Origen, w: number): unknown {
  const g = guionDe(o), az = azar(o.semilla * 31 + w); let e: Semana = { ...nuevaSemana({ nombre: "X", color: "#00f2ff", ritmo: "guia", semilla: o.semilla, empresa: o.empresa }), semilla: o.semilla }; const van: unknown[] = [];
  const haz = (p: (typeof LISTA_PUESTOS)[number], a: Accion) => { const r = actuar(e, p, a, T0); if (!r.error) e = r.e; return !r.error; };
  for (const p of LISTA_PUESTOS) e = entrar(e, p, `A-${p}`, `h-${p}`).e;
  for (let d = 0; d < g.dias; d++) {
    e = abrirDia(e, T0).e; for (const p of LISTA_PUESTOS) if (!haz(p, { a: "fichar", lugar: az() < 0.75 ? "oficina" : "casa" })) haz(p, { a: "fichar", lugar: "oficina" });
    for (const a of g.acuerdos) if (a.dia === d + 1) { const gente = [...new Set([...a.firman, ...LISTA_PUESTOS])].slice(0, Math.max(2, a.firman.length)), n = Math.floor(az() * 3); e = cerrarPorJunta(e, { id: a.id, dia: a.dia, opcion: ((n + w) % 3) as 0 | 1 | 2, gente, firmaron: a.firman, lejos: gente.filter((p) => e.jugadores[p]!.lugar === "casa"), ganadas: 4, rondas: 6, cara: gente.slice(0, 1), juntos: 16 * 60_000 }, T0).e; }
    for (const p of LISTA_PUESTOS) {
      const { arma, escribe } = g.turnos[p][d].tarea, bien = [0, 1, 2].map((k) => (k + d + w) % 4 !== 0), i = Math.floor(az() * 3);
      if (arma) haz(p, { a: "arma", frases: frasesDe(arma, bien) }); else if (escribe) e = mandarEscrito(e, p, bien).e;
      else for (const k of [i, (i + 1) % 3, (i + 2) % 3]) if (haz(p, { a: "tarea", i: k })) break;
      const v = g.visita?.(p, d + 1, e.jugadores[p]!.lugar === "casa"); if (v) haz(p, { a: "visita", i: Math.floor(az() * v.opciones.length) });
      // Con los pendientes: uno de cada cuatro se queda sin contestar, para que también cuente lo que pasa cuando se pasa la fecha.
      for (const a of g.bandeja ?? []) if (e.asuntos?.[a.id]?.de === p && !e.asuntos[a.id].fin && (a.dia + w + a.id.length) % 4) { if (a.falta && a.dia === d + 1) haz(p, { a: "asunto", id: a.id, hace: "preguntar" }); else haz(p, { a: "asunto", id: a.id, hace: "resolver", i: (a.sirve + w) % 3 }); }
      haz(p, { a: "reporte", contar: e.jugadores[p]!.hechos.flatMap((_, k) => ((k + w) % 2 ? [] : [k])) });
    }
    if (e.fase === "abierto") e = cerrarDia(e, T0);
    van.push([e.caja, e.aficion, e.animo, e.confianza, e.fuerza, e.deuda, [...e.banderas].sort(), e.noche.map((n) => n.monto ?? 0), LISTA_PUESTOS.map((p) => [e.jugadores[p]!.jefe, e.jugadores[p]!.equipo])]);
  }
  const c = g.cierre(e); return [van, c.partido, c.pedido, g.compromisos(e)];
}
const huella = (os: Origen[]) => {
  const h = createHash("sha256");
  for (const o of os) { const g = guionDe(o), az = azar(o.semilla); h.update(hueso([g.dias, g.empieza, g.debe ?? 0, g.turnos, g.acuerdos, g.titulares, g.listas.length, g.pings, g.problemas.map((p) => p(az)), ...(g.bandeja ? [g.bandeja] : [])])); for (const w of [0, 1, 2]) h.update(hueso(corre(o, w))); }
  return h.digest("hex").slice(0, 16);
};

test("la edición de cada historia dice la verdad: si cambia lo que pasa o lo que cuesta algo, sube", () => {
  for (const tipo of ["club", "empresa", "distribuidora"] as const) {
    const h = huella(MUESTRA[tipo]), van = HUELLAS[tipo], hoy = EDICION[tipo];
    assert.equal(h, huella(MUESTRA[tipo]), "la misma historia sale siempre igual"); assert.deepEqual(Object.keys(van).map(Number), Array.from({ length: hoy }, (_, i) => i + 1), `${tipo}: cada edición guarda su huella`);
    assert.equal(h, van[hoy], `${tipo}: cambió lo que pasa en la historia. Súbele uno a EDICION.${tipo} y agrega ${hoy + 1}: "${h}"`); assert.equal(new Set(Object.values(van)).size, hoy, "dos ediciones con la misma huella son la misma");
  }
});

test("la huella nota una consecuencia distinta y no nota una coma", () => {
  const o = MUESTRA.empresa[0], g = guionDe(o), h = huella([o]), a = g.acuerdos[0].opciones[0] as { efecto: { caja?: number }; paso: string }, antes = { caja: a.efecto.caja, paso: a.paso };
  try { a.paso = `${antes.paso} Y ya.`; assert.equal(huella([o]), h); a.efecto.caja = (antes.caja ?? 0) - 3_000; assert.notEqual(huella([o]), h); }
  finally { a.efecto.caja = antes.caja; if (antes.caja === undefined) delete a.efecto.caja; a.paso = antes.paso; } assert.equal(huella([o]), h);
});

test("cada partida guarda con qué edición empezó y quien guía se entera si cambió a la mitad", () => {
  for (const o of [MUESTRA.club[0], MUESTRA.empresa[0], MUESTRA.distribuidora[0]]) {
    const e = nuevaSemana({ nombre: "X", color: "#00f2ff", ritmo: "guia", semilla: 1, empresa: o.empresa }), hoy = EDICION[guionDe(e).tipo];
    assert.equal(e.edicion, hoy); assert.deepEqual(vistaGuia(e).edicion, { suya: hoy, hoy }); assert.deepEqual(vistaGuia({ ...e, edicion: hoy - 1 }).edicion, { suya: hoy - 1, hoy });
  }
  assert.match(readFileSync("app/academia/semana/Guia.tsx", "utf8"), /s\.edicion\.suya !== s\.edicion\.hoy/); assert.match(readFileSync("app/api/academia/semana/datos/route.ts", "utf8"), /Edición \$\{e\.edicion \?\? 1\} de la historia, semilla/);
});
