/**
 * Academia · los talleres de la distribuidora: contar la bodega, calcular qué pedir, revisar lo que trae cada chofer, quitar pedidos
 * repetidos y contestarle bien a la gente. Mismas reglas que `talleres.ts`: puros, sin IA, salen de la semilla y `datos` no trae la respuesta.
 */
import { elige, revuelve } from "./azar";
import { CLIENTES, CONTESTA, DISTRAE_D, EN_CAMINO, NECESITA_D, PROVEEDORES_D } from "./distribuidora-talleres-textos";
import type { MundoD } from "./distribuidora-mundo";
import { del } from "./empresa-mundo";
import type { Puesto } from "./futbol";
import { armar, cargaDe, conjunto, cuantas, entero, entre, facturasDe, laRuta, revueltas, total, type Arma, type DeDistribuidora, type Ficha, type Taller } from "./talleres";
import { NOMBRES, SALUDOS, type Escoge } from "./talleres-textos";

type A = Arma<MundoD>;
const cajas = (n: number) => (n === 1 ? "1 caja" : `${n} cajas`), indices = (n: number) => Array.from({ length: n }, (_, i) => i);

// ── Compras y almacén ───────────────────────────────────────────────────────
/** Lo que hay en cada pasillo contra lo que dice el sistema: falta una caja, faltan las sueltas o alguien volteó dos números. */
const conteo: A = (x, az, sem) => {
  const n = sem + 3, malas = sem === 1 ? entre(az, 1, 2) : sem === 2 ? 2 : entre(az, 2, 3), que = revuelve(az, x.p), pasillos = revuelve(az, indices(12)).slice(0, n).sort((a, b) => a - b);
  const filas = pasillos.map((p, i) => { const trae = sem === 1 ? 10 : sem === 2 ? 12 : elige(az, [6, 12, 20, 24]), c = entre(az, 6, sem === 1 ? 24 : 38), s = entre(az, 0, trae - 1); return { donde: `Pasillo ${p + 1}`, que: que[i % que.length], trae, cajas: c, sueltas: s, sistema: c * trae + s }; });
  const cuales = revuelve(az, indices(n)).slice(0, malas).sort((a, b) => a - b), hay = (i: number) => filas[i].cajas * filas[i].trae + filas[i].sueltas;
  for (const i of cuales) {
    const f = filas[i], bien = hay(i), voltea = Number([...String(bien)].map((y, k, a) => (k === a.length - 1 ? a[k - 1] : k === a.length - 2 ? a[k + 1] : y)).join("")), clase = entre(az, 0, 2);
    f.sistema = clase === 0 && voltea !== bien ? voltea : clase === 1 && f.sueltas ? f.cajas * f.trae : bien + f.trae * (az() < 0.5 ? 1 : -1);
  }
  const f = filas[cuales[0]];
  return {
    datos: { t: "conteo", filas },
    revisa: (r) => {
      if (!conjunto(r, n)) return null;
      const faltan = cuales.filter((i) => !r.includes(i)).length, sobran = r.filter((i) => !cuales.includes(i)).length;
      return { bien: !faltan && !sobran, pista: [faltan && cuantas(faltan, "Todavía hay un pasillo que no cuadra y no marcaste.", "Todavía hay # pasillos que no cuadran y no marcaste."), sobran && cuantas(sobran, "Marcaste uno que sí cuadra.", "Marcaste # que sí cuadran.")].filter(Boolean).join(" ") };
    },
    porque: `${malas > 1 ? `Eran ${malas}. ` : ""}En el ${f.donde.toLowerCase()} hay ${f.cajas} cajas de ${f.trae}${f.sueltas ? ` y ${f.sueltas} ${f.sueltas === 1 ? "suelta" : "sueltas"}` : ""}: son ${hay(cuales[0])}, no ${f.sistema}.`,
  };
};
/** Cuántas cajas hay que pedir para que no falten ni sobren. Mientras llegan se siguen vendiendo: eso es lo que casi todos olvidan. */
const pedir: A = (x, az, sem, _toca, ronda) => {
  const que = elige(az, [x.p[0], x.p[2], x.p[3]]), dia = entre(az, 3, sem === 1 ? 9 : 14), alcanza = entre(az, 4, sem === 1 ? 7 : 10), tarda = sem === 1 ? 0 : entre(az, 2, 5), decenas = sem === 3 && ronda === 2;
  const usa = dia * (alcanza + tarda), viene = sem === 3 ? entre(az, 4, Math.floor(usa / 4)) : 0; let hay = entre(az, Math.ceil(usa / 5), Math.floor(usa / 2)); if (decenas && (usa - hay - viene) % 10 === 0) hay--;
  const falta = usa - hay - viene, bien = decenas ? Math.ceil(falta / 10) * 10 : falta;
  const lineas = [{ de: "Se venden cada día", n: cajas(dia) }, ...(tarda ? [{ de: "Tardan en llegar", n: `${tarda} días` }] : []), { de: tarda ? "Después tienen que alcanzar para" : "Tienen que alcanzar para", n: `${alcanza} días` }, { de: "Hay en la bodega", n: cajas(hay) }, ...(viene ? [{ de: "Ya vienen en camino", n: cajas(viene) }] : [])];
  return {
    datos: { t: "pedir", que, lineas, decenas },
    revisa: (r) => (!entero(r, 100_000) ? null : { bien: r === bien, pista: r === usa ? "Falta restar las que ya tienes." : tarda && r === dia * alcanza - hay - viene ? "Mientras llegan se siguen vendiendo. Cuenta también esos días." : decenas && r === falta ? "La fábrica solo las vende de diez en diez." : r > bien ? "Así sobran, y van a parar al pasillo 9." : "Así se acaban antes de tiempo." }),
    porque: `${dia} al día por ${alcanza + tarda} días son ${usa}. Menos ${hay} que hay${viene ? ` y ${viene} que vienen` : ""}: ${falta}${decenas ? `, o sea ${bien}` : ""}.`,
  };
};

