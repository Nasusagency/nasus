"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Servicio = "whatsapp" | "correo" | "pagina_web" | "llamadas";
type Estado = "conectada" | "solicitada" | "rechazada" | "sin_conectar";

type Props = {
  token: string; servicio: Servicio; estado: Estado; motivo?: string | null; puedePedir: boolean;
  /** WhatsApp: ruta para que el dueño lo conecte él mismo (registro integrado de Meta), si su plan lo trae. */
  conectarYo?: string | null;
  /** Página web: la línea para pegar en su sitio y el enlace del formulario, si tiene el módulo de leads. */
  snippet?: string | null; formulario?: string | null;
};

const INFO: Record<Servicio, { icono: string; nombre: string; descripcion: string }> = {
  whatsapp: { icono: "💬", nombre: "WhatsApp de tu negocio", descripcion: "Que tus clientes te escriban a un número conectado y lo respondas desde tu tablero." },
  correo: { icono: "✉️", nombre: "Correo de tu negocio", descripcion: "Para responder a tus clientes y mandar campañas con tu nombre." },
  pagina_web: { icono: "🌐", nombre: "Tu página web", descripcion: "Que cada contacto de tu página caiga en tu tablero, o que te hagamos una." },
  llamadas: { icono: "📞", nombre: "Llamadas", descripcion: "Haz y recibe llamadas de WhatsApp desde tu tablero, con resumen automático." },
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
  const [copiado, setCopiado] = useState(false);
  const info = INFO[p.servicio];

  async function pedir(opcionElegida: string, conDato?: string) {
    setOcupado(true); setError(null);
    const r = await fetch(`/api/asistente/${p.token}/conexiones`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ accion: "solicitar", servicio: p.servicio, opcion: opcionElegida, dato: conDato ?? null }),
    }).catch(() => null);
    setOcupado(false);
    if (!r?.ok) { setError(r?.status === 400 ? (p.servicio === "correo" ? "Revisa el correo (ej. ventas@tunegocio.com)." : "Revisa la dirección (ej. tunegocio.com).") : "No se pudo enviar. Intenta de nuevo."); return; }
    setPaso(null); router.refresh();
  }
  async function cancelar() {
    setOcupado(true);
    await fetch(`/api/asistente/${p.token}/conexiones`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "cancelar", servicio: p.servicio }) }).catch(() => null);
    setOcupado(false); router.refresh();
  }
  async function copiar() {
    if (!p.snippet) return;
    try { await navigator.clipboard.writeText(p.snippet); setCopiado(true); setTimeout(() => setCopiado(false), 2000); } catch { /* el texto queda visible para copiarlo a mano */ }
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
    {p.estado === "conectada" && p.servicio === "pagina_web" && p.snippet && <p className="mt-2 text-xs text-zinc-400">Tu página ya manda sus contactos a tu tablero.</p>}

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

    {puede && !paso && p.servicio === "correo" && <div className="mt-3 space-y-2">
      <p className="text-xs text-zinc-300">¿Tu negocio ya tiene correo propio (como ventas@tunegocio.com)?</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={ocupado} className={boton} onClick={() => pedir("crear")}>No, créame uno</button>
        <button type="button" className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-zinc-200" onClick={() => setPaso("tengo")}>Sí, ya tengo</button>
      </div>
      <p className="text-[11px] text-zinc-500">Nosotros configuramos el envío por detrás. Tú no tocas nada técnico.</p>
    </div>}
    {puede && p.servicio === "correo" && paso === "tengo" && <div className="mt-3 space-y-2">
      <input value={dato} onChange={(e) => setDato(e.target.value)} type="email" maxLength={254} placeholder="ventas@tunegocio.com" className="w-full rounded border border-white/10 bg-transparent px-2 py-2 text-sm text-[#f6f3ec]" />
      <div className="flex gap-3"><button type="button" disabled={ocupado || !dato.trim()} className={boton} onClick={() => pedir("tengo", dato)}>Listo</button><button type="button" className="text-xs text-zinc-500" onClick={() => setPaso(null)}>Volver</button></div>
    </div>}

    {puede && !paso && p.servicio === "pagina_web" && <div className="mt-3 space-y-2">
      <p className="text-xs text-zinc-300">¿Ya tienes página web?</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={ocupado} className={boton} onClick={() => pedir("crear")}>No, házmela</button>
        <button type="button" className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-zinc-200" onClick={() => setPaso("tengo")}>Sí, ya tengo</button>
      </div>
      <p className="text-[11px] text-zinc-500">Hacerla es un trabajo aparte: te mandamos la propuesta por WhatsApp, sin compromiso.</p>
    </div>}
    {(p.servicio === "pagina_web" && (paso === "tengo" || (p.estado === "conectada" && p.snippet))) && <div className="mt-3 space-y-3">
      {p.snippet && <div className="space-y-2 rounded-lg bg-white/[.03] p-3 text-xs text-zinc-300">
        <p><b>Conéctala tú en un minuto:</b> copia esta línea y pégala en tu página (en Wix, Shopify o WordPress va en «código personalizado» o «insertar código»). Aparece un botón «Contáctanos» y cada mensaje cae en tu tablero.</p>
        <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded bg-black/40 p-2 font-mono text-[11px] text-[#e7d4b5]">{p.snippet}</pre>
        <div className="flex flex-wrap items-center gap-3"><button type="button" onClick={copiar} className={boton}>{copiado ? "¡Copiado!" : "Copiar"}</button>{p.formulario && <a href={p.formulario} target="_blank" rel="noopener" className="underline">Ver el formulario</a>}</div>
      </div>}
      {puede && paso === "tengo" && <div className="space-y-2">
        <p className="text-xs text-zinc-300">{p.snippet ? "¿Prefieres que lo hagamos nosotros? Pásanos tu página:" : "Pásanos tu página y la conectamos nosotros:"}</p>
        <input value={dato} onChange={(e) => setDato(e.target.value)} maxLength={200} placeholder="tunegocio.com" className="w-full rounded border border-white/10 bg-transparent px-2 py-2 text-sm text-[#f6f3ec]" />
        <div className="flex gap-3"><button type="button" disabled={ocupado || !dato.trim()} className={boton} onClick={() => pedir("tengo", dato)}>Conéctala por mí</button><button type="button" className="text-xs text-zinc-500" onClick={() => setPaso(null)}>Volver</button></div>
      </div>}
    </div>}

    {puede && p.servicio === "llamadas" && <div className="mt-3 flex flex-wrap items-center gap-3">
      <button type="button" disabled={ocupado} className={boton} onClick={() => pedir("activar")}>Quiero activarlo</button>
      <span className="text-[11px] text-zinc-500">Lo activamos contigo; necesita tu WhatsApp conectado.</span>
    </div>}

    {error && <p className="mt-2 text-xs text-red-400" role="alert">{error}</p>}
  </li>;
}
