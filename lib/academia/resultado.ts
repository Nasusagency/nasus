/**
 * Academia · el resultado de una persona: qué hizo, qué se le da, qué le toca practicar y con qué se demuestra. Puro y sin IA.
 * El completo (`resultado`) es para quien la acompaña o, si es mayor de edad, para ella: solo cambia la voz. En los niveles 1 y 2, en
 * su celular solo sale lo básico (`basica`). Nunca trae a otra persona del equipo ni la compara.
 */
import { nombreDia, semanaDe } from "./dias";
import { suyosDe, votoDe } from "./dilema";
import { LISTA_PUESTOS, type Puesto } from "./futbol";
import { acuerdoDe, type Guion } from "./guion";
import { JUEGOS, type JuegoId } from "./juegos";
import { CON_JEFE, CUANTAS, DEL_JEFE, DE_QUE, DE_TALLERES, DICE, EN_CASA, ESTADOS, LE_FUE, LIMITES, MEJOR, PASO, PESABA, PESO, QUIERE, SITUACION, VOTO, type Estado, type Par, type Voz } from "./resultado-textos";
import { esCambio, esPorque, type Cambia, type Porque } from "./porque";
import { DE_TALLER, SUFICIENTES, evidencias, factoresDe, medir, type Dato, type Factor, type Medido, type Ocasion } from "./medir";
import { NOMBRE_TALLER, RONDAS, type TallerId } from "./talleres";

/**
 * De cuánto a cuánto se dice «vas bien» y desde cuánto «se te da». No es lo mismo en todo: nadie se ofrece siempre a dar la mala
 * noticia, y llegar y entregar sí se espera casi siempre. Es una primera propuesta: se ajusta cuando lo juegue gente de verdad.
 */
export const CORTES: Record<Factor, readonly [medio: number, alto: number]> = {
  entenderse: [45, 75], compartir: [50, 80], cambiar: [50, 80], sostener: [35, 65], cooperar: [55, 80],
  cara: [30, 65], afecta: [40, 70], numeros: [50, 75], organizarse: [60, 85], escribir: [50, 80],
  seguimiento: [50, 85], aclarar: [40, 70],
};
export const estadoDe = (f: Factor, valor: number): Estado => (valor >= CORTES[f][1] ? "alto" : valor >= CORTES[f][0] ? "medio" : "bajo");
/** Lo hizo, a medias o no. */
const nivel = (v: number): 0 | 1 | 2 => (v >= 0.67 ? 2 : v >= 0.34 ? 1 : 0);

