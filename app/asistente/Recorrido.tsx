"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { trackAsistentePaso } from "@/app/_components/AcquisitionTracker";
import Escena from "@/app/_ui/Escena";
import type { Dibujo } from "@/lib/articulos/portada";
import Multitud, { type MandoMultitud } from "@/app/simulador/Multitud";
import { Cambio, Cuentas, ESTILO, Frenos, Grupo, OtroPrecio, bordeDe, frasesDe, titularDe } from "@/app/simulador/piezas";
import { VACIO, cuerpoDe, precioDe, useSimulacion, type Campos, type Corrida, type FinPublico } from "@/app/simulador/useSimulacion";
import { ETAPAS, giroDe, type Etapa } from "@/lib/asistente/perfil";
import type { PlanId } from "@/lib/asistente/planes";
import type { Telefono } from "@/lib/asistente/telefono-campo";
import type { Persona } from "@/lib/simulador/core";
import Demo from "./Demo";
import Estudio from "./Estudio";
import { LoQueLleva, PlanSugerido } from "./TuAsistente";

const PREGUNTAS = ["negocio", "como", "precio", "etapa"] as const;
type Pregunta = (typeof PREGUNTAS)[number];
type Lamina = "resultado" | "frenos" | "cambiar" | "estudio" | "asistente" | "demo" | "plan";
type Pantalla = Pregunta | "corriendo" | Lamina;
const esPregunta = (p: Pantalla): p is Pregunta => (PREGUNTAS as readonly string[]).includes(p);

const EJEMPLOS: Array<[string, Etapa, Campos]> = [
  ["Frutería", "vendo", { ...VACIO, producto: "Frutería a domicilio", detalle: "Vendo cajas de fruta de 5 kg para la semana. Compro en el mercado de abastos y entrego los martes.", precio: "280" }],
  ["Dentista", "vendo", { ...VACIO, producto: "Consultorio dental", detalle: "Limpiezas, resinas y ortodoncia. Atiendo con cita de lunes a sábado.", precio: "600" }],
  ["Ropa", "vendo", { ...VACIO, producto: "Ropa para mujer por Instagram", detalle: "Vestidos y blusas por talla. Envío a todo México y a veces aparto con anticipo.", precio: "450" }],
  ["Una idea", "idea", { ...VACIO, producto: "Clases de inglés por WhatsApp", detalle: "15 minutos al día con maestra, para adultos que trabajan.", precio: "450" }],
];
const DIBUJO_ETAPA: Record<Etapa, Dibujo> = { idea: "rayo", vendo: "tienda", equipo: "personas", anuncios: "megafono" };
const PRECIOS = ["50", "150", "500", "1500"];
const SIGUE: Partial<Record<Lamina, string>> = { resultado: "Ver qué los frena", frenos: "Ver qué cambiar", asistente: "Probarlo aquí", demo: "Ver mi plan" };

const display = "font-[family-name:var(--font-display)]";
const campo = "w-full rounded-xl border-2 border-white/15 bg-[#0b0b12]/90 text-[#f6f3ec] placeholder:text-zinc-500 transition-colors focus:border-[#00f2ff] focus:outline-none";

/** El título entra palabra por palabra; es lo único que se mueve primero. */
function Titular({ children, h1 = false }: { children: string; h1?: boolean }) {
  const T = h1 ? "h1" : "h2";
  return <T tabIndex={-1} className={`as-titulo ${display} text-[1.75rem] font-bold leading-[1.08] text-balance outline-none sm:text-5xl`}>
    {children.split(" ").map((p, i) => <span key={i} style={{ animationDelay: `${Math.min(i, 9) * 32}ms` }} className="as-palabra">{p} </span>)}
  </T>;
}
const Apoyo = ({ children }: { children: ReactNode }) => <p className="as-apoyo mx-auto mt-2 max-w-xl text-sm leading-snug text-zinc-300 sm:mt-3 sm:text-base">{children}</p>;

/**
 * Entrada de Nasus Assistant, una cosa por pantalla y sin deslizar: cuatro preguntas → 100 personas opinan → el resultado en
 * láminas → el estudio → tu asistente. La multitud está siempre abajo y reacciona: arma figuras, hace la ola, camina a su
 * grupo y desfila. El botón «atrás» del teléfono regresa una pantalla.
 */
