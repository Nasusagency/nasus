"use client";

import { Toques, campo } from "@/app/academia/_ui/Piezas";
import { dice, LARGO, PASOS_PLAN, type Seguro } from "@/lib/criterio/comun";
import { Area, Confianza, Encabezado, Escoge, Sigue, Texto, useBorrador } from "../_ui/Piezas";
import { Leer, type Paso } from "./Decide";

const NUMERO = ["", "un mensaje", "dos mensajes", "tres mensajes", "cuatro mensajes", "cinco mensajes"];

export function Nuevos({ v, mandar }: Paso) {
  const c = v.cambio!, n = c.papeles.length;
  return <><Encabezado antes={c.cuando} titulo={`${n > 1 ? "Llegaron" : "Llegó"} ${NUMERO[n]}`}><p>{c.dice}</p></Encabezado><Leer papeles={c.papeles} terminar={() => void mandar({ a: "cierra", que: "nuevos" })} /></>;
}

/** Otra vez la misma pregunta. Nada sale escogido: seguir igual también se decide. */
export function Otra({ v, mandar, guarda, volver }: Paso) {
  const c = v.caso!, antes = v.mio.decide, d = v.mio.otra, [x, pon, limpia] = useBorrador(guarda, { opcion: d?.opcion ?? "", razon: d?.razon ?? "", seguro: (d?.seguro ?? 0) as Seguro | 0 }), cambia = !!antes && !!x.opcion && x.opcion !== antes.opcion;
  return <><Encabezado antes="Con lo que sabes ahora" titulo={c.pregunta} />
    {antes && <div className="mt-6 max-w-2xl border-l-4 border-[#c4a882] pl-4 text-lg leading-relaxed"><p>La primera vez escogiste «{c.opciones.find((o) => o.id === antes.opcion)?.nombre}». Ibas a cambiar de opinión si supieras esto:</p><p className="mt-2 text-zinc-300">«{antes.cambiaria}»</p></div>}
    <Escoge nombre={c.pregunta} de={c.opciones} valor={x.opcion} poner={(opcion) => pon({ opcion })} />
    <Area pregunta={!antes || !x.opcion ? "¿Por qué?" : cambia ? "¿Qué te hizo cambiar?" : "¿Por qué sigues con la misma?"} pista={antes ? "Cambiar no vale más que quedarse. Lo que cuenta es la razón." : undefined} valor={x.razon} poner={(razon) => pon({ razon })} max={LARGO.razon} filas={5} />
    <Confianza valor={x.seguro} poner={(seguro) => pon({ seguro })} />
    <Sigue falta={!x.opcion ? "Escoge una opción." : !dice(x.razon) ? "Escribe por qué." : !x.seguro ? "Escoge qué tanto confías." : ""} hacer={async () => { if (await mandar({ a: "otra", ...x })) { limpia(); volver?.(); } }} otro={volver && <Texto onClick={() => { limpia(); volver(); }}>Dejarlo como estaba</Texto>}>{cambia ? "Cambiar mi decisión" : "Decidir"}</Sigue></>;
}

/** Preguntas cerradas: de aquí sale lo que se calcula al final. */
export function Ajustes({ v, mandar, guarda, volver }: Paso) {
  const c = v.cambio!, [x, pon, limpia] = useBorrador<{ ajustes: Record<string, string> }>(guarda, { ajustes: v.mio.ajustes ?? {} }), falta = c.ajustes.find((a) => !x.ajustes[a.id]);
  return <><Encabezado titulo="Esto también te toca decidirlo" /><div className="mt-10 grid gap-10">{c.ajustes.map((a) => <Toques key={a.id} pregunta={a.pregunta} de={a.opciones.map((o) => [o.id, o.texto] as const)} elegido={x.ajustes[a.id] ?? ""} elegir={(k) => pon({ ajustes: { ...x.ajustes, [a.id]: k } })} />)}</div>
    <Sigue falta={falta ? `Te falta una: ${falta.pregunta}` : ""} hacer={async () => { if (await mandar({ a: "ajustes", ...x })) { limpia(); volver?.(); } }} otro={volver && <Texto onClick={() => { limpia(); volver(); }}>Dejarlo como estaba</Texto>}>Seguir</Sigue></>;
}

