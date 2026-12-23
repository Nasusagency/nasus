"use client";

import Link from "next/link";
import { strFromU8, unzipSync } from "fflate";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { DIAS_CHAT, MAX_MENSAJES_CHAT, autorNegocio, leerChat, nombreDeArchivo, sinDatos, type ChatLeido } from "@/lib/asistente/opinion";

const MAX_TXT = 20_000_000, MAX_CHATS = 100;
const boton = "mi-press min-h-11 rounded-lg px-4 text-sm font-semibold disabled:opacity-50";
const claro = `${boton} bg-[#c4a882] text-black`, borde = `${boton} border border-white/20 text-[#f6f3ec] hover:border-[#c4a882]`;
type Chat = { archivo: string } & ChatLeido;

/** De un .txt o de un .zip (uno de «Exportar chat» o varios juntos) saca solo los textos: las fotos y audios ni se abren. */
async function textosDe(f: File): Promise<Array<{ archivo: string; texto: string }>> {
  if (/\.txt$/i.test(f.name)) { const texto = f.size <= MAX_TXT ? await f.text().catch(() => "") : ""; return texto ? [{ archivo: f.name, texto }] : []; }
  if (!/\.zip$/i.test(f.name) || f.size > 300_000_000) return [];
  try {
    let n = 0, total = 0;
    const z = unzipSync(new Uint8Array(await f.arrayBuffer()), { filter: (x) => /\.txt$/i.test(x.name) && !x.name.startsWith("__MACOSX") && x.originalSize <= MAX_TXT && n++ < MAX_CHATS && (total += x.originalSize) <= 5 * MAX_TXT });
    const l = Object.entries(z);
    // El .zip de WhatsApp trae «_chat.txt»: el nombre del contacto viene en el del .zip.
    return l.map(([nombre, t]) => ({ archivo: l.length === 1 ? f.name : nombre.split("/").pop()!, texto: strFromU8(t) }));
  } catch { return []; }
}
const huellaDe = async (t: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");

/** De dónde salen las opiniones: el WhatsApp del negocio, chats exportados y llamadas transcritas. */
export default function Fuentes({ token, conectado, llamadas, transcribe, subidas, bloqueado }: { token: string; conectado: boolean; llamadas: boolean; transcribe: boolean; subidas: boolean; bloqueado: boolean }) {
  const [ocupado, setOcupado] = useState("");
  const [aviso, setAviso] = useState<{ mal: boolean; texto: string } | null>(null);
  const [chats, setChats] = useState<Chat[] | null>(null);
  const [fuera, setFuera] = useState("");
  const [texto, setTexto] = useState("");
  const [fecha, setFecha] = useState("");
  const [borrar, setBorrar] = useState(false);
  const router = useRouter();
  const pedir = async (cuerpo: object) => {
    const r = await fetch(`/api/asistente/${token}/opinion`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }).catch(() => null);
    const j = await r?.json().catch(() => ({})) as { mensaje?: string; hechas?: number; restantes?: number; platicas?: number; borradas?: number } | undefined;
    return { ok: !!r?.ok, ...j };
  };
  const listo = (mal: boolean, t: string) => { setOcupado(""); setAviso({ mal, texto: t }); if (!mal) router.refresh(); };

  async function analizar() {
    setAviso(null); let hechas = 0;
    for (;;) {
      setOcupado(hechas ? `Llevo ${hechas} pláticas…` : "Leyendo tus pláticas…");
      const r = await pedir({ accion: "analizar" });
      if (!r.ok) return listo(!hechas, `${hechas ? `Leí ${hechas}. ` : ""}${r.mensaje ?? "Se cortó la conexión."}`);
      hechas += r.hechas ?? 0;
      if (!r.hechas || !r.restantes) return listo(false, hechas ? `Leí ${hechas} ${hechas === 1 ? "plática" : "pláticas"}.` : "Ya estaba todo leído.");
    }
  }

  async function escoger(files: FileList | null) {
    if (!files?.length) return;
    setAviso(null); setOcupado("Abriendo tus chats…");
    const buenos: Chat[] = []; let grupos = 0, malos = 0;
    for (const f of [...files].slice(0, MAX_CHATS)) {
      const textos = await textosDe(f);
      if (!textos.length) malos++;
      for (const { archivo, texto } of textos) {
        if (buenos.length >= MAX_CHATS) break;
        const c = leerChat(texto);
        if (!c.mensajes.length) malos++; else if (c.autores.length > 2) grupos++; else buenos.push({ archivo, ...c });
      }
    }
    setOcupado("");
    const nota = [grupos ? `${grupos} ${grupos === 1 ? "es un grupo" : "son grupos"} y no ${grupos === 1 ? "se usa" : "se usan"}` : "", malos ? `${malos} no ${malos === 1 ? "parece" : "parecen"} un chat exportado` : ""].filter(Boolean).join("; ");
    if (!buenos.length) return setAviso({ mal: true, texto: nota ? `No pude usarlos: ${nota}.` : "No pude leer esos archivos." });
    const dejados = nota ? ` Dejé fuera: ${nota}.` : "";
    setFuera(dejados);
    const yo = autorNegocio(buenos);
    if (yo) await subir(buenos, yo, dejados); else setChats(buenos);
  }

  async function subir(lista: Chat[], yo: string, dejados: string) {
    setChats(null); let hechas = 0;
    const desde = Date.now() - DIAS_CHAT * 86_400_000;
    for (const [i, c] of lista.entries()) {
      setOcupado(`Leyendo chat ${i + 1} de ${lista.length}…`);
      const nombres = [...c.autores, nombreDeArchivo(c.archivo) ?? ""].filter((n) => n && n !== yo);
      // Los nombres y teléfonos se quitan aquí, antes de salir de tu computadora o celular.
      const mensajes = c.mensajes.filter((m) => Date.parse(m.t) >= desde).slice(-MAX_MENSAJES_CHAT).map((m) => ({ de: m.autor === yo ? "negocio" : "cliente", t: m.t, texto: sinDatos(m.texto, nombres) })).filter((m) => m.texto);
      if (!mensajes.length) continue;
      const r = await pedir({ accion: "chat", huella: await huellaDe(`${c.mensajes[0].t}|${c.mensajes[0].texto}`), mensajes });
      if (!r.ok) return listo(!hechas, `${hechas ? `Leí ${hechas} pláticas. ` : ""}${r.mensaje ?? "Se cortó la conexión."}`);
      hechas += r.hechas ?? 0;
    }
    listo(!hechas, hechas ? `Listo: ${hechas} ${hechas === 1 ? "plática leída" : "pláticas leídas"} de ${lista.length} ${lista.length === 1 ? "chat" : "chats"}.${dejados}` : `No encontré pláticas de los últimos 12 meses con algo que leer.${dejados}`);
  }

  const tarjeta = (titulo: string, hijos: ReactNode) => <div className="flex flex-col gap-3 rounded-2xl border border-white/[.08] bg-white/[.02] p-4 text-sm leading-relaxed text-zinc-300"><h3 className="font-[family-name:var(--font-display)] font-bold text-[#f6f3ec]">{titulo}</h3>{hijos}</div>;
  const todos = chats ? [...new Set(chats.flatMap((c) => c.autores))].slice(0, 12) : [];
  return <div className="space-y-4">
    <div className="grid gap-4 lg:grid-cols-3">
      {tarjeta("Tu WhatsApp", conectado ? <>
        <p>Conectado. Cada noche leo lo nuevo.</p>
        {!bloqueado && <button type="button" disabled={!!ocupado} onClick={analizar} className={`${claro} self-start`}>Analizar ahora</button>}
        {llamadas && <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={transcribe} disabled={!!ocupado || bloqueado} className="mt-0.5 h-4 w-4 accent-[#00f2ff]" onChange={async (e) => { const activa = e.target.checked; setOcupado("Guardando…"); const r = await pedir({ accion: "transcribir", activa }); listo(!r.ok, r.ok ? (activa ? "Listo. Meta le avisa al cliente en voz alta al empezar cada llamada." : "Listo, ya no se transcriben.") : r.mensaje ?? "No se guardó."); }} /><span>Transcribir y analizar mis llamadas de WhatsApp. Meta le avisa al cliente en voz alta. El audio no se guarda.</span></label>}
      </> : <><p>Conecta el número de tu negocio y las pláticas se leen solas cada noche.</p><Link href={`/asistente/${token}/conexiones`} className={`${borde} grid place-items-center self-start`}>Conectar mi número</Link></>)}
      {tarjeta("Chats que ya tienes", <>
        <p>En WhatsApp abre un chat → Más → Exportar chat → Sin archivos. Puedes subir hasta 100 de una vez (.txt o .zip).</p>
        {!bloqueado && <label className={`${claro} grid cursor-pointer place-items-center self-start has-[:focus-visible]:ring-2 ${ocupado ? "pointer-events-none opacity-50" : ""}`}>Subir chats<input type="file" multiple accept=".txt,.zip" disabled={!!ocupado} className="sr-only" onChange={(e) => { const f = e.target.files; void escoger(f).finally(() => { e.target.value = ""; }); }} /></label>}
        <p className="text-xs text-zinc-500">Los nombres y teléfonos se quitan en tu equipo. El chat no se guarda: solo la lectura.</p>
      </>)}
      {tarjeta("Llamadas transcritas", bloqueado ? <p>Las sube el dueño o un encargado.</p> : <form className="flex flex-col gap-2" onSubmit={async (e) => { e.preventDefault(); setAviso(null); setOcupado("Leyendo la llamada…"); const r = await pedir({ accion: "llamada", texto, fecha }); if (r.ok) setTexto(""); listo(!r.ok, r.ok ? "Listo, ya cuenta en tu opinión de clientes." : r.mensaje ?? "Se cortó la conexión."); }}>
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} maxLength={150_000} required aria-label="Transcripción de la llamada" placeholder="Pega aquí la transcripción" className="resize-none rounded-lg border border-white/15 bg-white/[.04] px-3 py-2 text-base text-[#f6f3ec] placeholder:text-zinc-500 focus:border-[#00f2ff] focus:outline-none" />
        <div className="flex flex-wrap gap-2"><input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} aria-label="Fecha de la llamada" className="min-h-11 rounded-lg border border-white/15 bg-white/[.04] px-3 text-base text-[#f6f3ec] [color-scheme:dark]" /><button disabled={!!ocupado || texto.trim().length < 80} className={claro}>Analizar</button></div>
      </form>)}
    </div>
    {chats && <div className="nt-entra rounded-2xl border border-[#00f2ff]/40 bg-[#00f2ff]/[.05] p-4 text-sm"><p className="font-semibold">¿Cuál de estos eres tú (el negocio)?</p><div className="mt-3 flex flex-wrap gap-2">{todos.map((a) => <button key={a} type="button" onClick={() => void subir(chats, a, fuera)} className={borde}>{a}</button>)}<button type="button" onClick={() => setChats(null)} className="min-h-11 px-3 text-zinc-400 underline underline-offset-4">Cancelar</button></div></div>}
    <div role="status" className="min-h-5 text-sm">{ocupado ? <span className="text-zinc-300"><span aria-hidden="true" className="mi-anillo mr-2" />{ocupado}</span> : aviso && <span className={aviso.mal ? "text-[#ffb4a8]" : "text-[#7fe0d6]"}>{aviso.texto}</span>}</div>
    {subidas && !bloqueado && <p className="text-xs text-zinc-400">{borrar ? <>Se borra todo lo que salió de chats y llamadas que subiste. <button type="button" disabled={!!ocupado} onClick={async () => { setOcupado("Borrando…"); const r = await pedir({ accion: "borrar_subidas" }); setBorrar(false); listo(!r.ok, r.ok ? `Borré ${r.borradas} lecturas.` : r.mensaje ?? "No se pudo."); }} className="min-h-11 font-semibold text-[#ffb4a8] underline underline-offset-4">Sí, borrar</button> <button type="button" onClick={() => setBorrar(false)} className="min-h-11 px-2 underline underline-offset-4">No</button></> : <button type="button" onClick={() => setBorrar(true)} className="min-h-11 underline underline-offset-4">Borrar lo que subí</button>}</p>}
  </div>;
}
