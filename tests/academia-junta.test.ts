import test from "node:test";
import assert from "node:assert/strict";
import { LISTA_PUESTOS, type Puesto } from "@/lib/academia/futbol";
import type { Comun } from "@/lib/academia/juegos";
import { CUENTA, HIELO, JUEGO_CLUB } from "@/lib/academia/juegos-textos";
import { guionDe } from "@/lib/academia/guion";
import { AUSENTE, MINIMO, SIN, ausentes, empezar, entrarJunta, falta, jugar, mirar, preguntasDe, resultado, verJunta, type Jugada, type Junta } from "@/lib/academia/junta";
import { ACUERDOS, acuerdo } from "@/lib/academia/semana-historia";
import { MIN, SEG, T0, arranca, azar, citados, grupo, junta, sala, turno, type Ojo } from "./academia-robots";

test("la sala: se entra con los cuatro números que alguien te dice, y no se adivinan", () => {
  let j = sala("una-cosa", ["deportiva"]); assert.match(j.clave, /^\d{4}$/);
  const yo = { nombre: "Beto", lejos: true }, mala = j.clave === "1234" ? "4321" : "1234";
  for (let i = 0; i < 8; i++) { const r = entrarJunta(j, "finanzas", mala, yo, T0); assert.match(r.error!, /no son los números/); j = r.j; }
  assert.match(entrarJunta(j, "finanzas", j.clave, yo, T0).error!, /Demasiados/); assert.equal(j.gente.length, 1);
  const r = entrarJunta(j, "patrocinios", ` ${j.clave} `, { nombre: "Caro", lejos: true }, T0); assert.deepEqual(r.j.gente, ["deportiva", "patrocinios"]); assert.equal(r.j.quien.patrocinios!.lejos, true);
  // Antes de empezar se puede salir; después, ya no entra nadie.
  assert.deepEqual(jugar(r.j, "deportiva", { a: "salir" }, T0).j.gente, ["patrocinios"]);
  const ya = arranca("una-cosa", ["deportiva", "patrocinios", "finanzas"]); assert.match(entrarJunta(ya, "prensa", ya.clave, yo, T0).error!, /ya empezó/); assert.match(jugar(ya, "deportiva", { a: "salir" }, T0).error!, /reloj se detiene/);
});

test("quién tiene que estar: los que firman, alguien más si solo firma uno, y con mínimo basta con tres", () => {
  const de = (id: string, g: Puesto[], c: Puesto[], t = T0) => falta(sala(id, g), citados(...c), t);
  assert.equal(de("una-cosa", ["deportiva", "patrocinios"], ["deportiva", "patrocinios", "finanzas"]), "Falta Beto.");
  assert.equal(de("una-cosa", ["deportiva", "patrocinios", "finanzas"], ["deportiva", "patrocinios", "finanzas"]), "");
  assert.match(de("boletos", ["prensa", "deportiva"], []), /lleve firma/);
  assert.match(de("boletos", ["patrocinios"], ["patrocinios"]), /Nadie decide solo/); assert.equal(de("boletos", ["patrocinios", "prensa"], ["patrocinios"]), "");
  const todos = [...LISTA_PUESTOS];
  assert.equal(de("no-alcanza", ["deportiva", "prensa", "operaciones"], todos), "Falta Beto."); assert.equal(de("no-alcanza", ["deportiva", "finanzas"], todos), "Hacen falta al menos 3 personas."); assert.equal(de("no-alcanza", ["deportiva", "finanzas", "prensa"], todos), "");
  // Ya casi cierra el día: se puede empezar sin quien no llegó, pero nunca sin compañía.
  assert.equal(de("una-cosa", ["deportiva", "prensa"], []), ""); assert.match(de("una-cosa", ["deportiva"], []), /Nadie decide solo/);
  // Quien cerró la página no cuenta como presente.
  assert.equal(de("una-cosa", ["deportiva", "patrocinios"], ["deportiva", "patrocinios"], T0 + AUSENTE + 1), "Hace falta alguien que lleve firma en este acuerdo.");
  assert.match(empezar(sala("una-cosa", ["deportiva"]), citados("deportiva", "finanzas"), T0).error!, /Falta Beto/);
});

