import type { Metadata } from "next";
import { agruparConversaciones, esContacto, ventanaAbierta } from "@/lib/asistente/whatsapp-propio";
import { cuentaDe, listarMensajes, pausaDe, whatsappPropioListo } from "@/lib/asistente/whatsapp-propio-store";
import { AjustesIa, PausaIa } from "./Ia";
import { estadoModulo } from "@/lib/asistente/menu-tablero";
import ConectarWhatsapp from "../ConectarWhatsapp";
import Shell from "../_tablero/Shell";
import { abrirTablero } from "../_tablero/abrir";
import { NoDisponible } from "../_tablero/ui";
import { puede } from "@/lib/asistente/roles";
import Responder from "./Responder";
import Desconectar from "./Desconectar";
import { ActivarLlamadas, BotonLlamar } from "../_tablero/Llamadas";
import { llamadasActivas } from "@/lib/asistente/llamadas-negocio";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "WhatsApp del negocio", robots: { index: false, follow: false }, referrer: "no-referrer" };

const hora = (iso: string) => new Date(iso).toLocaleString("es-MX", { timeZone: "America/Mexico_City", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const TIPO: Record<string, string> = { imagen: "📷 Foto", audio: "🎤 Audio", documento: "📄 Documento", otro: "Mensaje", llamada: "📞 Llamada" };

/** Tu WhatsApp (Pro): conectar el número del negocio y su bandeja. Responder exige tablero con contraseña. */
export default async function Bandeja({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ c?: string; e?: string }> }) {
  const t = await abrirTablero(params, searchParams);
  if ("candado" in t) return t.candado;
  const { token, espacio } = t;
  const estado = estadoModulo(espacio.plan, espacio.modulos, "whatsapp_propio");
  if (estado !== "activo") return <Shell {...t} activo="whatsapp" titulo="Tu WhatsApp"><NoDisponible estado={estado} token={token} nombre="Tu WhatsApp" /></Shell>;

  const cuenta = await cuentaDe(espacio.id).catch(() => null);
  if (!cuenta || cuenta.estado === "desconectada") {
    return <Shell {...t} activo="whatsapp" titulo="Tu WhatsApp" subtitulo="Tus clientes te escriben a tu número y tú respondes desde aquí, con todo tu equipo.">
      {!whatsappPropioListo() ? <div className="rounded-xl border border-white/10 p-6 text-sm text-zinc-300">Muy pronto podrás conectar aquí el número de WhatsApp de tu negocio. Te avisamos.</div>
        : !puede(t.identidad.rol, "whatsapp_conectar") || t.soporte ? <div className="rounded-xl border border-white/10 p-6 text-sm text-zinc-300">El dueño o un encargado conecta el número del negocio desde aquí.</div>
        : <div className="space-y-3 rounded-xl border border-white/10 p-6 text-sm text-zinc-300">
          <p className="text-xs text-zinc-500">Importante: el número deja de funcionar en la app de WhatsApp del teléfono (se usa desde aquí). Usa un número dedicado al negocio. Meta te pedirá agregar una tarjeta para sus tarifas de mensajes.</p>
          <ConectarWhatsapp token={token} appId={process.env.NEXT_PUBLIC_META_APP_ID ?? ""} configId={process.env.NEXT_PUBLIC_META_ES_CONFIG_ID ?? ""} />
        </div>}
    </Shell>;
  }

  const { c } = await searchParams;
  const llamadas = cuenta.estado === "activa" && await llamadasActivas(espacio.id).catch(() => false);
  const gestiona = puede(t.identidad.rol, "whatsapp_conectar") && !t.soporte;
  const conversaciones = agruparConversaciones(await listarMensajes(espacio.id));
  const contacto = esContacto(c) ? c : null;
  const hilo = contacto ? (await listarMensajes(espacio.id, contacto)).reverse() : [];
  const actual = conversaciones.find((x) => x.contacto === contacto);
  const pausa = contacto && cuenta.ia_activa ? await pausaDe(espacio.id, contacto).catch(() => null) : null;
  const pausada = !!pausa?.activa;

  return <Shell {...t} activo="whatsapp" titulo="Tu WhatsApp"
    subtitulo={<>{cuenta.nombre_verificado ?? ""} {cuenta.numero_visible ?? ""}{cuenta.estado === "error" ? " · hay que reconectar" : ""}</>}
    acciones={gestiona ? <div className="flex flex-wrap items-center gap-3">{cuenta.estado === "activa" && <ActivarLlamadas token={token} activas={llamadas} />}<Desconectar token={token} /></div> : undefined}>
    {cuenta.estado === "activa" && (gestiona
      ? <div className="mb-4"><AjustesIa token={token} activa={cuenta.ia_activa} instrucciones={cuenta.ia_instrucciones} precios={cuenta.ia_precios} /></div>
      : cuenta.ia_activa && <p className="mb-4 text-xs text-zinc-400">🤖 El asistente contesta a los clientes; cuando respondes tú, calla 12 horas con ese cliente.</p>)}
    <div className="grid gap-4 md:grid-cols-[260px_1fr]">
      <ul className="max-h-[70vh] overflow-y-auto rounded-lg border border-white/10">
        {conversaciones.length === 0 && <li className="p-4 text-sm text-zinc-400">Todavía no te escriben a este número.</li>}
        {conversaciones.map((v) => <li key={v.contacto}>
          <a href={`?c=${v.contacto}`} className={`block border-b border-white/5 px-3 py-2 text-sm hover:bg-white/5 ${v.contacto === contacto ? "bg-white/10" : ""}`}>
            <span className="flex justify-between gap-2"><b className="truncate font-medium">{v.nombre ?? `+${v.contacto}`}</b>{v.sinResponder > 0 && <span className="rounded-full bg-[#25D366] px-1.5 text-[11px] font-semibold text-[#050508]">{v.sinResponder}</span>}</span>
            <span className="block truncate text-xs text-zinc-500">{v.ultimo.texto ?? TIPO[v.ultimo.tipo] ?? ""}</span>
          </a>
        </li>)}
      </ul>
      <section className="flex min-h-[50vh] flex-col rounded-lg border border-white/10 p-3">
        {!contacto ? <p className="m-auto text-sm text-zinc-500">Elige una conversación.</p> : <>
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <p className="text-sm text-zinc-400">{actual?.nombre ?? ""} <span className="font-mono">+{contacto}</span></p>
            {cuenta.ia_activa && !t.soporte && <PausaIa token={token} contacto={contacto} pausada={pausada} motivo={pausa?.motivo ?? null} />}
            {llamadas && !t.soporte && <BotonLlamar token={token} contacto={contacto} nombre={actual?.nombre ?? `+${contacto}`} />}
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto">{hilo.map((m, i) => <div key={i} className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm ${m.direccion === "saliente" ? "ml-auto bg-[#25D366]/15" : "bg-white/5"}`}>
            {m.texto ?? TIPO[m.tipo] ?? ""}<span className="mt-1 block text-[10px] text-zinc-500">{m.enviado_por === "ia" ? "🤖 Asistente · " : ""}{hora(m.created_at)}</span>
          </div>)}</div>
          {!t.soporte && <div className="mt-3"><Responder token={token} contacto={contacto} abierta={cuenta.estado === "activa" && ventanaAbierta(hilo)} /></div>}
        </>}
      </section>
    </div>
    <p className="text-xs text-zinc-500">Las fotos, audios y documentos todavía no se muestran aquí, solo el aviso de que llegaron. Meta cobra a tu cuenta los mensajes según sus tarifas.</p>
  </Shell>;
}