// ── Finanzas y cobranza ─────────────────────────────────────────────────────
/** Cuánto efectivo tiene que entregar quien regresa de la ruta. No todo lo que se vendió se cobró, y no todo lo que se cobró viene en la mano. */
const liquida: A = (x, az, sem) => {
  const n = sem + 3, chofer = elige(az, ["Toño", "Nely"]), gente = revuelve(az, CLIENTES).slice(0, n), otros = sem === 1 ? 1 : 2, como = revuelve(az, indices(n));
  const notas = gente.map((de, i) => { const total = entre(az, sem === 3 ? 2 : 1, 4) * x.precio, k = como.indexOf(i), abona = sem === 3 && k === otros ? Math.floor(total / 2 / 50) * 50 : 0; return { de, total, trae: k < otros ? 0 : abona || total, como: k < otros ? (k === 0 ? "Transferencia" : "Quedó a deber") : abona ? `Dejó ${x.$(abona)}. Debe lo demás` : "Efectivo" }; });
  const gastos = revuelve(az, EN_CAMINO).slice(0, sem - 1).map((que) => ({ que, monto: entre(az, 4, 19) * 10 })), junto = total(notas.map((y) => y.trae)), gasto = total(gastos.map((y) => y.monto)), bien = junto - gasto, vendio = total(notas.map((y) => y.total));
  return {
    datos: { t: "liquida", chofer, notas: notas.map(({ de, total, como: c }) => ({ de, total, como: c })), gastos },
    revisa: (r) => (!entero(r, 1_000_000) ? null : { bien: r === bien, pista: r === vendio || r === vendio - gasto ? "Ahí vienen también los que no pagaron en efectivo." : gasto && r === junto ? `Falta restar lo que ${chofer} pagó en el camino.` : `Tiene que traer ${r > bien ? "menos" : "más"}. Fíjate cómo pagó cada quien.` }),
    porque: `En efectivo le dieron ${x.$(junto)}${gasto ? ` y en el camino pagó ${x.$(gasto)}. Trae ${x.$(bien)}` : ""}.`,
  };
};