test("romper el hielo: en toda la semana no se repite ninguna pregunta", () => {
  for (let s = 1; s < 200; s++) { const q = ACUERDOS.flatMap((_, i) => preguntasDe(s * 7919, i)); assert.equal(q.length, 18); assert.equal(new Set(q).size, 18); assert.ok(q.every((i) => HIELO[i])); }
});

/** `JUNTAS=60 DESDE=1` para correr miles; en cada cambio bastan unas cuantas por acuerdo y tamaño de equipo. */
const JUNTAS = Number(process.env.JUNTAS ?? 3), DESDE = Number(process.env.DESDE ?? 0);
test("juntas de principio a fin con cada acuerdo y de dos a cinco personas: siempre acaban, nunca antes de quince minutos y nadie ve lo ajeno", () => {
  const rondas: number[] = [], minutos: number[] = [], gana: Record<string, [number, number]> = {}; let vueltas = 0, n = 0;
  for (const a of ACUERDOS) for (const cuantos of [2, 3, 4, 5]) {
    const g = grupo(a.id, Math.max(cuantos, a.minimo ? 2 : a.firman.length));
    for (let s = DESDE * JUNTAS; s < (DESDE + 1) * JUNTAS; s++) {
      // Revisar lo que ve cada quien cuesta: una de cada tres juntas va con lupa.
      const ojo: Ojo | undefined = s % 3 ? undefined : (j, p, v, ahora) => {
        const todo = JSON.stringify(v), otros = j.gente.filter((q) => q !== p);
        for (const q of otros) {
          // Su carta solo se lee si la contó completa y ya se destaparon todas.
          if (j.cartas[q] !== "todo" || !v.cartas?.mesa) for (const x of [a.sabes[q], CUENTA[a.id][q]]) assert.ok(!todo.includes(x ?? "§"), `${a.id}: ${p} lee lo que solo sabe ${q}`);
        }
        if (v.voto && !v.voto.mostrar) assert.equal(v.voto.mostrar, null);
        if (j.etapa !== "sala") assert.ok(!todo.includes("clave"));
        if (v.duele && !v.duele.res) assert.ok(!("porque" in v.duele)); if (v.duele && !v.duele.cara && otros.some((q) => j.duele.cara[q])) assert.ok(!todo.includes(`"cara":[`));
        if (v.firma) assert.equal(v.firma.abre, j.juntos >= MINIMO);
        assert.ok(j.juntos <= ahora - T0);
      };
      const r = junta(a.id, g, s * 7919 + cuantos * 101 + a.dia * 13 + 1, { ojo }), j = r.j; n++;
      assert.equal(j.etapa, "fin", `${a.id} con ${g.length}, semilla ${s}: se quedó en ${j.etapa}`);
      assert.ok(j.juntos >= MINIMO && r.t >= MINIMO); assert.ok(j.juego.rondas >= 3 && j.juego.rondas <= 10, String(j.juego.rondas));
      const x = resultado(j); assert.ok(x.firmaron.length >= 2 || a.firman.filter((p) => g.includes(p)).length === 1 || x.gente.length >= 2); assert.ok([0, 1, 2].includes(x.opcion)); assert.equal(x.firmaron.length, j.firmaran.length);
      // Firman todos los que llevan firma, o el mínimo con quien es forzoso.
      const con = a.firman.filter((p) => g.includes(p)); if (!a.minimo) assert.ok(con.every((p) => x.firmaron.includes(p))); else assert.ok(x.firmaron.length >= Math.min(a.minimo, con.length) && x.firmaron.includes("finanzas"));
      // Todo queda medido, con su puesto y sin un solo texto escrito por alguien.
      for (const p of g) for (const t of ["junta_empieza", "ronda", "voto", "duele", "cara", "junta_termina"]) assert.ok(r.ev.some((y) => y.puesto === p && y.tipo === t), `${p} sin ${t}`);
      assert.equal(r.ev.filter((y) => y.tipo === "ronda").length, j.juego.rondas * g.length);
      for (const y of r.ev) { assert.match(y.tipo, /^[a-z_]{2,24}$/); for (const [k, z] of Object.entries(y.dato)) { assert.match(k, /^[a-z_]{1,20}$/); assert.ok(typeof z !== "string" || z.length < 20, `${k}: ${z}`); assert.ok(typeof z !== "number" || Number.isFinite(z), `${y.tipo} ${k}`); } }
      rondas.push(j.juego.rondas); minutos.push(j.juntos / MIN); vueltas = Math.max(vueltas, j.voto.vuelta);
      const w = gana[JUEGO_CLUB[a.id]] ??= [0, 0]; w[0] += j.juego.ganadas; w[1] += j.juego.rondas;
    }
  }
  const media = (x: number[]) => x.reduce((q, y) => q + y, 0) / x.length;
  if (process.env.VER) console.log({ juntas: n, rondas: media(rondas), minutos: media(minutos), masLarga: Math.max(...minutos), vueltas, gana: Object.fromEntries(Object.entries(gana).map(([k, [a, b]]) => [k, `${Math.round(a / b * 100)}%`])) });
  assert.equal(n, JUNTAS * 24); assert.ok(media(minutos) < 25);
});

