import Link from "next/link";
import { estadoModulo } from "@/lib/asistente/menu-tablero";
import { FRENOS, TEMAS, agruparPedidos, armarTablero, parte, type Cuenta, type Opinion } from "@/lib/asistente/opinion";
import { fichasDe } from "@/lib/asistente/opinion-simulador";
import { ajusteLlamadas, listarOpiniones } from "@/lib/asistente/opinion-store";
import { cuentaDe } from "@/lib/asistente/whatsapp-propio-store";
import { SIMULACIONES_MES } from "@/lib/simulador/planes";
import { listarLanzamientos, listarSimulacionesClientes, simulacionesMes } from "@/lib/simulador/store";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import { NoDisponible, Seccion, Tabla, Td, Th, Vacio, dia, fecha } from "../_tablero/ui";
import SoloUnaParte from "@/app/asistente/_ui/SoloUnaParte";
import QuePaso from "../simulador/QuePaso";
import Atender from "./Atender";
import ConTusClientes from "./ConTusClientes";
import Fuentes from "./Fuentes";
import Lanzar from "./Lanzar";
import Semanas from "./Semanas";
import VerLanzamiento from "./VerLanzamiento";
import { NOMBRE_LECTURA } from "@/lib/asistente/lanzamiento";

export const dynamic = "force-dynamic";

const PERIODOS = [30, 90] as const;
const FLECHA = { sube: "↑ subió", baja: "↓ bajó" } as const;

/** Barra partida en contentos, neutrales y molestos. El color nunca va solo: a un lado están los números. */
function Partes({ c, alto = "h-2" }: { c: Cuenta; alto?: string }) {
  return <div aria-hidden="true" className={`flex ${alto} w-full gap-[2px] overflow-hidden rounded`}>
    {([["bien", "#1f9d9a"], ["neutral", "#6b6b76"], ["mal", "#d9623b"]] as const).map(([k, color]) => c[k] > 0 && <span key={k} style={{ flexGrow: c[k], background: color }} className="min-w-[2px]" />)}
  </div>;
}

function Lista({ titulo, filas, color, vacio }: { titulo: string; filas: Array<[string, number]>; color: string; vacio: string }) {
  const max = Math.max(1, ...filas.map(([, n]) => n));
  return <section className="rounded-2xl border border-white/[.08] bg-white/[.02] p-4 sm:p-5">
    <h2 className="font-[family-name:var(--font-display)] font-bold">{titulo}</h2>
    {filas.length ? <ul className="mt-3 space-y-2.5 text-sm">{filas.map(([nombre, n]) => <li key={nombre}>
      <div className="flex justify-between gap-3"><span className="text-zinc-200">{nombre}</span><span className="tabular-nums text-zinc-400">{n}</span></div>
      <div className="mt-1 h-1.5 rounded bg-white/[.06]"><div className="h-full rounded" style={{ width: `${(n / max) * 100}%`, background: color }} /></div>
    </li>)}</ul> : <p className="mt-3 text-sm text-zinc-400">{vacio}</p>}
  </section>;
}

const haceDias = (n: number) => Date.now() - n * 86_400_000;
const deDonde = (f: Opinion) => (f.fuente === "llamada" ? "llamada" : f.fuente === "chat" ? "chat que subiste" : "WhatsApp");