export default function Recorrido({ gente, correoListo, precios, onFin, onContacto, onWhatsapp, onPagar }: {
  gente: Persona[]; correoListo: boolean; precios: Record<PlanId, number>; onFin: (f: FinPublico | null) => void; onContacto: (c: { tel: Telefono; correo: string }) => void; onWhatsapp: (p: PlanId | undefined, lugar: string) => void; onPagar: (p: PlanId) => void;
}) {
  const [pantalla, setPantalla] = useState<Pantalla>("negocio");
  const [adelante, setAdelante] = useState(true);
  const [campos, setCampos] = useState<Campos>(VACIO);
  const [etapa, setEtapa] = useState<Etapa | null>(null);
  const [fin, setFin] = useState<FinPublico | null>(null);
  const [plan, setPlan] = useState<PlanId>("basica");
  const [enviado, setEnviado] = useState(false);
  const [tiembla, setTiembla] = useState(0);
  const mando = useRef<MandoMultitud>(null);
  const caja = useRef<HTMLDivElement>(null);
  const entrada = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const actual = useRef<Pantalla>("negocio");
  const etapaRef = useRef<Etapa>("vendo");

  const mostrar = useCallback((p: Pantalla, dir: boolean) => { actual.current = p; setAdelante(dir); setPantalla(p); mando.current?.ola(dir); }, []);
  const ir = useCallback((p: Pantalla) => { window.history.pushState({ asi: p }, ""); mostrar(p, true); }, [mostrar]);

  const terminar = (f: FinPublico, primera: Lamina) => {
    setFin(f); onFin(f); setPlan(f.plan?.id ?? "basica"); setEnviado(false);
    window.history.replaceState({ asi: primera }, "");
    mostrar(primera, true);
  };
  const sim = useSimulacion({
    ruta: "/api/simulador", n: 100, mando, cuerpo: (c) => ({ ...cuerpoDe(c), etapa: etapaRef.current }),
    alEmpezar: () => trackAsistentePaso("simulador_inicio"),
    alTerminar: (c) => {
      trackAsistentePaso("simulador_fin");
      const f: FinPublico = { perfil: c.resultado.perfil ?? null, plan: c.resultado.plan ?? null, codigo: c.codigo, resultado: c.resultado, precio: precioDe(c.campos) };
      // Un respiro para ver a los últimos llegar a su grupo.
      setTimeout(() => { if (actual.current === "corriendo") { terminar(f, "resultado"); mando.current?.fiesta(); } }, 1100);
    },
    alFaltarCupo: (f) => terminar(f, f.perfil ? "asistente" : "plan"),
    alFallar: (habia) => { window.history.replaceState({ asi: habia ? "resultado" : "etapa" }, ""); mostrar(habia ? "resultado" : "etapa", false); },
  });
  const { corrida, reiniciar } = sim;
  const conPerfil = !!(fin?.perfil && fin.plan);
  const laminas: Lamina[] = fin ? [...(fin.resultado ? ["resultado", "frenos", "cambiar"] as const : []), ...(correoListo && fin.codigo ? ["estudio"] as const : []), ...(conPerfil ? ["asistente", "demo"] as const : []), "plan"] : [];
  const lista: readonly Pantalla[] = esPregunta(pantalla) ? PREGUNTAS : laminas;
  const lugar = lista.indexOf(pantalla);

  /** Regresa a la multitud votada (o a la de espera) según la pantalla a la que se vuelve. */
  const reponer = useCallback((c: Corrida | null) => {
    if (!c) return mando.current?.poner(gente, false, true);
    mando.current?.poner(c.personas);
    c.votos.forEach((v, i) => { if (v) mando.current?.decidir(i, v.d === "compra" ? 0 : v.d === "tal_vez" ? 1 : 2, { ...v, pienso: "" }); });
  }, [gente]);

  useEffect(() => {
    const volver = (e: PopStateEvent) => {
      const antes = actual.current;
      let p = ((e.state as { asi?: Pantalla } | null)?.asi ?? "negocio") as Pantalla;
      if (p === "corriendo" || (!esPregunta(p) && !fin)) p = "etapa";
      if (p === antes) return;
      if (antes === "corriendo") reiniciar();
      if (esPregunta(p) !== esPregunta(antes) || antes === "corriendo") reponer(esPregunta(p) ? null : corrida);
      const orden: Pantalla[] = [...PREGUNTAS, "corriendo", "resultado", "frenos", "cambiar", "estudio", "asistente", "demo", "plan"];
      mostrar(p, orden.indexOf(p) > orden.indexOf(antes));
    };
    window.addEventListener("popstate", volver);
    return () => window.removeEventListener("popstate", volver);
  }, [fin, corrida, reiniciar, reponer, mostrar]);

  // Lo que hace la gente en cada pantalla.
  useEffect(() => {
    const m = mando.current;
    if (pantalla === "como") m?.acto("globo");
    else if (pantalla === "precio") m?.acto("peso");
    else if (pantalla === "etapa") m?.acto("flecha");
    else if (pantalla === "negocio" || pantalla === "corriendo" || pantalla === "resultado") m?.acto("multitud");
    else if (pantalla === "plan" && (caja.current?.clientHeight ?? 0) > 170) m?.acto("palomita");
    else m?.acto("desfile");
  }, [pantalla]);

  // El teclado se abre solo a partir de la segunda pregunta; en compu, desde la primera. En las demás, el foco va al título.
  const montado = useRef(false);
  useLayoutEffect(() => {
    const primera = !montado.current;
    montado.current = true;
    if (primera && !window.matchMedia("(pointer: fine)").matches) return;
    if (entrada.current) entrada.current.focus({ preventScroll: true });
    else if (!primera) document.querySelector<HTMLElement>(".as-titulo")?.focus({ preventScroll: true });
  }, [pantalla]);

  const escribir = (c: Partial<Campos>) => { setCampos((v) => ({ ...v, ...c })); mando.current?.tecla(); if (sim.error) sim.setError(""); };
  const simular = (c: Campos, base: Corrida | null) => { ir("corriendo"); void sim.correr(c, null, base); };
  const seguir = (e?: FormEvent) => {
    e?.preventDefault();
    if (pantalla === "negocio" && campos.producto.trim().length < 3) { setTiembla((x) => x + 1); return sim.setError("Escríbelo en una frase corta, por ejemplo «Frutería a domicilio»."); }
    if (pantalla === "negocio") trackAsistentePaso("pregunta_negocio");
    ir(PREGUNTAS[PREGUNTAS.indexOf(pantalla as Pregunta) + 1]);
  };
  const escoger = (e: Etapa) => {
    setEtapa(e); etapaRef.current = e;
    if (campos.producto.trim().length < 3) { mostrar("negocio", false); return sim.setError("Cuéntame de qué es tu negocio o tu idea."); }
    simular(campos, null);
  };
  const atras = () => window.history.back();
  const otroPrecio = (p: number) => { if (!corrida) return; const c = { ...corrida.campos, precio: String(p) }; setCampos(c); simular(c, corrida); };
  const nueva = () => { reiniciar(); setFin(null); onFin(null); setCampos(VACIO); setEtapa(null); reponer(null); ir("negocio"); };
  const avanzar = () => { const s = laminas[laminas.indexOf(pantalla as Lamina) + 1]; if (s) ir(s); };

  const r = fin?.resultado ?? null, total = sim.cuenta[0] + sim.cuenta[1] + sim.cuenta[2];
  const boton = "mi-tecla mi-cta flex min-h-14 w-full items-center justify-center gap-2 rounded-xl px-6 text-lg font-bold sm:mx-auto sm:w-auto sm:min-w-72";
  const continuar = (texto: string) => <button className={`${boton} mt-4 sm:mt-5`}>{texto} <span aria-hidden="true" className="mi-flecha">→</span></button>;
  const siguiente = laminas[laminas.indexOf(pantalla as Lamina) + 1];

  return <div className="flex min-h-0 flex-1 flex-col">
    <style>{ESTILO}</style>
    <div className="mx-auto flex h-11 w-full max-w-3xl shrink-0 items-center gap-3 px-4">
      {pantalla !== "negocio" ? <button type="button" onClick={atras} aria-label="Regresar" className="mi-press -ml-2 grid h-11 w-11 shrink-0 place-items-center text-xl text-zinc-300 hover:text-white">←</button> : null}
      {pantalla !== "corriendo" && <div role="img" aria-label={`Paso ${lugar + 1} de ${lista.length}`} className="flex flex-1 gap-1.5">
        {lista.map((p, i) => <span key={p} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/12"><span className="block h-full origin-left rounded-full bg-[#00f2ff] transition-transform duration-500 ease-[cubic-bezier(.23,1,.32,1)]" style={{ transform: `scaleX(${i <= lugar ? 1 : 0})` }} /></span>)}
      </div>}
    </div>

    <div key={pantalla} data-dir={adelante ? "ida" : "vuelta"} className={`as-pantalla relative z-10 mx-auto w-full max-w-3xl px-5 pt-1 sm:pt-4 ${pantalla === "demo" ? "flex min-h-0 flex-1 flex-col pb-3" : "min-h-0 overflow-y-auto pb-2"} ${esPregunta(pantalla) ? "text-center" : ""}`}>
      {pantalla === "negocio" && <form onSubmit={seguir} noValidate>
        <Titular h1>¿De qué es tu negocio o tu idea?</Titular>
        <Apoyo>100 personas simuladas te dicen si te comprarían. Y te armo el asistente que lo lleva por WhatsApp.</Apoyo>
        <input key={tiembla} ref={entrada} autoFocus={tiembla > 0} value={campos.producto} onChange={(e) => escribir({ producto: e.target.value })} maxLength={160} autoComplete="off" enterKeyHint="next" aria-label="Tu negocio o idea" aria-invalid={!!sim.error} placeholder="Frutería a domicilio" className={`${campo} mt-4 h-14 px-4 text-center text-lg sm:mt-7 sm:h-[4.5rem] sm:text-2xl ${tiembla ? "as-tiembla" : ""}`} />
        {continuar("Seguir")}
        <div className="as-ejemplos mt-4 flex flex-wrap items-center justify-center gap-1.5 text-[13px] sm:gap-2 sm:text-sm">
          {EJEMPLOS.map(([nombre, et, c]) => <button key={nombre} type="button" onClick={() => { setCampos(c); setEtapa(et); sim.setError(""); ir("como"); }} className="mi-press min-h-11 rounded-full border border-white/20 px-2.5 text-zinc-200 sm:px-4 transition-colors hover:border-[#c4a882] hover:text-white">{nombre}</button>)}
        </div>
      </form>}

      {pantalla === "como" && <form onSubmit={seguir}>
        <Titular>¿Cómo funciona?</Titular>
        <Apoyo>Qué vendes, a quién y cómo trabajas. Entre más me cuentes, mejor te conocen.</Apoyo>
        <textarea ref={entrada} value={campos.detalle} onChange={(e) => escribir({ detalle: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); seguir(); } }} maxLength={600} rows={3} enterKeyHint="next" aria-label="Cómo funciona" placeholder="Vendo cajas de fruta de 5 kg y entrego los martes." className={`${campo} mt-4 resize-none px-4 py-3 text-lg leading-snug sm:mt-6 sm:text-xl`} />
        {continuar(campos.detalle.trim() ? "Seguir" : "Saltar")}
      </form>}

      {pantalla === "precio" && <form onSubmit={seguir}>
        <Titular>¿En cuánto lo vendes?</Titular>
        <Apoyo>En pesos. Si todavía no sabes, sáltalo.</Apoyo>
        <label className="relative mx-auto mt-4 block max-w-sm sm:mt-6"><span className="sr-only">Precio en pesos</span><span aria-hidden="true" className="font-pixel absolute left-4 top-1/2 -translate-y-1/2 text-3xl text-[#c4a882]">$</span>
          <input ref={entrada} value={campos.precio} onChange={(e) => escribir({ precio: e.target.value.replace(/[^\d.,]/g, "") })} inputMode="decimal" enterKeyHint="next" autoComplete="off" maxLength={12} placeholder="0" className={`${campo} font-pixel h-[4.5rem] px-12 text-center text-4xl sm:text-5xl`} /></label>
        <div className="mt-3 flex justify-center gap-2">{PRECIOS.map((p) => <button key={p} type="button" onClick={() => escribir({ precio: p })} className="mi-press min-h-11 rounded-full border border-white/20 px-3.5 text-sm text-zinc-200 transition-colors hover:border-[#c4a882]">${Number(p).toLocaleString("es-MX")}</button>)}</div>
        {continuar(campos.precio ? "Seguir" : "Todavía no sé")}
      </form>}

      {pantalla === "etapa" && <div>
        <Titular>¿En qué vas?</Titular>
        <Apoyo>Toca una y salen a opinar.</Apoyo>
        <div className="mt-4 grid grid-cols-2 gap-3 pb-2 sm:mt-7 sm:grid-cols-4">{(Object.keys(ETAPAS) as Etapa[]).map((e) => <button key={e} type="button" onClick={() => escoger(e)} className={`group mi-tecla mi-tecla--noche flex flex-col items-center gap-2 rounded-2xl p-3 text-center font-bold sm:p-4 ${etapa === e ? "outline outline-2 outline-[#00f2ff]" : ""}`} style={{ ["--canto" as string]: "#c4a882" }}>
          <Escena dibujo={DIBUJO_ETAPA[e]} clave={`etapa-${e}`} className="aspect-[16/10] w-full rounded-xl" /><span className="leading-tight">{ETAPAS[e]}</span></button>)}</div>
      </div>}
      {esPregunta(pantalla) && sim.error && <p role="alert" className="mt-3 text-sm text-[#ffb4a8]">{sim.error}</p>}

      {pantalla === "corriendo" && <div>
        <p className="flex justify-center gap-2 pb-2 text-sm text-zinc-400"><span className="truncate text-[#f6f3ec]">{campos.producto}</span>{campos.precio && <span className="shrink-0">${campos.precio}</span>}</p>
        <Cuentas cuenta={sim.cuenta} />
        <div className="mx-auto mt-4 max-w-md" role="status" aria-live="polite">
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full origin-left bg-[#00f2ff] transition-transform duration-300" style={{ transform: `scaleX(${Math.max(0.04, total / 100)})` }} /></div>
          <p className="mt-2 text-center text-xs text-zinc-400">{sim.paso}</p>
        </div>
      </div>}

      {pantalla === "resultado" && r && corrida && <div className="space-y-3 text-center sm:space-y-5">
        <Titular>{titularDe(r)}</Titular>
        <Cambio c={corrida} anterior={sim.anterior} />
        {sim.error && <p role="alert" className="text-sm text-[#ffb4a8]">{sim.error}</p>}
        <Cuentas cuenta={[r.conteos.compra ?? 0, r.conteos.tal_vez ?? 0, r.conteos.no ?? 0]} />
        <p className="sr-only">Lo comprarían {r.conteos.compra ?? 0}, tal vez {r.conteos.tal_vez ?? 0}, no {r.conteos.no ?? 0}.</p>
        <p className="text-xs leading-snug text-zinc-400">{r.personas} personas simuladas · {r.publicoTexto}. Orienta, no garantiza ventas. Toca a alguien para ver qué piensa.</p>
      </div>}

      {pantalla === "frenos" && r && <div>
        <Titular>Qué los frena</Titular>
        <div className="mt-4 grid gap-5 text-sm text-zinc-200 sm:mt-7 sm:grid-cols-2 sm:gap-8 sm:text-base">
          <Frenos r={r} max={4} />
          <ul className="space-y-2.5">{frasesDe(r, 1).slice(0, 3).map((f) => <li key={f.d + f.pienso} className={`rounded-r-xl border-l-4 bg-white/[.04] px-3 py-2 leading-snug ${bordeDe(f.d)}`}>«{f.pienso}»</li>)}</ul>
        </div>
      </div>}

      {pantalla === "cambiar" && r && corrida && <div>
        <Titular>Qué cambiar</Titular>
        {r.resumen?.cambiar.length ? <ol className="mt-4 space-y-2.5 sm:mt-6 sm:space-y-4">{r.resumen.cambiar.slice(0, 3).map((t, i) => <li key={t} className="flex gap-3 text-[15px] leading-snug sm:text-xl"><span className="font-pixel text-xl leading-none text-[#00f2ff] sm:text-3xl">{i + 1}</span>{t}</li>)}</ol> : <p className="mt-4 text-sm text-zinc-300">No alcanzó para sacar recomendaciones. Vuelve a simular.</p>}
        {r.grupo && <div className="mt-4 text-sm leading-snug text-zinc-300 sm:mt-6"><Grupo r={r} /></div>}
        {precioDe(corrida.campos) !== null && <div className="mt-4 rounded-2xl border border-white/12 p-3 text-sm sm:mt-6"><p className="mb-2 text-zinc-300">Pregúntale a la misma gente con otro precio:</p><OtroPrecio precio={precioDe(corrida.campos)!} onPrecio={otroPrecio} /></div>}
      </div>}

      {pantalla === "estudio" && fin?.codigo && <div className="pb-2 pr-1.5"><Estudio key={fin.codigo} codigo={fin.codigo} onListo={(c) => { setEnviado(true); onContacto(c); mando.current?.fiesta(); }} /></div>}

      {pantalla === "asistente" && fin?.perfil && <div>
        {!fin.resultado && <p className="mb-3 rounded-xl border border-white/12 p-3 text-sm text-zinc-300">Las simulaciones gratis de hoy ya se acabaron, pero con lo que me contaste ya sé qué puede llevar tu asistente.</p>}
        <Titular>{`Así lleva ${fin.perfil.negocio}`}</Titular>
        <p className="mb-4 mt-2 text-sm leading-snug text-zinc-300 sm:mb-6 sm:text-base">Le escribes o le mandas un audio como a un empleado. Toca cada cosa.</p>
        <LoQueLleva perfil={fin.perfil} plan={plan} />
      </div>}

      {pantalla === "demo" && fin?.perfil && <>
        <Titular>Escríbele algo</Titular>
        <div className="mt-3 min-h-0 flex-1 pb-1.5 pr-1.5"><Demo giro={giroDe(fin.perfil)} negocio={fin.perfil.negocio} frases={fin.perfil.frases} producto={fin.resultado?.nombre ?? null} onProbar={() => onWhatsapp(plan, "asistente_demo")} /></div>
      </>}

      {pantalla === "plan" && (fin?.perfil && fin.plan ? <div className="pb-2 pr-1.5">
        <div className="mb-3"><Titular>{`Te conviene ${{ basica: "Básica", pro: "Pro", promax: "Pro Max" }[fin.plan.id]}`}</Titular></div>
        <PlanSugerido perfil={fin.perfil} sugerencia={fin.plan} precios={precios} plan={plan} onPlan={(p) => { setPlan(p); mando.current?.ola(); }} onWhatsapp={() => onWhatsapp(plan, "asistente_simulador")} onPagar={() => onPagar(plan)} />
      </div> : <div className="text-center">
        <Titular>Ahora llévalo por WhatsApp</Titular>
        <Apoyo>Le escribes lo que vendes y lleva tus cuentas, tus pedidos y quién te debe. 5 días gratis, sin tarjeta.</Apoyo>
        <button type="button" onClick={() => onWhatsapp(undefined, "asistente_simulador")} className={`${boton} mt-6`}>Probar gratis en WhatsApp <span aria-hidden="true" className="mi-flecha">→</span></button>
      </div>)}
    </div>

    <div ref={caja} className={`as-gente relative min-h-0 flex-1 ${pantalla === "demo" ? "hidden" : ""}`}><Multitud inicial={gente} mando={mando} className="h-full" /></div>
    <div aria-hidden="true" className="h-px w-full shrink-0 bg-gradient-to-r from-transparent via-[#c4a882]/60 to-transparent" />

    {!esPregunta(pantalla) && pantalla !== "corriendo" && <div className="mx-auto flex w-full max-w-3xl shrink-0 items-center gap-3 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
      <button type="button" onClick={nueva} className="mi-press min-h-11 shrink-0 text-sm text-zinc-400 underline underline-offset-4 hover:text-white">Otra idea</button>
      {siguiente && <button type="button" onClick={avanzar} className={`mi-tecla ${pantalla === "estudio" && !enviado ? "mi-tecla--noche" : "mi-cta"} ml-auto flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl px-5 font-bold sm:max-w-80`}>{SIGUE[pantalla as Lamina] ?? (siguiente === "estudio" ? "Seguir" : "Ver mi asistente")} <span aria-hidden="true" className="mi-flecha">→</span></button>}
      {pantalla === "plan" && <Link href="/asistente/simulador" className="ml-auto grid min-h-11 place-items-center text-sm text-zinc-400 underline underline-offset-4 hover:text-white">Cómo salieron estos datos</Link>}
    </div>}
  </div>;
}