test("con gente que se toma su tiempo también acaba, y en un rato razonable", () => {
  for (const a of ACUERDOS) for (const n of [2, 5]) for (let s = 0; s < Math.min(JUNTAS, 8); s += 3) {
    const g = grupo(a.id, Math.max(n, a.firman.length === 5 ? 3 : a.firman.length)), { j } = junta(a.id, g, s * 977 + n, { lento: 5 });
    assert.equal(j.etapa, "fin"); assert.ok(j.juego.rondas >= 3, `${a.id}: ${j.juego.rondas}`); assert.ok(j.juntos < 50 * MIN, `${a.id} con ${g.length}: ${Math.round(j.juntos / MIN)} min`);
    if (process.env.VER) console.log(a.id, g.length, "rondas", j.juego.rondas, "min", Math.round(j.juntos / MIN), "vueltas", j.voto.vuelta);
  }
});

test("el reloj solo corre cuando están todos, y quien vuelve sigue donde iban", () => {
  const g: Puesto[] = ["deportiva", "patrocinios", "finanzas"], fuera = (p: Puesto, t: number) => p === "finanzas" && t > 4 * MIN && t < 9 * MIN;
  let parado = 0; const r = junta("una-cosa", g, 9, { apagado: fuera, ojo: (_j, p, v, t) => { if (p === "deportiva" && t - T0 > 4 * MIN + 20 * SEG && t - T0 < 9 * MIN) { assert.equal(v.corre, false); assert.ok(v.gente.find((q) => q.p === "finanzas")!.falta); parado ||= v.juntos; assert.equal(v.juntos, parado); } } });
  assert.equal(r.j.etapa, "fin"); assert.ok(parado); assert.ok(r.t - r.j.juntos >= 5 * MIN - AUSENTE - 4 * SEG, "los cinco minutos que faltó no cuentan"); assert.ok(r.t - r.j.juntos < 5 * MIN + 10 * SEG);
  // Con el celular guardado no se llena el tiempo, aunque los demás sigan ahí toda la tarde.
  const dos = junta("boletos", ["patrocinios", "operaciones"], 4, { apagado: (p, t) => p === "operaciones" && t > MIN, hasta: 40 * MIN }); assert.notEqual(dos.j.etapa, "fin"); assert.ok(mirar(dos.j, "patrocinios", T0 + 40 * MIN).j.juntos <= MIN + AUSENTE);
});