/** `en`: el acuerdo del que hablaban, si fue en una junta, o lo que le pidieron. */
export type Momento = { dia: number; en: string; f: Factor; bien: boolean; peso: number; dice: Par };
const media = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length;
/** Lo que vale la pena contar, ya en palabras. Un juego de diez rondas es un solo momento. */
export function momentos(datos: Dato[], p: Puesto, guion: Guion): Momento[] {
  const o: Momento[] = [], van = new Map<string, Dato[]>();
  for (const x of datos) if (x.puesto === p) { if (x.tipo === "relevo") van.clear(); const k = `${x.dia} ${x.tipo} ${x.tipo === "asunto" ? x.dato.cual : x.junta ?? ""}`; van.set(k, [...(van.get(k) ?? []), x]); }
  const mios = evidencias(datos, p);
  for (const g of van.values()) {
    const { dia, tipo, junta } = g[0], pide = tipo === "asunto" ? guion.bandeja?.find((y) => y.id === g[0].dato.cual) : undefined, a = acuerdoDe(guion, junta ?? "")?.asunto ?? pide?.asunto ?? "", d = g.map((x) => x.dato), pon = (f: Factor, bien: boolean, peso: number, dice: Par) => { o.push({ dia, en: tipo === "ronda" ? "" : a, f, bien, peso, dice }); };
    const cuantas = (k: string, v: unknown) => d.filter((y) => y[k] === v).length;
    switch (tipo) {
      case "carta": {
        const x = d[0]; if (!a) break;
        if (d.some((y) => y.despues)) pon("compartir", true, 5, PASO.luego);
        else if (x.que === "todo") pon("compartir", true, 3, PASO.todo);
        else if (x.que === "parte") pon("compartir", x.clase === "ajeno", x.clase === "ajeno" ? 4 : 2, x.clase === "ajeno" ? PASO.cuido : PASO.parte);
        else pon("compartir", false, 3, PASO.nada);
        break;
      }
      case "voto": {
        if (!a) break;
        // Solo la última votación que dijo algo: una junta con seis votaciones no llena la página.
        const de = mios.filter((e) => (e.f === "sostener" || e.f === "cambiar") && e.dia === dia && e.de === junta && e.x.tipo === "voto"), u = de.at(-1); if (!u) break;
        const s = de.find((e) => e.f === "sostener" && e.x === u.x), c = de.find((e) => e.f === "cambiar" && e.x === u.x);
        if (u.x.dato.sumo) pon(s ? "sostener" : "cambiar", true, 4, PASO.seSumo);
        else if (s?.v === 1) pon("sostener", true, 6, c ? PASO.sostuvo : PASO.convencio);
        else if (s) pon("sostener", false, 2, PASO.seFue);
        if (c && !u.x.dato.sumo && s?.v !== 1) pon("cambiar", c.v === 1, c.v === 1 ? 3 : 2, c.v === 1 ? PASO.cambio : PASO.firme);
        break;
      }
      case "reabre": if (a) pon("sostener", true, 5, PASO.reabrio); break;
      case "duele": if (a) pon("afecta", d[0].acerto === true, d[0].acerto ? 2 : 1, d[0].acerto ? PASO.vio : PASO.noVio); break;
      case "cara": if (a) pon("cara", d[0].se_ofrecio === true, d[0].se_ofrecio ? 5 : 1, d[0].se_ofrecio ? PASO.seOfrecio : PASO.noSeOfrecio); break;
      case "reporte": if (Number(d[0].delicados) > 0 && d[0].contados === d[0].delicados) pon("cara", true, 5, PASO.delicado); break;
      case "jefe": if (d[0].respuesta === "voy" || d[0].respuesta === "ayuda") pon("cara", true, 2, PASO.todavia); else if (d[0].respuesta === "mostrar" || d[0].respuesta === "callar") pon("cara", true, 3, PASO.noCulpo); break;
      case "ayuda": pon("cooperar", true, 5, PASO.ayudo); break;
      case "asunto": {
        if (!pide) break; const fin = d.find((y) => y.hizo === "resolvio");
        if (fin?.busco) pon("aclarar", true, 4, pide.falta ? PASO.pregunto : PASO.busco); else if (fin?.busco === false && !fin.sirve) pon("aclarar", false, 2, PASO.sinPreguntar);
        if (fin) pon("seguimiento", true, fin.pidio_tiempo ? 3 : 1, fin.pidio_tiempo ? PASO.aviso : PASO.contesto); else if (d.some((y) => y.hizo === "vencio")) pon("seguimiento", false, 3, PASO.vencio);
        if (d.some((y) => y.hizo === "hallo")) pon("aclarar", true, 4, PASO.hallo); if (d.some((y) => y.hizo === "regreso" && y.sabia)) pon("cooperar", true, 4, PASO.regreso);
        break;
      }
      case "correo": { if (d[0].reviso !== "ia" && d[0].reviso !== "frases") break; const n = [d[0].uno, d[0].dos, d[0].tres].filter((y) => y === true).length; if (n === 3) pon("escribir", true, 4, PASO.completo); else if (n < 2) pon("escribir", false, 2, PASO.incompleto); break; }
      case "publica": if (d[0].texto === "claro") pon("escribir", true, 2, PASO.claro); else if (d[0].texto === "exagerado") pon("escribir", false, 2, PASO.deMas); break;
      case "puntual": { const t = Math.max(...d.map((y) => Number(y.tarde) || 0)); if (t <= 5) pon("organizarse", true, 1, PASO.aTiempo); else if (t > 15) pon("organizarse", false, 2, CUANTAS.tarde(t)); break; }
      case "dia": { const x = d[0]; if (!x.llego) pon("organizarse", false, 3, PASO.falto); else if (!x.termino || !x.entrego) pon("organizarse", false, 2, PASO.sinEntregar); else pon("organizarse", true, 1, PASO.entrego); break; }
      case "taller": {
        const cual = d[0].cual as TallerId, f = DE_TALLER[cual], t = DE_TALLERES[cual]; if (!f || !t || d.length < RONDAS) break;
        if (d.every((y) => y.acerto && y.intentos === 1)) pon(f, true, 3, t.bien); else if (d.every((y) => !y.acerto)) pon(f, false, 1, t.mal); break;
      }
      case "ronda": switch (d[0].juego) {
        case "infiltrado": { const si = cuantas("acerto", true), no = cuantas("acerto", false); if (si) pon("entenderse", true, 3, CUANTAS.infiltrado(si)); if (no > si) pon("entenderse", false, 1, CUANTAS.noInfiltrado(no)); break; }
        case "fuerte": if (d.some((y) => y.gano && y.errores === 0)) pon("entenderse", true, 3, PASO.caja); break;
        case "retrato": { const si = cuantas("acerto", true), no = cuantas("acerto", false); if (d.some((y) => y.le_atinaron === 100)) pon("entenderse", true, 4, PASO.describio); else if (si) pon("entenderse", true, 2, CUANTAS.reconocio(si)); if (no > si) pon("entenderse", false, 1, CUANTAS.noReconocio(no)); break; }
        case "orden": if (d.some((y) => y.gano && y.fallas === 0)) pon("organizarse", true, 2, PASO.orden); break;
        case "escala": { const si = cuantas("acerto", true); if (si === d.length) pon("entenderse", true, 3, PASO.escala); else if (!si) pon("entenderse", false, 1, PASO.noEscala); break; }
        case "dibujalo": { const x = media(d.map((y) => Number(y.parecido) || 0)); if (x >= 95) pon("entenderse", true, 4, PASO.dibujo); else if (x < 70) pon("entenderse", false, 1, PASO.noDibujo); break; }
        case "trueque": if (d.some((y) => Number(y.favores) > 0)) pon("cooperar", true, 5, PASO.favor); else if (d.every((y) => y.gano)) pon("cooperar", true, 3, PASO.trueque); break;
        case "comun": { const puso = d.map((y) => Number(y.puso) || 0); if (d.some((y) => y.tentado && y.puso === 10)) pon("cooperar", true, 6, PASO.tentacion); else if (puso.every((y) => y === 10)) pon("cooperar", true, 4, PASO.puso); if (media(puso) < 5) pon("cooperar", false, 2, PASO.guardo); break; }
        case "cuanto": { const si = cuantas("a_la_primera", true); if (si) pon("numeros", true, 2, CUANTAS.cuenta(si)); if (media(d.map((y) => Math.min(100, Number(y.ojo_falla) || 0))) > 60) pon("numeros", false, 1, PASO.noCuenta); break; }
      }
    }
  }
  return o.sort((x, y) => x.dia - y.dia || y.peso - x.peso);
}

