"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CorreoDominio } from "@/lib/asistente/correo-dominio";

type Servicio = "whatsapp" | "correo" | "pagina_web" | "llamadas";
type Estado = "conectada" | "solicitada" | "rechazada" | "sin_conectar";

type Props = {
  token: string; servicio: Servicio; estado: Estado; motivo?: string | null; puedePedir: boolean;
  /** WhatsApp: ruta para que el dueño lo conecte él mismo (registro integrado de Meta), si su plan lo trae. */
  conectarYo?: string | null;
  /** Página web: la línea para pegar en su sitio y el enlace del formulario, si tiene el módulo de leads. */
  snippet?: string | null; formulario?: string | null;
  /** Dominio donde ya se vio funcionando el botón (se detecta solo). */
  detectado?: string | null;
  /** Descarga del plugin de WordPress con su clave. */
  pluginWp?: string | null;
  /** Correo al que el cliente invita a Nasus como colaborador en su página (si no hay, se lo decimos por WhatsApp). */
  correoInvitar?: string | null;
  /** Correo con su dominio: estado y registros DNS (módulo «correos»). */
  dominio?: CorreoDominio | null; puedeDominio?: boolean;
  /** Llamadas con su WhatsApp Business API: ya activas, listas para activar (número conectado), falta conectar el número o su plan no lo trae. */
  llamadas?: "activas" | "lista" | "sin_whatsapp" | "plan" | null; bandeja?: string;
};

type Plataforma = "wordpress" | "wix" | "shopify" | "otra";
const PLATAFORMAS: { id: Plataforma; nombre: string }[] = [
  { id: "wordpress", nombre: "WordPress" }, { id: "wix", nombre: "Wix" }, { id: "shopify", nombre: "Shopify" }, { id: "otra", nombre: "Otra / no sé" },
];
const PEGAR: Record<Plataforma, string[]> = {
  wordpress: ["En tu WordPress entra a Plugins → Añadir nuevo → Subir plugin.", "Sube el archivo que descargaste y toca «Activar». Listo."],
  wix: ["En tu panel de Wix entra a Configuración → Código personalizado → «+ Agregar código».", "Pega la línea, elige «Todas las páginas» y «Body - final». Guarda."],
  shopify: ["En Shopify entra a Tienda online → Temas → ⋯ → Editar código → theme.liquid.", "Pega la línea justo antes de </body> y guarda."],
  otra: ["Pega la línea en tu página, justo antes de </body> (o en «código personalizado» / «insertar código» de tu constructor)."],
};
const INVITAR: Record<Plataforma, string> = {
  wordpress: "Usuarios → Añadir nuevo, con rol «Administrador»",
  wix: "Configuración → Roles y permisos → Invitar colaboradores, con rol «Administrador»",
  shopify: "Configuración → Usuarios → Agregar personal, con permiso de «Temas»",
  otra: "la sección de usuarios o colaboradores de tu página",
};

const INFO: Record<Servicio, { icono: string; nombre: string; descripcion: string }> = {
  whatsapp: { icono: "💬", nombre: "WhatsApp de tu negocio", descripcion: "Que tus clientes te escriban a un número conectado y lo respondas desde tu tablero." },
  correo: { icono: "✉️", nombre: "Correo de tu negocio", descripcion: "Para responder a tus clientes y mandar campañas con tu nombre." },
  pagina_web: { icono: "🌐", nombre: "Tu página web", descripcion: "Que cada contacto de tu página caiga en tu tablero, o que te hagamos una." },
  llamadas: { icono: "📞", nombre: "Llamadas", descripcion: "Haz y recibe llamadas de WhatsApp con el número de tu negocio, desde tu tablero." },
};

const ETIQUETA: Record<Estado, [string, string]> = {
  conectada: ["Listo", "bg-emerald-500/15 text-emerald-300"],
  solicitada: ["Lo estamos haciendo", "bg-sky-500/15 text-sky-300"],
  rechazada: ["Falta algo", "bg-amber-500/15 text-amber-300"],
  sin_conectar: ["Sin vincular", "bg-white/10 text-zinc-400"],
};

const boton = "rounded-lg bg-[#c4a882] px-3 py-2 text-xs font-semibold text-[#050508] disabled:opacity-40";
const opcion = "w-full rounded-lg border border-white/10 px-3 py-2.5 text-left text-sm text-zinc-200 transition-colors hover:border-[#c4a882]/60";