test("si alguien se va tres minutos, los demás deciden si siguen; solo, nadie sigue", () => {
  const g: Puesto[] = ["deportiva", "patrocinios", "finanzas"], quieto = (j: Junta, hasta: number, quienes: Puesto[]) => { for (let t = T0; t <= hasta; t += 2 * SEG) for (const p of quienes) j = mirar(j, p, t).j; return j; };
  let j = quieto(arranca("una-cosa", g), T0 + 2 * MIN, ["deportiva", "patrocinios"]);
  assert.match(jugar(j, "deportiva", { a: "sin", q: "finanzas" }, T0 + 2 * MIN).error!, /tres minutos/);
  j = quieto(j, T0 + SIN + 2 * SEG, ["deportiva", "patrocinios"]); const t = T0 + SIN + 2 * SEG;
  assert.ok(verJunta(j, "deportiva", t, null).gente.find((q) => q.p === "finanzas")!.sinQuien);
  const r = jugar(j, "deportiva", { a: "sin", q: "finanzas" }, t); assert.equal(r.error, undefined); assert.deepEqual(r.j.gente, ["deportiva", "patrocinios"]); assert.deepEqual(r.j.fuera, ["finanzas"]);
  assert.deepEqual(r.j.ev?.filter((x) => x.tipo === "se_fue").map((x) => x.puesto), ["finanzas"]);
  assert.match(entrarJunta(r.j, "finanzas", r.j.clave, { nombre: "Beto", lejos: false }, t).error!, /Siguieron sin ti/); assert.match(jugar(r.j, "finanzas", { a: "listo" }, t).error!, /No estás/);
  // Entre dos no hay «sigue sin ella»: se vuelve a la sala con otros números.
  let d = quieto(arranca("boletos", ["patrocinios", "operaciones"]), t, ["patrocinios"]); assert.match(jugar(d, "patrocinios", { a: "sin", q: "operaciones" }, t).error!, /Nadie decide solo/);
  const v = jugar(d, "patrocinios", { a: "volver" }, t); assert.equal(v.error, undefined); d = v.j; assert.equal(d.etapa, "sala"); assert.deepEqual(d.gente, ["patrocinios"]); assert.equal(d.juntos, 0); assert.deepEqual(d.ev?.filter((x) => x.tipo === "se_fue").map((x) => x.puesto), ["operaciones"]);
  assert.match(jugar(arranca("boletos", ["patrocinios", "operaciones"]), "patrocinios", { a: "volver" }, T0 + MIN).error!, /tres minutos/);
});

test("si se va alguien a media votación o al firmar, lo que falta se decide entre quienes quedan", () => {
  for (const etapa of ["hielo", "juego", "cartas", "voto", "duele", "firma"] as const) for (let s = 1; s <= 12; s++) {
    const g: Puesto[] = ["deportiva", "patrocinios", "finanzas"], az = azar(s * 31); let j = arranca("una-cosa", g, s * 77), t = T0;
    const da = (p: Puesto) => { j = mirar(j, p, t).j; const q = turno(j, verJunta(j, p, t, null), az); if (q) j = jugar(j, p, q, t).j; };
    for (; j.etapa !== etapa; t += 3 * SEG) g.forEach(da);
    for (let i = 0; i < s % 4; i++, t += 3 * SEG) g.slice(0, 2).forEach(da);
    for (const fin = t + SIN + 5 * SEG; t < fin; t += 3 * SEG) g.slice(0, 2).forEach(da);
    if ((j.etapa as string) !== "fin" && j.gente.length > 2) { const r = jugar(j, "deportiva", { a: "sin", q: "finanzas" }, t); assert.equal(r.error, undefined, `${etapa}: ${r.error}`); j = r.j; }
    const acabo = () => (j.etapa as string) === "fin";
    for (const fin = t + 60 * MIN; t < fin && !acabo(); t += 3 * SEG) g.slice(0, 2).forEach(da);
    assert.ok(acabo(), `${etapa} ${s}: ${j.etapa}`); const x = resultado(j); assert.deepEqual([...x.gente].sort(), ["deportiva", "patrocinios"]); assert.deepEqual([...x.firmaron].sort(), ["deportiva", "patrocinios"]); assert.ok(x.juntos >= MINIMO);
  }
});