// ── Ventas ──────────────────────────────────────────────────────────────────
/** Alguien pide por teléfono, de corrido; luego hay que llenar la nota sin verlo. Si algo quedó mal, lo repite una vez. */
const memoria: A = (x, az, sem) => {
  const dias = ["lunes", "martes", "miércoles", "jueves", "viernes"], horas = ["antes de las diez", "al mediodía", "después de las cuatro", "antes de abrir"];
  const n = entre(az, 4, 24), antes = n > 14 ? n - entre(az, 2, 5) : n + entre(az, 2, 5), que = elige(az, x.p), dia = elige(az, dias), hora = elige(az, horas), nombre = elige(az, NOMBRES);
  const opciones = (bien: string, otros: readonly string[]) => revuelve(az, [bien, ...revuelve(az, otros.filter((y) => y !== bien)).slice(0, 3)]), numeros = [n, antes, n + 10, Math.max(2, n - 1)].filter((v, i, a) => a.indexOf(v) === i).map(String);
  const campos = [{ de: "Cajas", bien: String(n), o: numeros }, { de: "De", bien: que, o: x.p }, { de: "Para el", bien: dia, o: dias }, { de: "Que lleguen", bien: hora, o: horas }, { de: "A nombre de", bien: nombre, o: NOMBRES }].slice(0, sem + 2).map((c) => ({ ...c, opciones: opciones(c.bien, c.o) }));
  const dice = [elige(az, SALUDOS), `Quiero ${sem === 3 ? `${antes}… no, espere, mejor ${n}` : n} cajas de ${que}, para el ${dia}${sem > 1 ? `, y que lleguen ${hora}` : ""}${sem > 2 ? `. A nombre de ${nombre}` : ""}.`, ...(sem > 1 ? [elige(az, DISTRAE_D)] : [])].join(" ");
  return {
    datos: { t: "memoria", de: elige(az, ["Una clienta, por teléfono", "Un cliente, por teléfono"]), dice, campos: campos.map((c) => ({ de: c.de, opciones: c.opciones })) },
    revisa: (r) => { if (!Array.isArray(r) || r.length !== campos.length || !r.every((i, k) => entero(i, campos[k].opciones.length))) return null; const mal = campos.filter((c, k) => c.opciones[r[k] as number] !== c.bien).length; return { bien: !mal, pista: cuantas(mal, "Una cosa no era así. Se lo volviste a preguntar.", "# cosas no eran así. Se lo volviste a preguntar.") }; },
    porque: `Eran ${n} cajas de ${que}, para el ${dia}${sem > 1 ? `, ${hora}` : ""}${sem > 2 ? `, a nombre de ${nombre}` : ""}.`,
  };
};
const contestar = (textos: readonly Escoge[], clave: string, pista: string): A => (_x, az, _sem, toca) => {
  const c = textos[toca(textos.length, clave)], { opciones, buena } = revueltas(az, c.opciones);
  return { datos: { t: "escoge", de: c.de, dice: c.dice, sabes: c.sabes ?? null, opciones }, revisa: (r) => (entero(r, 3) ? { bien: r === buena, pista } : null), porque: c.porque };
};

