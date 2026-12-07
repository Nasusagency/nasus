import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cookies } from "next/headers";
import * as store from "@/lib/asistente/store";
import { accesoTablero, cookieTablero } from "@/lib/asistente/clave";
import { moduloActivo } from "@/lib/asistente/modulos";
import { agruparConversaciones, esContacto, ventanaAbierta } from "@/lib/asistente/whatsapp-propio";
import { cuentaDe, listarMensajes } from "@/lib/asistente/whatsapp-propio-store";
import Responder from "./Responder";
import Desconectar from "./Desconectar";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "WhatsApp del negocio", robots: { index: false, follow: false }, referrer: "no-referrer" };

const hora = (iso: string) => new Date(iso).toLocaleString("es-MX", { timeZone: "America/Mexico_City", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const TIPO: Record<string, string> = { imagen: "📷 Foto", audio: "🎤 Audio", documento: "📄 Documento", otro: "Mensaje" };

/** Bandeja del número propio del negocio. Mismo acceso que el tablero y exige contraseña. */
export default async function Bandeja({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ c?: string }> }) {
  const { token } = await params;
  const { c } = await searchParams;
  const espacio = await store.getEspacioPorToken(token);
  if (!espacio || !moduloActivo(espacio.plan, espacio.modulos, "whatsapp_propio")) notFound();
  if (!espacio.tablero_clave_hash || !accesoTablero(token, espacio.tablero_clave_hash, (await cookies()).get(cookieTablero(token))?.value)) redirect(`/asistente/${token}`);
  const cuenta = await cuentaDe(espacio.id);
  if (!cuenta) redirect(`/asistente/${token}`);
  const conversaciones = agruparConversaciones(await listarMensajes(espacio.id));
  const contacto = esContacto(c) ? c : null;
  const hilo = contacto ? (await listarMensajes(espacio.id, contacto)).reverse() : [];
  const actual = conversaciones.find((x) => x.contacto === contacto);

  return <main className="min-h-screen bg-[#050508] px-4 py-8 text-[#f6f3ec]">
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[.2em] text-[#c4a882]"><a href={`/asistente/${token}`} className="hover:underline">← {espacio.nombre}</a></p>
          <h1 className="mt-2 text-2xl font-semibold">WhatsApp del negocio</h1>
          <p className="text-sm text-zinc-400">{cuenta.nombre_verificado ?? ""} {cuenta.numero_visible ?? ""}{cuenta.estado !== "activa" ? ` · ${cuenta.estado === "error" ? "hay que reconectar" : "desconectado"}` : ""}</p>
        </div>
        {cuenta.estado !== "desconectada" && <Desconectar token={token} />}
      </header>
      <div className="grid gap-4 sm:grid-cols-[260px_1fr]">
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
            <p className="mb-3 text-sm text-zinc-400">{actual?.nombre ?? ""} <span className="font-mono">+{contacto}</span></p>
            <div className="flex-1 space-y-2 overflow-y-auto">{hilo.map((m, i) => <div key={i} className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm ${m.direccion === "saliente" ? "ml-auto bg-[#25D366]/15" : "bg-white/5"}`}>
              {m.texto ?? TIPO[m.tipo] ?? ""}<span className="mt-1 block text-[10px] text-zinc-500">{hora(m.created_at)}</span>
            </div>)}</div>
            <div className="mt-3"><Responder token={token} contacto={contacto} abierta={cuenta.estado === "activa" && ventanaAbierta(hilo)} /></div>
          </>}
        </section>
      </div>
      <p className="text-xs text-zinc-500">Las fotos, audios y documentos todavía no se muestran aquí, solo el aviso de que llegaron. Meta cobra a tu cuenta los mensajes según sus tarifas.</p>
    </div>
  </main>;
}