test("una jugada que llega tarde no cuenta, y nadie firma, vota ni destapa por otra persona", () => {
  const g: Puesto[] = ["patrocinios", "operaciones"]; let j = arranca("boletos", g); const s = verJunta(j, "patrocinios", T0, null).sello;
  for (const p of g) j = jugar(j, p, { a: "senala", a_quien: p, s }, T0).j; for (const p of g) j = jugar(j, p, { a: "listo", s }, T0).j; assert.equal(j.hielo.n, 1);
  // El «listo» de la pregunta anterior ya no adelanta la siguiente.
  j = jugar(j, "patrocinios", { a: "senala", a_quien: "operaciones", s }, T0).j; assert.deepEqual(j.hielo.senala, {});
  const raro = [{ a: "senala", a_quien: "prensa" }, { a: "vota", o: 1 }, { a: "firma" }, { a: "cara", si: true }, { a: "duele", q: 1 }, { a: "carta", que: "todo" }, { a: "contar" }, { a: "reabrir" }, { a: "juega", asi: true }] as Jugada[];
  for (const m of raro) { const r = jugar(j, "patrocinios", m, T0); assert.equal(r.j.etapa, "hielo"); assert.deepEqual(r.j.voto, j.voto); assert.deepEqual(r.j.firmaron, []); assert.deepEqual(r.j.cartas, {}); assert.deepEqual(r.j.hielo.senala, {}); assert.equal(r.j.ev?.length, j.ev?.length); }
  assert.match(jugar(j, "patrocinios", { a: "nada" } as unknown as Jugada, T0).error!, /No se entendió/); assert.match(jugar(j, "prensa", { a: "listo" }, T0).error!, /No estás/);
});

test("votar: gana lo que quieren todos los que firman; el jueves bastan tres y Finanzas tiene que estar", () => {
  const vota = (id: string, g: Puesto[], votos: number[]) => { let j: Junta = { ...arranca(id, g), etapa: "voto", cartas: Object.fromEntries(g.filter((p) => acuerdo(id)!.sabes[p]).map((p) => [p, "nada" as const])) }; g.forEach((p, i) => { j = jugar(j, p, { a: "vota", o: votos[i] }, T0).j; }); return j; };
  const tres: Puesto[] = ["deportiva", "patrocinios", "finanzas"], cinco = [...LISTA_PUESTOS], f = cinco.indexOf("finanzas"), con = (o: number, quienes: number[], resto: number[]) => cinco.map((_, i) => quienes.includes(i) ? o : resto[i % resto.length]);
  assert.equal(vota("una-cosa", tres, [1, 1, 1]).etapa, "duele"); const no = vota("una-cosa", tres, [1, 1, 2]); assert.equal(no.etapa, "voto"); assert.equal(no.voto.mostrar, true); assert.equal(verJunta(no, "deportiva", T0, null).voto!.mostrar!.finanzas!.o, 2);
  const otros = cinco.map((_, i) => i).filter((i) => i !== f);
  assert.equal(vota("no-alcanza", cinco, con(2, [f, otros[0], otros[1]], [0, 1])).opcion, 2); assert.equal(vota("no-alcanza", cinco, con(2, otros.slice(0, 3), [0])).etapa, "voto", "tres sin Finanzas no alcanza"); assert.deepEqual(vota("no-alcanza", cinco, con(2, [f, otros[0], otros[1]], [0, 1])).firmaran.length, 3);
  // La única que firma necesita que alguien más esté de acuerdo. El invitado también firma como testigo.
  assert.equal(vota("boletos", ["patrocinios", "prensa"], [0, 1]).etapa, "voto"); const si = vota("boletos", ["patrocinios", "prensa"], [1, 1]); assert.equal(si.etapa, "duele"); assert.deepEqual(si.firmaran, ["patrocinios", "prensa"]);
  // Un invitado no puede frenar a los que sí firman.
  assert.equal(vota("boletos", ["patrocinios", "operaciones", "prensa"], [1, 1, 0]).etapa, "duele");
});