// ── Atención a clientes ─────────────────────────────────────────────────────
/** El mismo pedido entró por dos lados. No es repetido si cambia lo que pide, ni si lo pide otra persona. */
const repetidos: A = (x, az, sem) => {
  const pares = sem === 1 ? 1 : 2, distintos = [5, 6, 7][sem - 1], gente = revuelve(az, CLIENTES).slice(0, distintos), LADOS = ["Teléfono", "WhatsApp", "Correo", "Un papelito"];
  type Pide = readonly (readonly [number, string])[];
  const otro = (): Pide => revuelve(az, x.p).slice(0, 2).map((que) => [entre(az, 1, 6), que] as const), igual = (a: Pide, b: Pide) => a.every(([n, q]) => b.some(([m, r]) => m === n && r === q)), dice = (p: Pide) => `${cajas(p[0][0])} de ${p[0][1]} y ${p[1][0]} de ${p[1][1]}`;
  const van: { de: string; pide: Pide; por: string; par: number }[] = [], pon = (de: string, pide: Pide, por: string, par = -1) => { van.push({ de, pide, por, par }); };
  const nuevo = (): Pide => { for (;;) { const p = otro(); if (!van.some((y) => igual(y.pide, p))) return p; } };
  for (const [i, de] of gente.entries()) pon(de, nuevo(), elige(az, LADOS), i < pares ? i : -1);
  // El que se repite llega por otro lado y, desde la segunda semana, contado al revés.
  for (let i = 0; i < pares; i++) { const v = van[i]; pon(v.de, sem > 1 && az() < 0.7 ? [...v.pide].reverse() : v.pide, elige(az, LADOS.filter((y) => y !== v.por)), i); }
  if (sem > 1) pon(van[pares].de, nuevo(), elige(az, LADOS)); if (sem > 2) pon(gente[distintos - 1], van[0].pide, elige(az, LADOS));
  const orden = revuelve(az, van); let min = 8 * 60 + entre(az, 2, 9);
  const pedidos = orden.map((v) => { const hora = `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`; min += entre(az, 4, 26); return { hora, por: v.por, de: v.de, pide: dice(v.pide) }; }), quienes = van.slice(0, pares).map((v) => v.de);
  return {
    datos: { t: "repetidos", pedidos },
    revisa: (r) => {
      if (!conjunto(r, orden.length)) return null;
      const quito = Array.from({ length: pares }, (_, k) => r.filter((i) => orden[i].par === k).length), sobran = r.filter((i) => orden[i].par < 0).length, faltan = quito.filter((y) => !y).length, los2 = quito.some((y) => y > 1);
      return { bien: !sobran && !los2 && !faltan, pista: [los2 && "De uno quitaste los dos: así no le llega nada.", sobran && cuantas(sobran, "Quitaste uno que no está repetido.", "Quitaste # que no están repetidos."), faltan && cuantas(faltan, "Todavía hay uno que entró dos veces.", "Todavía hay # que entraron dos veces.")].filter(Boolean).join(" ") };
    },
    porque: pares === 1 ? `Lo ${deQuien(quienes[0])} entró dos veces, por lados distintos. Es el mismo pedido.` : `Lo ${deQuien(quienes[0])} y lo ${deQuien(quienes[1])} entró dos veces, por lados distintos.`,
  };
};
/** A media frase, «Don Chuy» es «de don Chuy» y «El señor Luna» es «del señor Luna». */
const deQuien = (s: string) => del(s.replace(/^(Don|Doña|La|El|Los) /, (y) => y.toLowerCase()));

// ── Reparto ─────────────────────────────────────────────────────────────────
const ruta: A = (_x, az, sem) => { const quien = elige(az, ["Toño", "Nely"]); return laRuta(az, sem, revuelve(az, CLIENTES).slice(0, sem + 3), quien, "a la bodega"); };