/** Con cuántas ocasiones de cada lado se compara el principio con el final, y qué tan grande tiene que ser la diferencia para no creerle a la suerte. */
export const CAMBIO = { ocasiones: 4, seguro: 2.3 };
/** Compara a la persona consigo misma: la primera mitad de los días contra la segunda. Null si no alcanza o pudo ser suerte. */
export function cambio(o: Ocasion[], dias: number): { sube: boolean; antes: Ocasion[]; despues: Ocasion[] } | null {
  const antes = o.filter((x) => x.dia <= dias / 2), despues = o.filter((x) => x.dia > dias / 2); if (Math.min(antes.length, despues.length) < CAMBIO.ocasiones) return null;
  const v = o.map((x) => x.v), m = media(v), varia = v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1), d = media(despues.map((x) => x.v)) - media(antes.map((x) => x.v));
  return varia && Math.abs(d) / Math.sqrt(varia * (1 / antes.length + 1 / despues.length)) >= CAMBIO.seguro ? { sube: d > 0, antes, despues } : null;
}

const deQue = (de: string, g: Guion): Par => { const x = de in JUEGOS ? JUEGOS[de as JuegoId].nombre : de in NOMBRE_TALLER ? NOMBRE_TALLER[de as TallerId] : acuerdoDe(g, de)?.asunto ?? g.bandeja?.find((a) => a.id === de)?.asunto; return x ? [x, x] : DE_QUE[de] ?? [de, de]; };
/** Lo que se anota solo, sin que la persona haya decidido nada. */
const SOLO = new Set(["relevo", "junta_empieza", "junta_termina", "se_fue", "llamada", "no_contesto", "dia", "reflexion"]), decidio = (x: Dato) => !SOLO.has(x.tipo) && !(x.tipo === "asunto" && (x.dato.hizo === "vencio" || x.dato.hizo === "hallo"));
/** De mayor a menor, cuántas veces salió cada una. */
const cuentaDe = <T extends string>(x: T[]) => [...new Set(x)].map((k) => ({ k, veces: x.filter((y) => y === k).length })).sort((a, b) => b.veces - a.veces);
/** Lo que esa persona dijo de sí misma: por qué votó, qué cambiaría y cómo le fue después con eso. No se califica. */
function susPalabras(mios: Dato[]) {
  const piensa = mios.filter((x) => x.tipo === "reflexion"), fue = (k: string) => piensa.filter((x) => x.dato.fue === k).length;
  return { peso: cuentaDe(mios.flatMap((x) => (x.tipo === "voto" && esPorque(x.dato.porque) ? [x.dato.porque as Porque] : []))), quiso: cuentaDe(piensa.flatMap((x) => (esCambio(x.dato.cambia) ? [x.dato.cambia as Cambia] : []))), hizo: fue("si"), fue: LE_FUE(fue("si"), fue("medias"), fue("no")) };
}