test("contar después también se vale, y nadie se entera de que te guardaste algo más que por la mesa", () => {
  const g: Puesto[] = ["patrocinios", "operaciones"], a = acuerdo("boletos")!; let j: Junta = { ...arranca("boletos", g), etapa: "cartas" };
  j = jugar(j, "patrocinios", { a: "carta", que: "nada" }, T0).j; let v = verJunta(j, "operaciones", T0, null); assert.equal(v.cartas!.mesa, null); assert.deepEqual(v.cartas!.van, ["patrocinios"]); assert.ok(!JSON.stringify(v).includes("nada"));
  j = jugar(j, "operaciones", { a: "carta", que: "todo" }, T0).j; v = verJunta(j, "patrocinios", T0, null); assert.deepEqual(v.cartas!.mesa!.map((x) => [x.p, x.que, x.texto]), [["patrocinios", "nada", null], ["operaciones", "todo", CUENTA.boletos.operaciones]]); assert.ok(!JSON.stringify(v).includes(a.sabes.operaciones!));
  assert.match(jugar(j, "operaciones", { a: "listo" }, T0 + SEG).error!, /un poco más/);
  j = jugar(j, "patrocinios", { a: "contar" }, T0).j; assert.equal(j.cartas.patrocinios, "todo"); assert.deepEqual(j.ev!.filter((x) => x.tipo === "carta").map((x) => [x.dato.que, x.dato.despues]), [["nada", false], ["todo", false], ["todo", true]]);
});

test("la caja común se destapa hasta el final: antes nadie sabe quién puso de menos", () => {
  const g = [...LISTA_PUESTOS]; let visto = 0, destape = 0;
  const r = junta("no-alcanza", g, 21, { perfil: () => ({ coopera: 0.5 }), ojo: (j, p, v) => { const x = v.juego; if (!x) return; if (x.destape) { destape++; assert.ok(x.destape.rondas.length >= 3); assert.equal(x.ver, null); return; } assert.ok(!JSON.stringify(x).includes(`"puso"`)); if (x.ver?.j === "comun" && x.gano === null && (j.juego.d as Comun).tienta && (j.juego.d as Comun).tienta !== p) { visto++; assert.equal(x.ver.tienta, null); } } });
  assert.equal(r.j.etapa, "fin"); assert.ok(visto > 10 && destape > 5);
});

test("«listo» no se queda atorado en una sola persona, pero en lo importante se espera a todos", () => {
  const g: Puesto[] = ["deportiva", "patrocinios", "finanzas"], pasa = (j: Junta, seg: number) => { let t = T0; for (; t <= T0 + seg * SEG; t += 2 * SEG) for (const p of g) j = mirar(j, p, t).j; return { j, t }; };
  let j = arranca("una-cosa", g); for (const p of g) j = jugar(j, p, { a: "senala", a_quien: p }, T0).j; j = jugar(j, "deportiva", { a: "listo" }, T0).j;
  assert.equal(pasa(j, 12).j.hielo.n, 0); assert.equal(pasa(j, 18).j.hielo.n, 1);
  let c: Junta = { ...arranca("una-cosa", g), etapa: "cartas" }; for (const p of g) c = jugar(c, p, { a: "carta", que: "todo" }, T0).j;
  let q = pasa(c, 60); c = jugar(q.j, "deportiva", { a: "listo" }, q.t).j; for (let t = q.t; t < q.t + 5 * MIN; t += 2 * SEG) for (const p of g) c = mirar(c, p, t).j;
  assert.equal(c.etapa, "cartas", "platicando no se apura a nadie"); q = { j: c, t: q.t + 5 * MIN }; for (const p of g) c = jugar(c, p, { a: "listo" }, q.t).j; assert.equal(c.etapa, "voto");
  assert.deepEqual(ausentes(c, q.t + AUSENTE + SEG).length, 3);
});