export default async function PaginaOpinion({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ e?: string; dias?: string; v?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio } = t;
  const estado = estadoModulo(espacio.plan, espacio.modulos, "opinion");
  if (estado !== "activo") return <Shell {...t} activo="opinion" titulo="Opinión de clientes"><NoDisponible estado={estado} token={token} nombre="Opinión de clientes" />{estado === "no_incluido" && <div className="mt-4"><SoloUnaParte lugar="opinion" /></div>}</Shell>;
  // Trae lo que escribió la gente: no es para todo el equipo.
  if (t.identidad.rol === "equipo") return <Shell {...t} activo="opinion" titulo="Opinión de clientes"><Vacio>Esta sección es del dueño y los encargados.</Vacio></Shell>;
  const q = await searchParams, dias = q.dias === "90" ? 90 : 30, lanzar = q.v === "lanzar";
  const [filas, cuenta, llamadas, hechas, usadas, estudios] = await Promise.all([
    listarOpiniones(espacio.id, 400).catch(() => null), cuentaDe(espacio.id).catch(() => null), ajusteLlamadas(espacio.id).catch(() => ({ activas: false, transcribe: false })),
    listarSimulacionesClientes(espacio.id).catch(() => []), simulacionesMes(espacio.id).catch(() => 0), lanzar ? listarLanzamientos(espacio.id).catch(() => []) : [],
  ]);
  if (!filas) return <Shell {...t} activo="opinion" titulo="Opinión de clientes"><Vacio>No se pudo leer. Recarga la página.</Vacio></Shell>;
  const x = armarTablero(filas, dias), puede = !t.soporte, conectado = !!cuenta;
  const subidas = filas.some((f) => f.cliente.startsWith("subido:"));
  const fuentes = <Fuentes token={token} conectado={conectado} llamadas={llamadas.activas} transcribe={llamadas.transcribe} subidas={subidas} bloqueado={!puede} />;

  const restantes = Math.max(0, SIMULACIONES_MES[espacio.plan] - usadas), piden = agruparPedidos(filas.filter((f) => f.es_cliente && Date.parse(f.ocurrio_at) > haceDias(120)));
  const ruta = `/asistente/${token}/opinion`;

  return <Shell {...t} activo="opinion" titulo="Opinión de clientes" subtitulo="Qué sienten tus clientes, qué te piden y qué tan buena idea es lanzar algo nuevo, leído de tus propios mensajes y del mercado.">
    <nav aria-label="Secciones" className="flex gap-2 border-b border-white/10 text-sm">{([["Cómo están", ruta, !lanzar], ["Lanzar algo nuevo", `${ruta}?v=lanzar`, lanzar]] as const).map(([n, h, a]) => <Link key={h} href={h} aria-current={a ? "page" : undefined} className={`mi-press -mb-px grid min-h-12 place-items-center border-b-2 px-3 font-semibold ${a ? "border-[#00f2ff] text-[#f6f3ec]" : "border-transparent text-zinc-400 hover:text-white"}`}>{n}</Link>)}</nav>
    {lanzar ? <>
      <Lanzar token={token} piden={piden} leidos={new Set(filas.filter((f) => f.es_cliente).map((f) => f.cliente)).size} restantes={restantes} bloqueado={!puede} />
      {estudios.length > 0 && <Seccion titulo="Tus estudios" nota="Cuando lo lances, anota qué pasó de verdad.">
        <ul className="space-y-2">{estudios.map((e) => <li key={e.id} className="rounded-2xl border border-white/[.08] bg-white/[.02]"><details className="group">
          <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1 p-4 text-sm"><b className="min-w-0 flex-1 basis-48 text-[#f6f3ec]">{e.entrada.producto}</b><span className="text-zinc-300">{NOMBRE_LECTURA[e.resultado.lectura]?.titulo}</span><span className="text-xs text-zinc-500">{fecha(e.created_at)}</span><span aria-hidden="true" className="text-zinc-400 transition-transform group-open:rotate-90">›</span></summary>
          <div className="border-t border-white/10 p-4"><VerLanzamiento r={e.resultado} l={e.entrada} /></div></details>
          <div className="flex flex-wrap items-center gap-3 border-t border-white/5 px-4 py-2 text-xs text-zinc-400">¿Qué pasó de verdad? <QuePaso token={token} id={e.id} dos={false} real={e.real} bloqueado={!puede} /></div></li>)}</ul>
      </Seccion>}
      {filas.length > 0 && <Seccion titulo="Prueba el mensaje con el que lo anunciarías">
        <ConTusClientes token={token} clientes={fichasDe(filas).length} restantes={restantes} negocio={espacio.nombre} bloqueado={!puede} />
      </Seccion>}
      {hechas.length > 0 && <Seccion titulo="Mensajes que ya probaste" nota="Cuando lo mandes de verdad, anota qué pasó: así sabes qué tanto le atina con tu gente.">
        <Tabla cabeza={<><Th>Mensaje</Th><Th>Lo pedirían</Th><Th>Fecha</Th><Th>¿Qué pasó de verdad?</Th></>}>
          {hechas.map((s) => <tr key={s.id} className="border-t border-white/5 align-top">
            <Td><b className="text-[#f6f3ec]">{s.resultado.producto}</b><p className="mt-1 line-clamp-2 max-w-md text-xs text-zinc-400">{s.entrada.mensaje}</p></Td>
            <Td className="whitespace-nowrap">{s.resultado.conteos.compra} de {s.resultado.clientes}</Td><Td className="whitespace-nowrap">{fecha(s.created_at)}</Td>
            <Td><QuePaso token={token} id={s.id} dos={false} real={s.real} bloqueado={!puede} /></Td>
          </tr>)}
        </Tabla>
      </Seccion>}
      {!filas.length && <Seccion titulo="Conecta tus mensajes">{fuentes}</Seccion>}
    </> : !filas.length ? <>
      <Seccion titulo="Empieza con tus mensajes"><p className="mb-4 max-w-2xl text-sm leading-relaxed text-zinc-300">La IA lee cada plática una vez y anota cómo quedó el cliente, de qué habló y qué lo frenó. Tú ves el resumen y a quién hay que escribirle.</p>{fuentes}</Seccion>
    </> : <>
      <nav aria-label="Periodo" className="flex gap-2 text-sm">{PERIODOS.map((d) => <Link key={d} href={`/asistente/${token}/opinion?dias=${d}`} aria-current={d === dias ? "page" : undefined} scroll={false} className={`mi-press grid min-h-11 place-items-center rounded-full border px-4 ${d === dias ? "border-[#00f2ff] bg-[#00f2ff]/10 text-[#f6f3ec]" : "border-white/15 text-zinc-300"}`}>{d} días</Link>)}</nav>

      <section aria-label="Resumen" className="rounded-2xl border border-white/[.08] bg-gradient-to-b from-white/[.05] to-transparent p-5">
        <div className="grid grid-cols-3 gap-3">
          {([["bien", "Contentos", x.bien], ["neutral", "Neutrales", null], ["mal", "Molestos", x.mal]] as const).map(([k, nombre, c]) => <div key={k}>
            <p className="font-pixel text-3xl tabular-nums sm:text-5xl">{x.ahora[k]}</p>
            <p className="mt-1 text-xs text-zinc-300 sm:text-sm">{nombre} <span className="block whitespace-nowrap text-zinc-400 sm:inline"><span className="hidden sm:inline">· </span>{parte(x.ahora[k], x.ahora.total)}</span></p>
            {c && <p className="mt-0.5 text-xs text-[#c4a882]">{FLECHA[c]}<span className="hidden sm:inline"> contra los {dias} días de antes</span></p>}
          </div>)}
        </div>
        <div className="mt-4"><Partes c={x.ahora} alto="h-3" /></div>
        <p className="mt-3 text-xs text-zinc-400">{x.ahora.total} {x.ahora.total === 1 ? "plática" : "pláticas"} con {x.clientes} {x.clientes === 1 ? "cliente" : "clientes"}. {(x.bien || x.mal) && `Las flechas comparan con los ${dias} días de antes. `}La IA puede equivocarse con el sarcasmo: antes de reclamarle a alguien, lee la plática.</p>
      </section>

      {x.piden.length > 0 && <Link href={`${ruta}?v=lanzar`} className="mi-press flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-[#00f2ff]/40 bg-[#00f2ff]/[.06] p-4 text-sm"><span className="min-w-0 flex-1 basis-60"><b className="text-[#f6f3ec]">Te piden y no tienes: {x.piden[0].nombre}</b><span className="block text-xs text-zinc-400">{x.piden[0].clientes} {x.piden[0].clientes === 1 ? "cliente" : "clientes"}{x.piden.length > 1 ? ` y ${x.piden.length === 2 ? "otra cosa" : `otras ${x.piden.length - 1} cosas`}` : ""}</span></span><span className="font-semibold text-[#00f2ff]">Estudiar si conviene →</span></Link>}

      {x.atencion.length > 0 && <Seccion titulo="Escríbeles ya" nota="Quedaron molestos, con un problema sin resolver o con una pregunta sin contestar (últimos 30 días).">
        <ul className="space-y-2">{x.atencion.map((f) => <li key={f.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[#d9623b]/40 bg-[#d9623b]/[.06] p-3 text-sm">
          <div className="min-w-0 flex-1 basis-60"><p className="text-[#f6f3ec]">{f.resumen || "Quedó algo pendiente."}</p><p className="mt-0.5 text-xs text-zinc-400">{dia(f.ocurrio_at)} · {deDonde(f)}{f.producto ? ` · ${f.producto}` : ""}</p></div>
          <Atender token={token} id={f.id} contacto={f.cliente.startsWith("subido:") ? null : f.cliente} bloqueado={!puede} />
        </li>)}</ul>
      </Seccion>}

      <Seccion titulo="Semana por semana"><Semanas semanas={x.semanas} /></Seccion>

      <div className="grid gap-4 md:grid-cols-3">
        <Lista titulo="Qué molesta" filas={x.molesta.map((m) => [TEMAS[m.tema], m.n])} color="#d9623b" vacio="Nadie se quejó en estos días." />
        <Lista titulo="Qué gusta" filas={x.gusta.map((m) => [TEMAS[m.tema], m.n])} color="#1f9d9a" vacio="Todavía no hay elogios claros." />
        <Lista titulo="Por qué no compran" filas={x.frenos.map((m) => [FRENOS[m.freno], m.n])} color="#c4a882" vacio="No aparecieron dudas ni peros." />
      </div>

      {x.frases.length > 0 && <Seccion titulo="En sus palabras" nota="Citas textuales, sin nombres ni teléfonos.">
        <ul className="grid gap-2 sm:grid-cols-2">{x.frases.map((f) => <li key={f.id} className="rounded-xl border-l-4 bg-white/[.03] px-4 py-3 text-sm leading-relaxed" style={{ borderColor: f.sentimiento === "positivo" ? "#1f9d9a" : "#d9623b" }}>«{f.frase}»<span className="mt-1 block text-xs text-zinc-500">{f.sentimiento === "positivo" ? "Contento" : "Molesto"} · {dia(f.ocurrio_at)}</span></li>)}</ul>
      </Seccion>}

      {x.productos.length > 0 && <Seccion titulo="Por producto">
        <Tabla cabeza={<><Th>Producto</Th><Th derecha>Pláticas</Th><Th derecha>Contentos</Th><Th derecha>Molestos</Th><Th><span className="sr-only">Partes</span></Th></>}>
          {x.productos.map((p) => <tr key={p.producto} className="border-t border-white/5"><Td>{p.producto}</Td><Td derecha mono>{p.total}</Td><Td derecha mono>{p.bien}</Td><Td derecha mono>{p.mal}</Td><Td className="min-w-32"><Partes c={p} /></Td></tr>)}
        </Tabla>
      </Seccion>}

      <Seccion titulo="De dónde salen">{fuentes}</Seccion>
    </>}
  </Shell>;
}