/** Qué le contestó a Don Rubén y qué le contó, en frases. Vacío si nunca le preguntó nada. */
function conJefe(mios: Dato[]): Par[] {
  const suma = (x: Dato[], k: string) => x.reduce((s, y) => s + (Number(y.dato[k]) || 0), 0), dijo = (...r: string[]) => mios.filter((x) => x.tipo === "jefe" && r.includes(String(x.dato.respuesta)));
  const bien = dijo("si", "voy", "ayuda"), mal = dijo("mostrar", "callar", "culpar"), rep = mios.filter((x) => x.tipo === "reporte"), de = suma(rep, "delicados");
  return [
    ...(bien.length ? [CON_JEFE.pregunto(bien.length), CON_JEFE.faltaba(bien.filter((x) => x.dato.respuesta === "si" && !x.dato.cierto).length, bien.length)] : []),
    ...(mal.length ? [CON_JEFE.reclamo(mal.length), CON_JEFE.senalo(dijo("culpar").length, mal.length)] : []),
    ...(de ? [CON_JEFE.conto(suma(rep, "contados"), de)] : []),
  ];
}

export type Quien = { apodo: string; puesto: Puesto; club: { nombre: string; color: string }; guion: Guion; /** Qué opción quedó firmada en cada acuerdo. */ firmado?: Record<string, number> };
const minus = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);
/** Cómo le fue en cada semana. Solo si en todas hubo con qué comparar. */
const JUSTAS = 3;
function porSemana(o: Ocasion[], dias: number): string | null {
  const s = Array.from({ length: semanaDe(dias) }, (_, i) => o.filter((x) => semanaDe(x.dia) === i + 1)); if (s.length < 2 || s.some((x) => x.length < JUSTAS)) return null;
  return s.map((x, i) => `Semana ${i + 1}: ${x.filter((y) => nivel(y.v) === 2).length} de ${x.length}`).join(". ") + ".";
}
/** El resultado completo. `dias` = cuántos días se han jugado. */
export function resultado(q: Quien, datos: Dato[], dias: number, voz: Voz) {
  const i = voz === "tu" ? 0 : 1, p = q.puesto, m = medir(datos, p), mios = suyosDe(datos, p), todos = momentos(datos, p, q.guion), dichos = new Set<Momento>(), ya = new Map<string, number>();
  const hechas = (o: Ocasion[]) => o.filter((x) => nivel(x.v) === 2).length;
  const linea = (f: Factor) => {
    const x: Medido = m[f], e = x.valor === null ? null : estadoDe(f, x.valor), c = cambio(x.ocasiones, dias);
    return {
      f, nombre: DICE[f].nombre[i], estado: e, etiqueta: e && ESTADOS[e][i], dice: e && DICE[f][e][i], valor: x.valor, decisiones: x.de, dias: x.dias, si: hechas(x.ocasiones), medias: x.ocasiones.filter((o) => nivel(o.v) === 1).length, veces: x.ocasiones.length,
      puntos: [...x.ocasiones].sort((a, b) => a.dia - b.dia).map((o) => ({ dia: o.dia, nivel: nivel(o.v), que: `${nombreDia(o.dia)}. ${deQue(o.de, q.guion)[i]}` })),
      cambio: c && `${c.sube ? "Subió" : "Bajó"}: al principio ${hechas(c.antes)} de ${c.antes.length}, al final ${hechas(c.despues)} de ${c.despues.length}.`,
      semanas: porSemana(x.ocasiones, dias),
    };
  };
  const lineas = factoresDe(q.guion).map(linea), sabidas = lineas.filter((x) => x.valor !== null).sort((a, b) => b.valor! - a.valor! || b.veces - a.veces);
  /** Con qué se demuestra: el momento de más peso que diga lo mismo. */
  const tarjeta = (x: (typeof lineas)[number], bien: boolean) => { const y = todos.filter((k) => k.f === x.f && k.bien === bien).sort((a, b) => b.peso - a.peso)[0]; if (y) dichos.add(y); return { f: x.f, nombre: x.nombre, dice: x.dice!, si: x.si, veces: x.veces, momento: y ? { dia: nombreDia(y.dia), en: y.en, texto: y.dice[i] } : null }; };
  /** De lo que todavía no alcanza para saberse se enseña lo que hay, sin ponerle nombre. `van`: cuántas decisiones lleva. */
  const pendiente = ({ f, nombre }: (typeof lineas)[number]) => {
    const e = evidencias(datos, p).filter((x) => x.f === f), van = e.length;
    return { f, nombre, van, pista: !van ? "No se dio la ocasión." : van < SUFICIENTES ? `${van === 1 ? "Va una decisión" : `Van ${van} decisiones`} y hacen falta ${SUFICIENTES}.` : `Bien en ${e.filter((x) => nivel(x.v) === 2).length} de ${van}, pero todo el mismo ${nombreDia(e[0].dia).toLowerCase()}. Falta verlo otro día.` };
  };
  const altos = sabidas.filter((x) => x.estado === "alto"), fuertes = (altos.length ? altos.slice(0, 3) : sabidas.filter((x) => x.estado === "medio").slice(0, 2)).map((x) => tarjeta(x, true));
  // Lo que sigue: lo más bajo. Si nada salió bajo, lo que todavía puede subir; nunca lo mismo que ya se dijo arriba.
  const resto = sabidas.filter((x) => x.estado !== "alto" && !fuertes.some((y) => y.f === x.f)).reverse(), bajos = resto.filter((x) => x.estado === "bajo");
  const practicar = (bajos.length ? bajos.slice(0, 2) : resto.slice(0, 1)).map((x) => ({ ...tarjeta(x, false), hazlo: DICE[x.f].hazlo, casa: DICE[x.f].casa }));
  const juntas = mios.filter((x) => x.tipo === "junta_termina"), entro = mios.filter((x) => x.tipo === "junta_empieza"), con = (x: Dato) => datos.filter((y) => y.tipo === "junta_empieza" && y.junta === x.junta && y.dia === x.dia && y.puesto !== p), minutos = (t: string) => mios.filter((x) => x.tipo === t).reduce((s, x) => s + (Number(x.dato.min) || 0), 0);
  const llamadas = mios.filter((x) => x.tipo === "llamada" && !x.dato.acuerdo), llego = mios.filter((x) => x.tipo === "dia"), jefe = conJefe(mios).map((x) => x[i]), dijo = susPalabras(mios), supo = new Set(mios.filter((x) => x.tipo === "carta").map((x) => `${x.dia} ${x.junta}`)).size;
  /** Qué votó ese día, si le tocó junta, y qué se firmó. */
  const voto = (d: number) => q.guion.acuerdos.filter((a) => a.dia === d).flatMap((a) => {
    const v = votoDe(mios, a.id), t = (k: number) => a.opciones[k].texto, f = v && q.firmado?.[a.id];
    return v ? [{ en: a.asunto, texto: [(v.primero === v.final ? VOTO.uno(t(v.final)) : VOTO.dos(t(v.primero), t(v.final)))[i], v.porque && PESABA[v.porque][i], typeof f === "number" && f !== v.final && VOTO.firmaron(t(f))[i]].filter(Boolean).join(" ") }] : [];
  });
  return {
    voz, apodo: q.apodo, club: q.club, cuenta: q.guion.cuenta, cargo: q.guion.puestos[p].nombre, /** «Finanzas: sabe cuánto hay de verdad.» */ puesto: `${q.guion.puestos[p].nombre}: ${minus(q.guion.puestos[p].hace)}.`, decisiones: mios.filter(decidio).length,
    /** Lo que más importa aquí: cuánto habló y con cuánta gente. */
    convivio: { minutos: minutos("junta_termina") + minutos("se_fue"), juntas: juntas.length, personas: new Set(entro.flatMap((x) => con(x).map((y) => y.puesto))).size, deFrente: new Set(entro.filter((x) => !x.dato.lejos && con(x).some((y) => !y.dato.lejos)).map((x) => `${x.dia} ${x.junta}`)).size, llamadas: llamadas.length, minLlamadas: Math.round(llamadas.reduce((s, x) => s + (Number(x.dato.seg) || 0), 0) / 60), llego: llego.filter((x) => x.dato.llego).length, dias: llego.length },
    mejor: MEJOR[altos.length ? "alto" : "medio"][i], fuertes, practicar, lineas: sabidas, faltan: lineas.filter((x) => x.valor === null).map(pendiente),
    /** Dos momentos por día, a lo más uno que no salió bien. Los de arriba ya no salen y lo que se repite va perdiendo lugar. */
    diario: Array.from({ length: dias }, (_, d) => {
      const o: Momento[] = [], hoy = todos.filter((x) => x.dia === d + 1 && !dichos.has(x)), vale = (x: Momento) => x.peso - 2 * (ya.get(x.dice[0]) ?? 0);
      while (o.length < 2) { const x = hoy.filter((y) => !o.includes(y) && (y.bien || o.every((z) => z.bien))).sort((m, n) => vale(n) - vale(m))[0]; if (!x) break; o.push(x); ya.set(x.dice[0], (ya.get(x.dice[0]) ?? 0) + 1); }
      return { dia: nombreDia(d + 1), votos: voto(d + 1), momentos: o.map((x) => ({ texto: x.dice[i], en: x.en, bien: x.bien })) };
    }).filter((x) => x.momentos.length + x.votos.length),
    jefe: jefe.length ? { dice: jefe, sirve: DEL_JEFE[i] } : null,
    /** Dicho por esa persona: qué pesó más en cada votación y qué cambiaría al terminar cada día. */
    peso: dijo.peso.map((x) => ({ texto: PESO[x.k][i], veces: x.veces })), quiso: dijo.quiso.map((x) => ({ texto: QUIERE[x.k][i], veces: x.veces })), fue: dijo.fue?.[i] ?? null,
    situacion: [...(supo ? [SITUACION.sabia(supo)] : []), SITUACION.horas, SITUACION.equipo(new Set(datos.map((x) => x.puesto)).size, LISTA_PUESTOS.length)].map((x) => x[i]), limites: LIMITES.map((x) => x[i]),
    dias, casa: voz === "su" ? EN_CASA : [],
  };
}
export type Hoja = ReturnType<typeof resultado>;

