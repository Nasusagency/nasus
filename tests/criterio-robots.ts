/** Robots que llevan una sesión completa de Nasus Criterio. Cada cosa que escriben lleva su marca, para saber si se le coló a alguien. */
import assert from "node:assert/strict";
import { LISTA_CLASES, MOMENTOS, type Momento } from "@/lib/criterio/caso";
import { casoDe } from "@/lib/criterio/casos";
import { LISTA_APORTES, VOLVERIA } from "@/lib/criterio/comun";
import { actuar, entrar, moderar, nuevaSesion, pasoDe, vista, type Sesion } from "@/lib/criterio/sesion";

export const T0 = Date.UTC(2027, 0, 11, 20);
export const azar = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export type Az = () => number;
const de = <T,>(az: Az, x: readonly T[]) => x[Math.floor(az() * x.length)];
export const marca = (id: string, que: string) => `marca ${que} de ${id} zz`;

export const ok = (e: Sesion, id: string, x: Record<string, unknown>) => { const r = actuar(e, id, x); assert.equal(r.error, undefined, `${id} ${JSON.stringify(x)}: ${r.error}`); return r.e; };
export const no = (e: Sesion, id: string, x: Record<string, unknown>, re: RegExp) => { const r = actuar(e, id, x); assert.match(r.error ?? "", re, JSON.stringify(x)); assert.equal(r.e, e, "un error no cambia nada"); };
export const manda = (e: Sesion, x: Record<string, unknown>, t = T0) => { const r = moderar(e, x, t); assert.equal(r.error, undefined, `${JSON.stringify(x)}: ${r.error}`); return r.e; };
export const noManda = (e: Sesion, x: Record<string, unknown>, re: RegExp) => { const r = moderar(e, x, T0); assert.match(r.error ?? "", re, JSON.stringify(x)); assert.equal(r.e, e); };

export function nueva(cuantos: number, semilla = 7, caso = "sillas"): Sesion {
  let e = nuevaSesion({ nombre: "Prueba", caso, semilla }, T0);
  for (let i = 1; i <= cuantos; i++) { const r = entrar(e, { nombre: `Persona ${i}` }, `huella-secreta-${i}`); assert.equal(r.error, undefined); assert.equal(r.id, `p${i}`); e = r.e; }
  return e;
}

/** Hace lo que le toca en la pantalla donde va. */
export function juega(e: Sesion, id: string, az: Az, opcion?: string): Sesion {
  const c = casoDe(e.caso), p = e.personas.find((q) => q.id === id)!, m = (q: string) => marca(id, q), seguro = 1 + Math.floor(az() * 5);
  switch (pasoDe(e, p)) {
    case "papeles": case "nuevos": case "mil": return ok(e, id, { a: "cierra", que: pasoDe(e, p) });
    case "sabes": { const s = c.sabes.find((x) => !p.sabes[x.id]); return s ? ok(e, id, { a: "sabe", id: s.id, clase: de(az, LISTA_CLASES) }) : ok(e, id, { a: "cierra", que: "sabes" }); }
    case "llamadas": { const l = c.llamadas.filter((x) => !p.llamo.includes(x.id)); return p.llamo.length < c.alcanza && az() < 0.9 ? ok(e, id, { a: "llama", id: de(az, l).id }) : ok(e, id, { a: "cierra", que: "llamadas" }); }
    case "decide": return ok(e, id, { a: "decide", opcion: opcion ?? de(az, c.opciones).id, pesa: [de(az, c.pesan)], razon: m("razon"), cuesta: m("cuesta"), cambiaria: m("cambiaria"), seguro });
    case "debate": { const otros = e.personas.filter((q) => q.id !== id); return ok(e, id, { a: "oyo", de: otros.length ? de(az, otros).id : "modera", que: m("oyo") }); }
    case "otra": return ok(e, id, { a: "otra", opcion: opcion ?? de(az, c.opciones).id, razon: m("otra"), seguro });
    case "ajustes": return ok(e, id, { a: "ajustes", ajustes: Object.fromEntries(c.ajustes.map((a) => [a.id, de(az, a.opciones).id])) });
    case "plan": return ok(e, id, { a: "plan", pasos: [0, 1, 2].map((k) => ({ que: m(`paso ${k}`), quien: k % c.equipo.length, cuando: k % c.plazos.length })), alarma: m("alarma"), entonces: m("entonces") });
    case "correo": return ok(e, id, { a: "correo", texto: m("correo") });
    case "cree": return ok(e, id, { a: "cree", k: de(az, vista(e, id, T0).futuros!.correos).k });
    case "piensa": return ok(e, id, { a: "piensa", volveria: de(az, Object.keys(VOLVERIA)), porque: m("porque"), lleva: m("lleva") });
    case "nuevo": return ok(e, id, { a: "nuevo", opcion: de(az, c.nuevo.opciones).id, pregunta: m("pregunta"), porque: m("nuevo") });
  }
  return e;
}
const quieto = (e: Sesion, id: string) => ["espera", "listo", "hoja"].includes(pasoDe(e, e.personas.find((q) => q.id === id)!));

/**
 * Una sesión completa. `mira` recibe la sesión después de cada toque. `deja`: qué tan seguido a alguien no le alcanza el tiempo.
 * `escoge`: la primera decisión de cada quien, si no es al azar.
 */
export function corre(cuantos: number, semilla: number, x: { mira?: (e: Sesion) => void; deja?: number; escoge?: (id: string) => string; hasta?: Momento } = {}): Sesion {
  const az = azar(semilla * 977 + cuantos); let e = nueva(cuantos, semilla), t = T0; x.mira?.(e);
  for (const m of MOMENTOS) {
    if (m !== "sala") { e = manda(e, { a: "momento", m }, t += 1_000); x.mira?.(e); }
    for (let i = 0; i < 60 * cuantos; i++) {
      const faltan = e.personas.filter((p) => !quieto(e, p.id)); if (!faltan.length) break;
      const p = de(az, faltan); if (x.deja && az() < x.deja && e.personas.some((q) => q.decide)) break;
      e = juega(e, p.id, az, e.momento === "decide" ? x.escoge?.(p.id) : undefined); x.mira?.(e);
      if (e.momento === "debate" && az() < 0.5) { e = manda(e, { a: "aporte", quien: de(az, e.personas).id, que: de(az, LISTA_APORTES) }, t); x.mira?.(e); }
      if (e.momento === "futuros" && e.numero === undefined) { e = manda(e, { a: "numero" }, t); x.mira?.(e); }
    }
    if (m === x.hasta) break;
  }
  return e;
}
