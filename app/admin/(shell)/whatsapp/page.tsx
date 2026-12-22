import Link from "next/link";
import Form from "next/form";
import { filtrarInbox, getWhatsAppInbox } from "@/lib/admin/whatsapp-data";
import { maskPhone } from "@/lib/acquisition/attribution";
import { attributionLabel } from "@/lib/whatsapp/conversation-policy";
import { chipClassName } from "../_ui/Chip";
import { Badge } from "../_ui/Badge";
import { EmptyState } from "../_ui/EmptyState";
import { fechaHoraMx } from "@/lib/format/fecha";
import Palomitas from "./Palomitas";
import EnVivo from "./_vivo/EnVivo";

const views = [
  ["", "Todas"], ["new", "Nuevas"], ["high_intent", "High intent"],
  ["requires_human", "Requiere humano"], ["ai", "IA"], ["human", "Humano"],
  ["paused", "Pausadas"], ["resolved", "Cerradas"],
];

export default async function WhatsAppInboxPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const view = typeof query.view === "string" ? query.view : "";
  const source = typeof query.source === "string" ? query.source : "";
  const campaign = typeof query.campaign === "string" ? query.campaign : "";
  const all = await getWhatsAppInbox();
  const conversations = filtrarInbox(all, { view, source: source || undefined, campaign: campaign || undefined });
  const sources = [...new Set(all.map(item => item.source).filter(Boolean))] as string[];
  const campaigns = [...new Set(all.map(item => item.campaign).filter(Boolean))] as string[];
  return <div className="p-4 lg:p-8 max-w-7xl mx-auto font-mono">
    <EnVivo cada={10000} />
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] tracking-widest text-[#c4a882]">INBOX</p><h1 className="text-2xl font-bold mt-1">Conversaciones de WhatsApp</h1></div><Link href="/admin/whatsapp/plantillas" className={`${chipClassName(false, "brand")} shrink-0`}>Plantillas</Link></div>
    <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">{views.map(([value, label]) => <Link key={value} href={{ pathname: "/admin/whatsapp", query: { ...(value ? { view: value } : {}), ...(source ? { source } : {}), ...(campaign ? { campaign } : {}) } }} aria-current={view === value ? "true" : undefined} className={`${chipClassName(view === value, "brand")} shrink-0 whitespace-nowrap`}>{label}</Link>)}</div>
    <Form action="/admin/whatsapp" className="grid grid-cols-2 gap-2 mb-5 text-xs sm:flex sm:flex-wrap"><input type="hidden" name="view" value={view}/><select name="source" defaultValue={source} className="h-10 min-w-0 bg-zinc-900 border border-zinc-800 rounded-lg px-3"><option value="">Fuente: todas</option>{sources.map(value => <option key={value}>{value}</option>)}</select><select name="campaign" defaultValue={campaign} className="h-10 min-w-0 bg-zinc-900 border border-zinc-800 rounded-lg px-3"><option value="">Campaña: todas</option>{campaigns.map(value => <option key={value}>{value}</option>)}</select><button className="col-span-2 sm:col-span-1 ad-btn ad-btn-primary ad-btn-md">Filtrar</button></Form>
    {conversations.length ? <div className="border border-zinc-800 rounded-xl overflow-hidden">{conversations.map(item => <Link key={item.conversationId} href={`/admin/whatsapp/${item.conversationId}`} className="grid grid-cols-[1fr_auto] lg:grid-cols-[1.2fr_2fr_1fr_1fr_auto] gap-3 items-center px-4 py-4 border-t first:border-t-0 border-zinc-900 hover:bg-zinc-900/60">
      <div className="min-w-0"><div className="flex items-center gap-2"><strong className="text-sm text-zinc-200 truncate">{item.nombre || maskPhone(item.numero)}</strong>{item.unread > 0 && <span className="rounded-full bg-[#76582f] text-white text-[9px] px-1.5 py-0.5">{item.unread}</span>}</div><span className="text-[10px] text-zinc-600">{maskPhone(item.numero)} · {item.conversationCount} {item.conversationCount === 1 ? "conversación" : "conversaciones"}</span><p className="lg:hidden mt-1 truncate text-xs text-zinc-500"><Palomitas vista={item.entrega} corto />{item.lastMessage || "[media]"}</p>{(item.stage || item.requiereHumano) && <p className="lg:hidden mt-1 text-[10px]"><span className="text-cyan-700">{item.stage || ""}</span>{item.requiereHumano && <span className="ml-2 text-amber-700">requiere humano</span>}</p>}</div>
      <p className="hidden lg:block text-xs text-zinc-500 truncate"><Palomitas vista={item.entrega} corto />{item.lastMessage || "[media]"}</p>
      <div className="hidden lg:block text-[10px]"><span className="text-cyan-400">{item.stage || "sin lead"}</span>{item.requiereHumano && <span className="block text-yellow-400">requiere humano</span>}</div>
      <div className="hidden lg:block text-[10px] text-zinc-500"><span className="block">{attributionLabel(item.source)}</span><span className="text-zinc-700">{item.campaign || "Sin campaña"}</span></div>
      <div className="text-right"><Badge tone={item.mode === "ai" ? "success" : item.mode === "human" ? "warning" : "neutral"}>{item.mode}</Badge><time className="block text-[9px] text-zinc-700 mt-1">{fechaHoraMx(item.lastActivity, true)}</time></div>
    </Link>)}</div> : <EmptyState title="No hay conversaciones para estos filtros" description={view || source || campaign ? "Ajusta o quita los filtros para ver más conversaciones." : "Las conversaciones aparecen aquí en cuanto alguien escribe al número de WhatsApp."} action={(view || source || campaign) ? <Link href="/admin/whatsapp" className={chipClassName(false, "brand")}>Quitar filtros</Link> : undefined} />}
  </div>;
}