/**
 * Lo que ve quien juega en los niveles 1 y 2: hasta tres cosas que se le dieron, cada una con un momento suyo, y una sola para probar.
 * Sin números, sin lo que salió mal, sin lo que falta y sin decirle que hay algo más bajo: eso va completo a quien le acompaña.
 */
export function basica(q: Quien, datos: Dato[], dias: number) {
  const h = resultado(q, datos, dias, "tu"), buenos = momentos(datos, q.puesto, q.guion).filter((x) => x.bien).sort((a, b) => b.peso - a.peso), altos = h.lineas.filter((x) => x.estado === "alto").map((x) => x.f);
  const logros = [...new Set([...altos, ...buenos.map((x) => x.f)])].slice(0, 3).map((f) => {
    const y = buenos.find((x) => x.f === f);
    return { f, nombre: DICE[f].nombre[0], dice: altos.includes(f) ? DICE[f].alto[0] : null, momento: y ? { dia: nombreDia(y.dia), en: y.en, texto: y.dice[0] } : null };
  });
  const { minutos, minLlamadas, juntas, personas } = h.convivio, dijo = susPalabras(suyosDe(datos, q.puesto)), meta = dijo.quiso.find((x) => x.k !== "igual");
  return { apodo: h.apodo, club: h.club, cargo: h.cargo, decisiones: h.decisiones, convivio: { minutos: minutos + minLlamadas, juntas, personas }, logros, prueba: h.practicar[0]?.hazlo ?? null,
    /** Su propia meta, la que más repitió, y cuántas veces dijo que la cumplió. */
    meta: meta ? { texto: QUIERE[meta.k][0], hizo: dijo.hizo } : null };
}
export type HojaBasica = ReturnType<typeof basica>;