test("una junta termina bien aunque los celulares manden cualquier cosa en medio", () => {
  const az = azar(31), raro = [undefined, null, true, false, -1, 0, 1, 2, 3, 4, 5, 10, 60, 1e9, 0.5, NaN, "", "0", "todo", "nada", "igual", "nadie", ...LISTA_PUESTOS, "__proto__", "constructor", "x".repeat(3_000), [], [0, 1], [1, 0], [0, 0], [[0]], {}, { length: 2 }];
  const acciones = ["listo", "senala", "juega", "carta", "contar", "vota", "duele", "cara", "firma", "salir", "sin", "volver", "nada", "__proto__", "constructor", ""], campos = ["s", "q", "o", "si", "sumo", "que", "a_quien", "pista", "voto", "cambia", "asi", "numero", "pone", "senala", "aprieta", "elige", "pon", "pinta", "mia", "creo", "quita", "de", "toma", "da"];
  const guiones = [{ semilla: 0 }, { semilla: 12, empresa: { giro: "globos", lugar: "oslo", problema: "deuda" as const } }], vistos = new Set<string>(); let basura = 0;
  for (const de of guiones) for (const [k, a] of guionDe(de).acuerdos.entries()) {
    const n = Math.max(a.minimo ?? 2, 2 + (k % 4)), g = grupo(a.id, n, de), fuera = LISTA_PUESTOS.filter((p) => !g.includes(p)); vistos.add(a.juego);
    let j = arranca(a.id, g, 50 + k, T0, de), t = T0; const toca: Partial<Record<Puesto, number>> = {};
    for (; t < T0 + 90 * MIN && j.etapa !== "fin"; t += 3 * SEG) for (const p of g) {
      const m = mirar(j, p, t).j, q = t >= (toca[p] ?? 0) ? turno(m, verJunta(m, p, t, null), az) : null; j = { ...m, ev: undefined };
      if (q) { const r = jugar(j, p, q, t); assert.equal(r.error, undefined); j = { ...r.j, ev: undefined }; toca[p] = t + (2 + az() * 6) * SEG; }
      if (az() < 0.5) {
        const de0 = fuera.length && az() < 0.2 ? fuera[Math.floor(az() * fuera.length)] : g[Math.floor(az() * g.length)], x: Record<string, unknown> = { a: acciones[Math.floor(az() * acciones.length)] }; for (const c of campos) if (az() < 0.3) x[c] = raro[Math.floor(az() * raro.length)];
        const largo = JSON.stringify(j).length, dice = `${a.id} ${de0} ${JSON.stringify(x).slice(0, 300)}`, r = jugar(j, de0, x as Jugada, t); basura++;
        assert.ok(g.includes(de0) || r.error, `quien no está no hace nada: ${dice}`); assert.deepEqual(r.j.gente, g, dice); assert.ok(JSON.stringify({ ...r.j, ev: undefined }).length < largo + 2_500, `guardó de más: ${dice}`);
        for (const y of r.j.ev ?? []) assert.ok(JSON.stringify(y.dato).length < 400 && Object.values(y.dato).every((v) => typeof v !== "string" || v.length <= 24), `anotó algo raro: ${dice}`);
        j = { ...r.j, ev: undefined };
      }
    }
    assert.equal(j.etapa, "fin", `${a.id} se atoró`); assert.ok([0, 1, 2].includes(j.opcion!)); assert.ok(j.juntos >= MINIMO, "nadie firma antes de los quince minutos"); resultado(j);
  }
  assert.equal(vistos.size, 10, "los diez juegos"); assert.ok(basura > 5_000, String(basura));
});
