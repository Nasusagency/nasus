"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { trackAsistentePaso } from "@/app/_components/AcquisitionTracker";
import Escena from "@/app/_ui/Escena";
import type { Dibujo } from "@/lib/articulos/portada";
import Multitud, { type MandoMultitud } from "@/app/simulador/Multitud";
import Platica, { type Mensaje } from "@/app/simulador/Platica";
import { Cambio, Cuentas, ESTILO, Frenos, OtroPrecio, titularDe } from "@/app/simulador/piezas";
import { VACIO, cuerpoDe, precioDe, useSimulacion, type Campos, type Corrida, type FinPublico } from "@/app/simulador/useSimulacion";
import { giroDe, type Etapa } from "@/lib/asistente/perfil";
import type { PlanId } from "@/lib/asistente/planes";
import type { Telefono } from "@/lib/asistente/telefono-campo";
import type { Persona } from "@/lib/simulador/core";
import Demo from "./Demo";
import Estudio, { FORM_ESTUDIO } from "./Estudio";
import { PlanSugerido } from "./TuAsistente";

const PREGUNTAS = ["que", "cuenta"] as const;
type Pregunta = (typeof PREGUNTAS)[number];
type Lamina = "resultado" | "detalle" | "demo" | "plan";
type Pantalla = Pregunta | "corriendo" | Lamina;
const esPregunta = (p: Pantalla): p is Pregunta => (PREGUNTAS as readonly string[]).includes(p);

/** Qué quiere probar. Las tres llegan al mismo simulador; cambia el ejemplo y el plan que se sugiere. */
const TIPOS = [
  { id: "idea", nombre: "Una idea de negocio", dibujo: "rayo", ejemplo: "Clases de inglés por WhatsApp" },
  { id: "producto", nombre: "Un producto nuevo", dibujo: "caja", ejemplo: "Chocolate con avellana" },
  { id: "vendo", nombre: "Algo que ya vendo", dibujo: "tienda", ejemplo: "Frutería a domicilio" },
] as const satisfies ReadonlyArray<{ id: string; nombre: string; dibujo: Dibujo; ejemplo: string }>;
type Tipo = (typeof TIPOS)[number]["id"];
const EJEMPLO: Record<Tipo, Campos> = {
  idea: { ...VACIO, producto: "Clases de inglés por WhatsApp", detalle: "15 minutos al día con maestra, para adultos que trabajan.", precio: "450" },
  producto: { ...VACIO, producto: "Chocolate con avellana", detalle: "Barra de 80 g, cacao de Tabasco y avellana entera. La vendo en mi tienda y por WhatsApp.", precio: "95" },
  vendo: { ...VACIO, producto: "Frutería a domicilio", detalle: "Vendo cajas de fruta de 5 kg para la semana. Compro en el mercado de abastos y entrego los martes.", precio: "280" },
};
const SIGUE: Partial<Record<Lamina, string>> = { resultado: "Ver el detalle", detalle: "Ver cómo lo llevas", demo: "Ver mi plan" };

const display = "font-[family-name:var(--font-display)]";
const campo = "w-full rounded-xl border-2 border-white/15 bg-[#0b0b12]/90 text-[#f6f3ec] placeholder:text-zinc-500 transition-colors focus:border-[#00f2ff] focus:outline-none";

/** El título entra palabra por palabra; es lo único que se mueve primero. */
function Titular({ children, h1 = false }: { children: string; h1?: boolean }) {
  const T = h1 ? "h1" : "h2";
  return <T tabIndex={-1} className={`as-titulo ${display} text-[1.75rem] font-bold leading-[1.08] text-balance outline-none sm:text-5xl`}>
    {children.split(" ").map((p, i) => <span key={i} style={{ animationDelay: `${Math.min(i, 9) * 32}ms` }} className="as-palabra">{p} </span>)}
  </T>;
}
/** Lo que contestaron, revuelto: dos que sí, dos que dudan y uno que no. */
function dichos(c: Corrida): Mensaje[] {
  const de = (d: string, n: number) => c.votos.flatMap((v, i) => (v?.pienso && v.d === d ? [{ i, p: c.personas[i], texto: v.pienso, d: v.d }] : [])).slice(0, n);
  const [si, duda, no] = [de("compra", 2), de("tal_vez", 2), de("no", 2)];
  return [si[0], duda[0], no[0], si[1], duda[1], no[1]].filter(Boolean);
}
const Apoyo = ({ children }: { children: ReactNode }) => <p className="as-apoyo mx-auto mt-2 max-w-xl text-sm leading-snug text-zinc-300 sm:mt-3 sm:text-base">{children}</p>;