const FICHAS: Record<DeDistribuidora, Ficha<MundoD>> = {
  conteo: { hace: () => "Compara lo que hay con lo que dice el sistema. Marca lo que no cuadra.", arma: conteo, gana: { confianza: 1 }, paso: () => ["El sistema y los pasillos ya dicen lo mismo. Chela te guiñó un ojo.", "Se te fue un pasillo. Chela lo corrigió con lápiz.", "El sistema quedó peor que antes. Chela no dijo nada, pero suspiró."] },
  pedir: { hace: () => "Calcula cuántas cajas hay que pedirle a la fábrica.", arma: pedir, gana: { caja: 300 }, paso: () => ["Van a llegar justo cuando hacen falta.", "Pediste un poco de más. Caben, si alguien mueve la cafetera.", "O sobran muchas o faltan muchas. El pasillo 9 ya está preparado."] },
  liquida: { hace: () => "Ya regresó de la ruta. ¿Cuánto efectivo tiene que entregar?", arma: liquida, gana: { caja: 300 }, paso: () => ["Todo cuadró. Toño lo contó dos veces, por gusto.", "Casi cuadró. Faltaba un recibo debajo del asiento.", "No cuadró. Nadie se robó nada: nadie supo sumarlo."] },
  facturas: { hace: () => "Una está mal. Encuéntrala antes de pagarla.", arma: facturasDe(PROVEEDORES_D), gana: { caja: 600 }, paso: () => ["Encontraste las tres. Nadie cobró de más.", "Se pagó una que estaba mal. Ya la reclamaste.", "Se pagaron todas. Una de ellas, dos veces."] },
  memoria: { hace: () => "Alguien pide por teléfono, de corrido. Apréndetelo y llena la nota.", arma: memoria, gana: { confianza: 1 }, paso: () => ["Los tres pedidos salieron tal como los pidieron.", "Un pedido salió con las cajas de otro.", "Alguien va a recibir algo que no pidió. Con su nombre bien escrito, eso sí."] },
  necesita: { hace: () => "Llama un cliente. Escoge qué le contestas.", arma: contestar(NECESITA_D, "necesita", "Hubo un silencio en el teléfono. Léelo otra vez: ¿qué te está pidiendo en realidad?"), gana: { caja: 300 }, paso: () => ["Los tres colgaron contentos. Uno mandó saludos para todos.", "Dos van a volver a llamar. El otro sigue pensando qué quisiste decir.", "Hoy no pidió nadie. Uno ni se despidió."] },
  repetidos: { hace: () => "Hay pedidos que entraron dos veces por lados distintos. Quita los que sobran.", arma: repetidos, gana: { aficion: 1 }, paso: () => ["Cada pedido salió una sola vez. Meche aplaudió.", "Se coló uno repetido. Lo regresaron con una nota: «¿Otra vez?».", "Varios salieron dos veces. Hay quien ya no sabe dónde poner cajas."] },
  contesta: { hace: () => "Alguien pregunta o reclama. Escoge qué le contestas.", arma: contestar(CONTESTA, "contesta", "Con eso va a volver a preguntar. ¿Le dijiste qué pasó, qué sigue y cuándo?"), gana: { aficion: 1.5 }, paso: () => ["Los tres entendieron qué pasó y cuándo se arregla.", "Uno volvió a preguntar lo mismo.", "Los tres volvieron a escribir. Con mayúsculas."] },
  carga: { hace: () => "Llena el camión justo, sin dejar nada de lo que va hoy.", arma: cargaDe(CLIENTES), gana: { confianza: 1 }, paso: () => ["Cerró a la primera. No se movió ni una caja.", "Quedó un hueco. Toño lo llenó con su chamarra.", "Hubo que hacer dos viajes. El segundo, con una sola caja."] },
  ruta: { hace: () => "Acomoda las entregas: sale de la bodega, pasa por todas y regresa.", arma: ruta, gana: { caja: 300 }, paso: () => ["Nely terminó temprano y llegó a cenar.", "Hubo una vuelta de más. Nely aprovechó para comprar pan.", "El camión pasó tres veces por la misma esquina. Ya lo saludan."] },
};
/** Dos por puesto, un día uno y al otro día el otro. El primero sale ocho veces y el segundo siete: los que llevan textos van en segundo. */
const DE_PUESTO: Record<Puesto, readonly [DeDistribuidora, DeDistribuidora]> = { deportiva: ["conteo", "pedir"], finanzas: ["liquida", "facturas"], patrocinios: ["memoria", "necesita"], prensa: ["repetidos", "contesta"], operaciones: ["carga", "ruta"] };
export function tallerDeD(x: MundoD, semilla: number, p: Puesto, dia: number): Taller {
  const id = DE_PUESTO[p][(dia + 1) % 2]; return armar(id, FICHAS[id], x, `D ${x.cosas} ${x.p[0]} ${x.precio}`, semilla, p, dia);
}