export default function Asistido(p: Props) {
  const router = useRouter();
  const [paso, setPaso] = useState<string | null>(null);
  const [dato, setDato] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState<string | null>(null);
  const [plataforma, setPlataforma] = useState<Plataforma | null>(null);
  const info = INFO[p.servicio];

  const pedir = (opcionElegida: string, conDato?: string) => pedirConNota(opcionElegida, conDato);
  async function pedirConNota(opcionElegida: string, conDato?: string, nota?: string) {
    setOcupado(true); setError(null);
    const r = await fetch(`/api/asistente/${p.token}/conexiones`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ accion: "solicitar", servicio: p.servicio, opcion: opcionElegida, dato: conDato ?? null, nota: nota ?? null }),
    }).catch(() => null);
    setOcupado(false);
    if (!r?.ok) { setError(r?.status === 400 ? (p.servicio === "correo" ? "Revisa el correo (ej. ventas@tunegocio.com)." : "Revisa la dirección (ej. tunegocio.com).") : "No se pudo enviar. Intenta de nuevo."); return; }
    setPaso(null); router.refresh();
  }
  async function activarLlamadas() {
    setOcupado(true); setError(null);
    const r = await fetch(`/api/asistente/${p.token}/llamadas`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "activar" }) }).catch(() => null);
    const j = await r?.json().catch(() => null) as { message?: string } | null;
    setOcupado(false);
    if (!r?.ok) { setError(j?.message || "No se pudo activar."); return; }
    router.refresh();
  }
  async function cancelar() {
    setOcupado(true);
    await fetch(`/api/asistente/${p.token}/conexiones`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "cancelar", servicio: p.servicio }) }).catch(() => null);
    setOcupado(false); router.refresh();
  }
  async function copiar(texto: string | null | undefined, id = "snippet") {
    if (!texto) return;
    try { await navigator.clipboard.writeText(texto); setCopiado(id); setTimeout(() => setCopiado(null), 2000); } catch { /* el texto queda visible para copiarlo a mano */ }
  }
  async function dominio(accion: "iniciar" | "verificar" | "quitar", correo?: string) {
    setOcupado(true); setError(null);
    const r = await fetch(`/api/asistente/${p.token}/correo-dominio`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion, correo }) }).catch(() => null);
    const j = await r?.json().catch(() => null) as { mensaje?: string; dominio?: CorreoDominio | null } | null;
    setOcupado(false);
    if (!r?.ok) { setError(j?.mensaje || "No se pudo. Intenta de nuevo."); return; }
    if (accion === "verificar" && j?.dominio && j.dominio.estado !== "verificado") setError("Todavía no se ven los registros. A veces tarda hasta unas horas; revisamos solos cada rato.");
    setPaso(null); router.refresh();
  }

  const [txt, clase] = ETIQUETA[p.estado];
  const puede = p.puedePedir && (p.estado === "sin_conectar" || p.estado === "rechazada");

  return <li className="rounded-xl border border-white/10 p-4 text-sm">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="font-semibold"><span aria-hidden>{info.icono}</span> {info.nombre}</p>
        <p className="text-xs text-zinc-400">{info.descripcion}</p>
      </div>
      <span className={`rounded-full px-2 py-0.5 text-[11px] ${clase}`}>{txt}</span>
    </div>

    {p.estado === "solicitada" && <p className="mt-2 text-xs text-zinc-400">Recibimos tu pedido. Te escribimos por WhatsApp si necesitamos algo; tú no tienes que hacer nada más. {p.puedePedir && <button type="button" disabled={ocupado} onClick={cancelar} className="ml-1 underline">Cancelar</button>}</p>}
    {p.estado === "rechazada" && <p className="mt-2 text-xs text-amber-200">{p.motivo || "No pudimos terminarlo."} Puedes intentarlo de nuevo.</p>}
    {p.servicio === "pagina_web" && p.detectado && <p className="mt-2 text-xs text-emerald-300">✓ Conectada en <b>{p.detectado}</b>: el botón «Contáctanos» ya está funcionando y cada mensaje cae en tu tablero.</p>}

    {puede && !paso && p.servicio === "whatsapp" && <div className="mt-3 space-y-2">
      <p className="text-xs text-zinc-300">¿Qué WhatsApp usas hoy en tu negocio?</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <button type="button" className={opcion} onClick={() => setPaso("personal")}>📱 WhatsApp normal</button>
        <button type="button" className={opcion} onClick={() => setPaso("business")}>🏪 WhatsApp Business (la app con «B»)</button>
        <button type="button" className={opcion} onClick={() => setPaso("api")}>🔌 WhatsApp Business API</button>
        <button type="button" className={opcion} onClick={() => setPaso("nose")}>🤔 No sé</button>
      </div>
    </div>}
    {puede && p.servicio === "whatsapp" && (paso === "personal" || paso === "business") && <div className="mt-3 space-y-3 rounded-lg bg-white/[.03] p-3 text-xs leading-relaxed text-zinc-300">
      <p>{paso === "personal" ? "El WhatsApp normal" : "La app de WhatsApp Business"} no se puede conectar a ningún sistema: Meta no lo permite. Tu asistente igual te sirve: mándale tus ventas, fotos de notas, audios o tu Excel y todo queda en tu tablero.</p>
      <p>Si quieres que tus clientes escriban a un número conectado (con bandeja en tu tablero), te damos de alta uno con la API. {paso === "business" ? "Puede ser tu mismo número, pero deja de funcionar en la app del celular; por eso casi siempre conviene uno nuevo." : "Lo más fácil es un número nuevo, solo para el negocio."}</p>
      <div className="flex flex-wrap gap-2"><button type="button" disabled={ocupado} className={boton} onClick={() => pedir("nuevo")}>Quiero un número conectado</button><button type="button" className="text-zinc-500 underline" onClick={() => setPaso(null)}>Volver</button></div>
    </div>}
    {puede && p.servicio === "whatsapp" && paso === "api" && <div className="mt-3 space-y-3 rounded-lg bg-white/[.03] p-3 text-xs leading-relaxed text-zinc-300">
      <p>Perfecto, ese sí se conecta. Lo hacemos por ti: te escribimos para pedirte acceso y lo dejamos listo.</p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={ocupado} className={boton} onClick={() => pedir("api")}>Conéctalo por mí</button>
        {p.conectarYo && <Link href={p.conectarYo} className="rounded-lg border border-white/15 px-3 py-2 font-semibold text-zinc-200">Conectarlo yo</Link>}
        <button type="button" className="text-zinc-500 underline" onClick={() => setPaso(null)}>Volver</button>
      </div>
    </div>}
    {puede && p.servicio === "whatsapp" && paso === "nose" && <div className="mt-3 space-y-2 rounded-lg bg-white/[.03] p-3 text-xs leading-relaxed text-zinc-300">
      <p>Si lo abres en la app del celular, es el normal o el Business (el ícono de Business trae una «B»). La API no tiene app: se usa desde un sistema o un proveedor que te lo dio de alta.</p>
      <button type="button" className="text-zinc-500 underline" onClick={() => setPaso(null)}>Volver</button>
    </div>}

    {p.servicio === "correo" && p.dominio && <div className="mt-3 space-y-2 rounded-lg bg-white/[.03] p-3 text-xs leading-relaxed text-zinc-300">
      {p.dominio.estado === "verificado"
        ? <p className="text-emerald-300">✓ Tus correos ya salen de <b>{p.dominio.correo}</b>, con el nombre de tu negocio.</p>
        : <>
          <p><b>Falta un paso:</b> agrega estos registros donde compraste tu dominio (GoDaddy, Hostinger, Google, Cloudflare…), en la sección «DNS». No borres los que ya tienes: tu correo actual sigue igual.</p>
          <ul className="space-y-2">{p.dominio.registros.map((r, i) => <li key={i} className="rounded bg-black/30 p-2">
            <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-[11px] text-[#e7d4b5]">{r.tipo}{r.prioridad !== null ? ` · prioridad ${r.prioridad}` : ""}</span><span className={r.listo ? "text-emerald-300" : "text-zinc-500"}>{r.listo ? "✓ listo" : "pendiente"}</span></div>
            <p className="mt-1 text-zinc-400">Nombre: <button type="button" className="break-all font-mono text-[11px] text-zinc-200 underline decoration-dotted" onClick={() => copiar(r.nombre, `n${i}`)}>{r.nombre}</button>{copiado === `n${i}` && " ✓"}</p>
            <p className="text-zinc-400">Valor: <button type="button" className="break-all text-left font-mono text-[11px] text-zinc-200 underline decoration-dotted" onClick={() => copiar(r.valor, `v${i}`)}>{r.valor}</button>{copiado === `v${i}` && " ✓"}</p>
          </li>)}</ul>
          <p className="text-[11px] text-zinc-500">Toca un nombre o valor para copiarlo. ¿No sabes dónde se ponen? Usa «Hazlo por mí» y te ayudamos por WhatsApp.</p>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" disabled={ocupado} className={boton} onClick={() => dominio("verificar")}>Ya los puse: revisar</button>
            {p.estado === "sin_conectar" && <button type="button" disabled={ocupado} className="underline" onClick={() => pedir("tengo", p.dominio?.correo)}>Hazlo por mí</button>}
          </div>
        </>}
      {p.puedePedir && <button type="button" disabled={ocupado} className="text-[11px] text-zinc-500 underline" onClick={() => dominio("quitar")}>Usar otro correo</button>}
    </div>}

    {puede && !paso && p.servicio === "correo" && !p.dominio && <div className="mt-3 space-y-2">
      <p className="text-xs text-zinc-300">¿Qué correo usa tu negocio?</p>
      <div className="grid gap-2 sm:grid-cols-3">
        <button type="button" className={opcion} onClick={() => setPaso("propio")}>🏷️ Uno con mi dominio (ventas@minegocio.com)</button>
        <button type="button" className={opcion} onClick={() => setPaso("gratis")}>📮 Gmail, Hotmail u otro gratis</button>
        <button type="button" className={opcion} onClick={() => setPaso("ninguno")}>🚫 No tengo</button>
      </div>
    </div>}
    {puede && p.servicio === "correo" && paso === "propio" && <div className="mt-3 space-y-2">
      <p className="text-xs text-zinc-300">{p.puedeDominio ? "Escríbelo y te damos los datos para que tus correos salgan de ahí, con tu nombre." : "Escríbelo y lo dejamos listo por ti."}</p>
      <input value={dato} onChange={(e) => setDato(e.target.value)} type="email" maxLength={254} placeholder="ventas@tunegocio.com" className="w-full rounded border border-white/10 bg-transparent px-2 py-2 text-sm text-[#f6f3ec]" />
      <div className="flex gap-3"><button type="button" disabled={ocupado || !dato.trim()} className={boton} onClick={() => p.puedeDominio ? dominio("iniciar", dato) : pedir("tengo", dato)}>Continuar</button><button type="button" className="text-xs text-zinc-500" onClick={() => setPaso(null)}>Volver</button></div>
    </div>}
    {puede && p.servicio === "correo" && paso === "gratis" && <div className="mt-3 space-y-2 rounded-lg bg-white/[.03] p-3 text-xs leading-relaxed text-zinc-300">
      <p>Gmail y Hotmail no dejan que otro sistema mande correos a su nombre. Tus correos salen con tu nombre «vía Nasus» y <b>las respuestas te llegan a tu Gmail o Hotmail</b>: así ya funciona, no tienes que hacer nada.</p>
      <p>Si quieres verte más profesional (ventas@tunegocio.com), te conseguimos el dominio: es un trabajo aparte y te mandamos la propuesta por WhatsApp.</p>
      <div className="flex flex-wrap gap-2"><button type="button" disabled={ocupado} className={boton} onClick={() => pedir("crear")}>Quiero mi dominio</button><button type="button" className="text-zinc-500 underline" onClick={() => setPaso(null)}>Volver</button></div>
    </div>}
    {puede && p.servicio === "correo" && paso === "ninguno" && <div className="mt-3 space-y-2 rounded-lg bg-white/[.03] p-3 text-xs leading-relaxed text-zinc-300">
      <p>Te conseguimos dominio y correo (ventas@tunegocio.com) y lo dejamos conectado. Es un trabajo aparte: te mandamos la propuesta por WhatsApp, sin compromiso.</p>
      <div className="flex flex-wrap gap-2"><button type="button" disabled={ocupado} className={boton} onClick={() => pedir("crear")}>Quiero mi correo</button><button type="button" className="text-zinc-500 underline" onClick={() => setPaso(null)}>Volver</button></div>
    </div>}

    {puede && !paso && p.servicio === "pagina_web" && <div className="mt-3 space-y-2">
      <p className="text-xs text-zinc-300">¿Ya tienes página web?</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={ocupado} className={boton} onClick={() => pedir("crear")}>No, házmela</button>
        <button type="button" className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-zinc-200" onClick={() => setPaso("tengo")}>Sí, ya tengo</button>
      </div>
      <p className="text-[11px] text-zinc-500">Hacerla es un trabajo aparte: te mandamos la propuesta por WhatsApp, sin compromiso. Ya incluye aviso de privacidad y casilla de permiso, para que puedas mandar correos.</p>
    </div>}
    {p.servicio === "pagina_web" && paso === "tengo" && <div className="mt-3 space-y-2">
      <p className="text-xs text-zinc-300">¿Con qué está hecha?</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{PLATAFORMAS.map((x) => <button key={x.id} type="button" className={`${opcion} ${plataforma === x.id ? "border-[#c4a882]" : ""}`} onClick={() => setPlataforma(x.id)}>{x.nombre}</button>)}</div>
      <button type="button" className="text-xs text-zinc-500 underline" onClick={() => { setPaso(null); setPlataforma(null); }}>Volver</button>
    </div>}
    {p.servicio === "pagina_web" && paso === "tengo" && plataforma && <div className="mt-3 space-y-3">
      {p.snippet && <div className="space-y-2 rounded-lg bg-white/[.03] p-3 text-xs leading-relaxed text-zinc-300">
        <p><b>Opción 1 · Tú, en un minuto:</b></p>
        {plataforma === "wordpress" && p.pluginWp
          ? <a href={p.pluginWp} className={`${boton} inline-block`} download>Descargar plugin</a>
          : <><pre className="overflow-x-auto whitespace-pre-wrap break-all rounded bg-black/40 p-2 font-mono text-[11px] text-[#e7d4b5]">{p.snippet}</pre>
            <button type="button" onClick={() => copiar(p.snippet)} className={boton}>{copiado === "snippet" ? "¡Copiado!" : "Copiar línea"}</button></>}
        <ol className="list-decimal space-y-1 pl-4">{PEGAR[plataforma].map((x) => <li key={x}>{x}</li>)}</ol>
        <p className="text-[11px] text-zinc-500">Cuando alguien abra tu página, aquí aparece «Conectada» solo.{p.formulario && <> · <a href={p.formulario} target="_blank" rel="noopener" className="underline">Ver el formulario</a></>}</p>
      </div>}
      {puede && <div className="space-y-2 rounded-lg bg-white/[.03] p-3 text-xs leading-relaxed text-zinc-300">
        <p><b>{p.snippet ? "Opción 2 · Hazlo por mí:" : "Lo hacemos por ti:"}</b> invítanos en {INVITAR[plataforma]}{p.correoInvitar ? <> al correo <button type="button" className="font-mono underline decoration-dotted" onClick={() => copiar(p.correoInvitar, "inv")}>{p.correoInvitar}</button>{copiado === "inv" && " ✓"}</> : " (te decimos a qué correo por WhatsApp)"}, y pásanos la dirección de tu página:</p>
        <input value={dato} onChange={(e) => setDato(e.target.value)} maxLength={200} placeholder="tunegocio.com" className="w-full rounded border border-white/10 bg-transparent px-2 py-2 text-sm text-[#f6f3ec]" />
        <button type="button" disabled={ocupado || !dato.trim()} className={boton} onClick={() => pedirConNota("tengo", dato, `Plataforma: ${PLATAFORMAS.find((x) => x.id === plataforma)?.nombre}.`)}>Ya los invité: conéctala</button>
      </div>}
    </div>}

    {p.servicio === "llamadas" && p.llamadas === "activas" && <p className="mt-2 text-xs text-emerald-300">✓ Activadas en tu número. Llama desde tu <Link href={p.bandeja ?? "#"} className="underline">bandeja de WhatsApp</Link> y las que entren suenan en tu tablero.</p>}
    {p.servicio === "llamadas" && p.llamadas === "lista" && p.puedePedir && <div className="mt-3 flex flex-wrap items-center gap-3">
      <button type="button" disabled={ocupado} className={boton} onClick={activarLlamadas}>Activar llamadas</button>
      <span className="text-[11px] text-zinc-500">Tus clientes te llaman a tu número y contestas aquí; tú les llamas a quien ya te escribió. Meta cobra las salientes por minuto a tu cuenta.</span>
    </div>}
    {p.servicio === "llamadas" && p.llamadas === "sin_whatsapp" && puede && <div className="mt-3 space-y-2 text-xs text-zinc-300">
      <p>Las llamadas salen de tu WhatsApp Business API. Primero conecta tu número (arriba, en «WhatsApp de tu negocio») y aquí las activas con un clic.</p>
      <button type="button" disabled={ocupado} className={boton} onClick={() => pedir("activar")}>Hazlo por mí</button>
    </div>}
    {p.servicio === "llamadas" && (p.llamadas === "plan" || !p.llamadas) && puede && <div className="mt-3 flex flex-wrap items-center gap-3">
      <button type="button" disabled={ocupado} className={boton} onClick={() => pedir("activar")}>Quiero activarlo</button>
      <span className="text-[11px] text-zinc-500">Necesita tu WhatsApp Business API conectado (plan Pro). Te ayudamos por WhatsApp.</span>
    </div>}

    {error && <p className="mt-2 text-xs text-red-400" role="alert">{error}</p>}
  </li>;
}