/**
 * Entrada de Nasus Assistant, una cosa por pantalla y sin deslizar: dos pantallas de preguntas → 100 personas te
 * contestan como en WhatsApp → el resultado → el detalle (difuminado hasta que lo pides por correo) → tu asistente → tu plan. La multitud está siempre abajo y reacciona: arma figuras, hace la ola, camina a su
 * grupo y desfila. El botón «atrás» del teléfono regresa una pantalla.
 */
export default function Recorrido({ gente, correoListo, precios, onFin, onContacto, onWhatsapp, onPagar }: {
  gente: Persona[]; correoListo: boolean; precios: Record<PlanId, number>; onFin: (f: FinPublico | null) => void; onContacto: (c: { tel: Telefono; correo: string }) => void; onWhatsapp: (p: PlanId | undefined, lugar: string) => void; onPagar: (p: PlanId) => void;
}) {
  const [pantalla, setPantalla] = useState<Pantalla>("que");
  const [adelante, setAdelante] = useState(true);
  const [campos, setCampos] = useState<Campos>(VACIO);
  const [tipo, setTipo] = useState<Tipo>("idea");
  const [llegan, setLlegan] = useState<Mensaje[]>([]);
  const [fin, setFin] = useState<FinPublico | null>(null);
  const [plan, setPlan] = useState<PlanId>("basica");
  const [enviado, setEnviado] = useState(false);
  const [mandando, setMandando] = useState(false);
  /** El detalle se ve al pedir el estudio; si el correo está apagado no se piden datos y se ve desde el principio. */
  const [abierto, setAbierto] = useState(!correoListo);
  const [tiembla, setTiembla] = useState(0);
  const mando = useRef<MandoMultitud>(null);
  const caja = useRef<HTMLDivElement>(null);
  const entrada = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const actual = useRef<Pantalla>("que");
  const etapaRef = useRef<Etapa>("vendo");
  const ultimo = useRef(0);

  const mostrar = useCallback((p: Pantalla, dir: boolean) => { actual.current = p; setAdelante(dir); setPantalla(p); mando.current?.ola(dir); }, []);
  const ir = useCallback((p: Pantalla) => { window.history.pushState({ asi: p }, ""); mostrar(p, true); }, [mostrar]);

  const terminar = (f: FinPublico, primera: Lamina) => {
    setFin(f); onFin(f); setPlan(f.plan?.id ?? "basica");
    window.history.replaceState({ asi: primera }, "");
    mostrar(primera, true);
  };
  const sim = useSimulacion({
    ruta: "/api/simulador", n: 100, mando, cuerpo: (c) => ({ ...cuerpoDe(c), etapa: etapaRef.current }),
    alEmpezar: () => { setLlegan([]); trackAsistentePaso("simulador_inicio"); },
    // Contestan casi todos a la vez: se deja pasar uno cada tanto para que se alcance a leer.
    alVotar: (i, p, v) => { const t = performance.now(); if (!v.pienso || t - ultimo.current < 420) return; ultimo.current = t; setLlegan((l) => [...l, { i, p, texto: v.pienso, d: v.d }].slice(-12)); },
    alTerminar: (c) => {
      trackAsistentePaso("simulador_fin");
      const f: FinPublico = { perfil: c.resultado.perfil ?? null, plan: c.resultado.plan ?? null, codigo: c.codigo, resultado: c.resultado, precio: precioDe(c.campos) };
      // Un respiro para ver a los últimos llegar a su grupo.
      setTimeout(() => { if (actual.current === "corriendo") { terminar(f, "resultado"); mando.current?.fiesta(); } }, 1500);
    },
    alFaltarCupo: (f) => terminar(f, f.perfil ? "demo" : "plan"),
    alFallar: (habia) => { window.history.replaceState({ asi: habia ? "resultado" : "cuenta" }, ""); mostrar(habia ? "resultado" : "cuenta", false); },
  });
  const { corrida, reiniciar } = sim;
  const conPerfil = !!(fin?.perfil && fin.plan);
  const laminas: Lamina[] = fin ? [...(fin.resultado ? ["resultado", "detalle"] as const : []), ...(conPerfil ? ["demo"] as const : []), "plan"] : [];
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
      let p = ((e.state as { asi?: Pantalla } | null)?.asi ?? "que") as Pantalla;
      if (p === "corriendo" || (!esPregunta(p) && !fin)) p = "cuenta";
      if (p === antes) return;
      if (antes === "corriendo") reiniciar();
      if (esPregunta(p) !== esPregunta(antes) || antes === "corriendo") reponer(esPregunta(p) ? null : corrida);
      const orden: Pantalla[] = [...PREGUNTAS, "corriendo", "resultado", "detalle", "demo", "plan"];
      mostrar(p, orden.indexOf(p) > orden.indexOf(antes));
    };
    window.addEventListener("popstate", volver);
    return () => window.removeEventListener("popstate", volver);
  }, [fin, corrida, reiniciar, reponer, mostrar]);

  // Lo que hace la gente en cada pantalla.
  useEffect(() => {
    const m = mando.current;
    if (pantalla === "cuenta") m?.acto("globo");
    else if (pantalla === "que" || pantalla === "corriendo" || pantalla === "resultado") m?.acto("multitud");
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
    if (campos.producto.trim().length < 3) { if (pantalla !== "que") mostrar("que", false); setTiembla((x) => x + 1); return sim.setError(`Escríbelo en una frase corta, por ejemplo «${TIPOS.find((t) => t.id === tipo)!.ejemplo}».`); }
    if (pantalla === "que") { trackAsistentePaso("pregunta_negocio"); return ir("cuenta"); }
    etapaRef.current = tipo === "idea" ? "idea" : "vendo";
    simular(campos, null);
  };
  const atras = () => window.history.back();
  const otroPrecio = (p: number) => { if (!corrida) return; const c = { ...corrida.campos, precio: String(p) }; setCampos(c); simular(c, corrida); };
  const nueva = () => { reiniciar(); setFin(null); onFin(null); setCampos(VACIO); reponer(null); ir("que"); };
  const avanzar = () => { const s = laminas[laminas.indexOf(pantalla as Lamina) + 1]; if (s) ir(s); };

  const oferta = `${campos.producto}${campos.precio ? ` a $${campos.precio}` : ""}. ¿Lo comprarías?`;
  const r = fin?.resultado ?? null, total = sim.cuenta[0] + sim.cuenta[1] + sim.cuenta[2];
  const conChat = pantalla === "demo" || pantalla === "corriendo" || pantalla === "resultado";
  const boton = "mi-tecla mi-cta flex min-h-14 w-full items-center justify-center gap-2 rounded-xl px-6 text-lg font-bold sm:mx-auto sm:w-auto sm:min-w-72";
  const continuar = (texto: string) => <button className={`${boton} mt-4 sm:mt-5`}>{texto} <span aria-hidden="true" className="mi-flecha">→</span></button>;
  const siguiente = laminas[laminas.indexOf(pantalla as Lamina) + 1];
  /** Con el formulario del estudio a la vista, el botón grande lo manda; seguir sin él es el enlace chico. */
  const pideEstudio = pantalla === "detalle" && !abierto && !!fin?.codigo;

  return <div className="flex min-h-0 flex-1 flex-col">
    <style>{ESTILO}</style>
    <div className="mx-auto flex h-11 w-full max-w-3xl shrink-0 items-center gap-3 px-4">
      {pantalla !== "que" ? <button type="button" onClick={atras} aria-label="Regresar" className="mi-press -ml-2 grid h-11 w-11 shrink-0 place-items-center text-xl text-zinc-300 hover:text-white">←</button> : null}
      {pantalla !== "corriendo" && <div role="img" aria-label={`Paso ${lugar + 1} de ${lista.length}`} className="flex flex-1 gap-1.5">
        {lista.map((p, i) => <span key={p} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/12"><span className="block h-full origin-left rounded-full bg-[#00f2ff] transition-transform duration-500 ease-[cubic-bezier(.23,1,.32,1)]" style={{ transform: `scaleX(${i <= lugar ? 1 : 0})` }} /></span>)}
      </div>}
    </div>

    <div key={pantalla} data-dir={adelante ? "ida" : "vuelta"} className={`as-pantalla relative z-10 mx-auto w-full max-w-3xl px-5 pt-1 sm:pt-4 ${conChat ? `flex min-h-0 flex-col pb-3 ${pantalla === "demo" ? "flex-1" : "flex-[5]"}` : "min-h-0 overflow-y-auto pb-2"} ${esPregunta(pantalla) ? "text-center" : ""}`}>
      {pantalla === "que" && <form onSubmit={seguir} noValidate>
        <Titular h1>¿Qué quieres probar?</Titular>
        <div role="radiogroup" aria-label="Qué quieres probar" className="mt-4 grid grid-cols-3 gap-2.5 sm:mt-7 sm:gap-4">{TIPOS.map((t) => <button key={t.id} type="button" role="radio" aria-checked={tipo === t.id} onClick={() => { setTipo(t.id); mando.current?.ola(); }} className={`group mi-tecla mi-tecla--noche flex flex-col items-center gap-1.5 rounded-2xl p-2 text-center text-[13px] font-bold sm:p-3 sm:text-base ${tipo === t.id ? "outline outline-2 outline-[#00f2ff]" : "opacity-75"}`} style={{ ["--canto" as string]: tipo === t.id ? "#00f2ff" : "#c4a882" }}>
          <Escena dibujo={t.dibujo} clave={`tipo-${t.id}`} className="aspect-[16/10] w-full rounded-xl" /><span className="leading-tight">{t.nombre}</span></button>)}</div>
        <input key={tiembla} ref={entrada} autoFocus={tiembla > 0} value={campos.producto} onChange={(e) => escribir({ producto: e.target.value })} maxLength={160} autoComplete="off" enterKeyHint="next" aria-label="Qué es" aria-invalid={!!sim.error} placeholder={TIPOS.find((t) => t.id === tipo)!.ejemplo} className={`${campo} mt-4 h-14 px-4 text-center text-lg sm:mt-6 sm:h-[4.5rem] sm:text-2xl ${tiembla ? "as-tiembla" : ""}`} />
        {continuar("Seguir")}
        <button type="button" onClick={() => { setCampos(EJEMPLO[tipo]); sim.setError(""); ir("cuenta"); }} className="as-ejemplos mi-press mt-3 min-h-11 px-3 text-sm text-zinc-400 underline underline-offset-4 hover:text-white">Probar con un ejemplo</button>
      </form>}

      {pantalla === "cuenta" && <form onSubmit={seguir}>
        <Titular>Cuéntame un poco más</Titular>
        <textarea ref={entrada} value={campos.detalle} onFocus={() => mando.current?.acto("globo")} onChange={(e) => escribir({ detalle: e.target.value })} maxLength={600} rows={3} aria-label="Cómo es y a quién se lo vendes" placeholder="Cómo es, a quién se lo vendes y cómo lo entregas" className={`${campo} mt-4 resize-none px-4 py-3 text-lg leading-snug sm:mt-6 sm:text-xl`} />
        <label className="relative mx-auto mt-3 block"><span className="sr-only">Precio en pesos</span><span aria-hidden="true" className="font-pixel absolute left-4 top-1/2 -translate-y-1/2 text-2xl text-[#c4a882]">$</span>
          <input value={campos.precio} onFocus={() => mando.current?.acto("peso")} onChange={(e) => escribir({ precio: e.target.value.replace(/[^\d.,]/g, "") })} inputMode="decimal" enterKeyHint="go" autoComplete="off" maxLength={12} placeholder="Precio, si ya lo sabes" className={`${campo} h-14 pl-12 pr-4 text-lg sm:text-xl`} /></label>
        {continuar("Que me contesten")}
      </form>}
      {esPregunta(pantalla) && sim.error && <p role="alert" className="mt-3 text-sm text-[#ffb4a8]">{sim.error}</p>}

      {pantalla === "corriendo" && <>
        <Cuentas cuenta={sim.cuenta} />
        <div className="mx-auto mt-3 w-full max-w-md shrink-0" role="status">
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full origin-left bg-[#00f2ff] transition-transform duration-300" style={{ transform: `scaleX(${Math.max(0.04, total / 100)})` }} /></div>
          <p className="mt-1.5 text-center text-xs text-zinc-400">{sim.paso}</p>
        </div>
        <Platica vivo oferta={oferta} mensajes={llegan} className="mx-auto mt-3 min-h-0 w-full max-w-xl flex-1" />
      </>}

      {pantalla === "resultado" && r && corrida && <>
        <div className="shrink-0 space-y-3 text-center"><Titular>{titularDe(r)}</Titular>
          <Cambio c={corrida} anterior={sim.anterior} />
          {sim.error && <p role="alert" className="text-sm text-[#ffb4a8]">{sim.error}</p>}
          <Cuentas cuenta={[r.conteos.compra ?? 0, r.conteos.tal_vez ?? 0, r.conteos.no ?? 0]} />
          <p className="sr-only">Lo comprarían {r.conteos.compra ?? 0}, tal vez {r.conteos.tal_vez ?? 0}, no {r.conteos.no ?? 0}.</p></div>
        <Platica oferta={oferta} mensajes={dichos(corrida)} className="mx-auto mt-3 min-h-0 w-full max-w-xl flex-1" />
        <p className="mt-2 shrink-0 text-center text-[11px] leading-snug text-zinc-500">{r.personas} {r.publicoTexto.charAt(0).toLowerCase() + r.publicoTexto.slice(1)}. Simuladas con IA: orienta, no garantiza ventas.</p>
      </>}

      {pantalla === "detalle" && r && corrida && <div className="pb-2">
        <Titular>{abierto ? "El detalle" : "¿Quieres saber por qué?"}</Titular>
        {abierto && correoListo && <p role="status" className="as-entra mt-3 rounded-xl border border-[#00f2ff]/40 bg-[#00f2ff]/[.06] px-4 py-2.5 text-sm">{enviado ? "Tu estudio completo va en camino a tu correo. Si no lo ves, busca en no deseados." : "Guardé tus datos, pero el correo no salió. Aquí tienes lo principal."}</p>}
        <div aria-hidden={!abierto} inert={!abierto} className={`mt-4 space-y-4 text-sm text-zinc-200 transition-[filter,opacity] duration-700 ${abierto ? "" : "pointer-events-none max-h-32 select-none overflow-hidden opacity-70 blur-[7px] [mask-image:linear-gradient(#000_55%,transparent)] sm:max-h-44"}`}>
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-8"><Frenos r={r} max={4} />
            {r.resumen && <ol className="space-y-2">{r.resumen.cambiar.slice(0, 3).map((t, i) => <li key={t} className="flex gap-3 leading-snug"><span className="font-pixel text-xl leading-none text-[#00f2ff]">{i + 1}</span>{t}</li>)}</ol>}</div>
          {abierto && precioDe(corrida.campos) !== null && <div className="rounded-2xl border border-white/12 p-3"><p className="mb-2 text-zinc-300">La misma gente con otro precio:</p><OtroPrecio precio={precioDe(corrida.campos)!} onPrecio={otroPrecio} /></div>}
        </div>
        {!abierto && fin?.codigo && <div className="relative -mt-16 pr-1.5 sm:-mt-20"><Estudio key={fin.codigo} codigo={fin.codigo} onEnviando={setMandando} onListo={(c, salio) => { setEnviado(salio); setAbierto(true); onContacto(c); mando.current?.fiesta(); }} /></div>}
      </div>}

      {pantalla === "demo" && fin?.perfil && <>
        {!fin.resultado && <p className="mb-3 rounded-xl border border-white/12 p-3 text-sm text-zinc-300">Las simulaciones gratis de hoy ya se acabaron, pero tu asistente ya sabe de tu negocio.</p>}
        <Titular>Así lo llevas por WhatsApp</Titular>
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

    <div ref={caja} className={`as-gente relative flex-1 ${pantalla === "demo" ? "hidden" : conChat ? "min-h-28" : "min-h-0"}`}><Multitud inicial={gente} mando={mando} mudo={conChat} className="h-full" /></div>
    <div aria-hidden="true" className="h-px w-full shrink-0 bg-gradient-to-r from-transparent via-[#c4a882]/60 to-transparent" />

    {!esPregunta(pantalla) && pantalla !== "corriendo" && <div className="mx-auto flex w-full max-w-3xl shrink-0 items-center gap-3 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
      {pideEstudio
        ? <button type="button" disabled={mandando} onClick={() => { trackAsistentePaso("estudio_saltado"); avanzar(); }} className="mi-press min-h-11 shrink-0 text-sm text-zinc-400 underline underline-offset-4 hover:text-white">Seguir sin él</button>
        : <button type="button" onClick={nueva} className="mi-press min-h-11 shrink-0 text-sm text-zinc-400 underline underline-offset-4 hover:text-white">Otra idea</button>}
      {pideEstudio && <button key="estudio" type="submit" form={FORM_ESTUDIO} disabled={mandando} className="mi-tecla mi-cta ml-auto flex min-h-12 flex-1 items-center justify-center rounded-xl px-4 font-bold sm:max-w-80">{mandando ? "Mandando…" : "Mandarme el estudio"}</button>}
      {siguiente && !pideEstudio && <button key="siguiente" type="button" onClick={avanzar} className={`mi-tecla mi-cta ml-auto flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl px-5 font-bold sm:max-w-80`}>{siguiente === "plan" ? "Ver mi plan" : SIGUE[pantalla as Lamina]} <span aria-hidden="true" className="mi-flecha">→</span></button>}
      {pantalla === "plan" && <Link href="/asistente/simulador" className="ml-auto grid min-h-11 place-items-center text-sm text-zinc-400 underline underline-offset-4 hover:text-white">Cómo salieron estos datos</Link>}
    </div>}
  </div>;
}