type Fila = { que: string; quien: number | ""; cuando: number | "" };
const VACIA: Fila = { que: "", quien: "", cuando: "" };
/** Quién hace qué y cuándo, y cómo se va a saber que va mal. */
export function PlanDe({ v, mandar, guarda, volver }: Paso) {
  const c = v.cambio!, p = v.mio.plan, [x, pon, limpia] = useBorrador<{ pasos: Fila[]; alarma: string; entonces: string }>(guarda, { pasos: p?.pasos ?? [VACIA, VACIA, VACIA], alarma: p?.alarma ?? "", entonces: p?.entonces ?? "" });
  const pasos = x.pasos.filter((y) => y.que.trim()), cojo = pasos.findIndex((y) => !dice(y.que) || y.quien === "" || y.cuando === ""), pasa = (i: number, y: Partial<Fila>) => pon({ pasos: x.pasos.map((z, k) => (k === i ? { ...z, ...y } : z)) });
  const falta = pasos.length < PASOS_PLAN.min ? `Escribe al menos ${PASOS_PLAN.min} pasos.` : cojo >= 0 ? `A «${pasos[cojo].que.slice(0, 40)}» le falta quién o cuándo.` : !dice(x.alarma) ? "Escribe cómo te vas a dar cuenta de que va mal." : !dice(x.entonces) ? "Escribe qué haces si pasa." : "";
  const elige = (i: number, k: "quien" | "cuando", de: readonly string[], nombre: string) => <label className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2 text-sm text-zinc-400 sm:block">{nombre}<select value={x.pasos[i][k]} onChange={(e) => pasa(i, { [k]: e.target.value === "" ? "" : Number(e.target.value) })} className={`${campo} sm:mt-1`}><option value="">Escoge</option>{de.map((t, n) => <option key={t} value={n}>{t}</option>)}</select></label>;
  return <><Encabezado titulo="Tu plan"><p>Lo que tiene que pasar para que tu decisión funcione. En orden.</p></Encabezado>
    <ol className="mt-8 grid gap-8">{x.pasos.map((y, i) => <li key={i} className="border-l-4 border-white/15 pl-4 focus-within:border-[#00f2ff]"><label className="block text-sm text-zinc-400">Paso {i + 1}<input value={y.que} maxLength={LARGO.paso} onChange={(e) => pasa(i, { que: e.target.value })} className={`${campo} mt-1`} /></label><div className="mt-3 grid gap-2 sm:max-w-lg sm:grid-cols-2 sm:gap-3">{elige(i, "quien", c.equipo, "Quién")}{elige(i, "cuando", c.plazos, "Cuándo")}</div></li>)}</ol>
    {x.pasos.length < PASOS_PLAN.max && <Texto className="mt-4" onClick={() => pon({ pasos: [...x.pasos, VACIA] })}>Agregar otro paso</Texto>}
    <Area pregunta="¿Cómo te vas a dar cuenta de que va mal?" pista="Algo que se pueda ver o contar, no una sensación." valor={x.alarma} poner={(alarma) => pon({ alarma })} max={LARGO.alarma} filas={2} />
    <Area pregunta="¿Y qué haces si pasa?" valor={x.entonces} poner={(entonces) => pon({ entonces })} max={LARGO.alarma} filas={2} />
    <Sigue falta={falta} hacer={async () => { if (await mandar({ a: "plan", ...x, pasos })) { limpia(); volver?.(); } }} otro={volver && <Texto onClick={() => { limpia(); volver(); }}>Dejarlo como estaba</Texto>}>Seguir</Sigue></>;
}

/** El correo a quienes les toca la decisión. Después lo leen los demás, sin nombre. */
export function Correo({ v, mandar, guarda, volver }: Paso) {
  const c = v.cambio!, [x, pon, limpia] = useBorrador(guarda, { texto: v.mio.correo ?? "" }), ya = [v.caso!.opciones.find((o) => o.id === (v.mio.otra ?? v.mio.decide)?.opcion)?.nombre, ...c.ajustes.map((a) => a.opciones.find((o) => o.id === v.mio.ajustes?.[a.id])?.texto)];
  return <><Encabezado antes={`Para: ${c.correo.para}`} titulo="Díselos tú"><p>{c.correo.dice}</p></Encabezado>
    <Area claro pregunta="Tu correo" pista={`${v.gente.length > 1 ? "El grupo lo va a leer, sin tu nombre." : "Quien modera lo va a leer."} Si lo quieres firmar, fírmalo como alguien de la empresa.`} valor={x.texto} poner={(texto) => pon({ texto })} max={LARGO.correo} filas={12} />
    {ya[0] && <p className="mt-5 max-w-2xl text-base leading-relaxed text-zinc-400">Ya decidiste: {ya.slice(0, 2).filter(Boolean).map((t) => `«${t}»`).join(" y ")}. ¿El correo dice lo mismo?</p>}
    <Sigue falta={dice(x.texto) ? "" : "Escribe el correo."} hacer={async () => { if (await mandar({ a: "correo", ...x })) { limpia(); volver?.(); } }} otro={volver && <Texto onClick={() => { limpia(); volver(); }}>Dejarlo como estaba</Texto>}>Mandar</Sigue></>;
}
