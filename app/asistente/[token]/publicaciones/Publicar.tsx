"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { aceptaTipo, largoX, paraX } from "@/lib/asistente/publicaciones";
import type { RedId } from "@/lib/asistente/redes";

type Cuenta = { id: string; red: RedId; nombre: string; icono: string };

const TIPOS = "image/jpeg,image/png,image/webp,video/mp4,video/quicktime";
const MAX = (mime: string) => mime.startsWith("video/") ? 50 : 8;
const boton = "rounded-lg bg-[#c4a882] px-3 py-2 text-xs font-semibold text-[#050508] disabled:opacity-40";
const campo = "mt-1 w-full rounded-lg border border-white/10 bg-transparent px-3 py-2 text-sm text-[#f6f3ec]";

const ERRORES: Record<string, string> = {
  tipo: "Solo fotos JPG, PNG o WebP y videos MP4 o MOV.", tamano: "El archivo es muy grande: fotos hasta 8 MB y videos hasta 50 MB.",
  tope_mes: "Ya usaste tus publicaciones de este mes.", borradores: "Tienes muchos borradores abiertos; programa o descarta alguno.",
  texto: "El texto pasa de 2,200 caracteres o de 30 hashtags.", cuando: "Elige una fecha a partir de ahora y dentro de 60 días.",
  destinos: "Elige al menos una cuenta conectada.", archivo: "No pudimos leer el archivo. Súbelo de nuevo.",
  texto_threads: "Threads acepta hasta 500 caracteres: acorta el texto o quita Threads.",
  solo_video: "YouTube y TikTok solo aceptan videos: quítalos o sube un video.",
  limite: "Ya pediste muchas sugerencias hoy. Escribe el texto o inténtalo mañana.", no_existe: "Ese borrador ya no existe. Sube el archivo de nuevo.",
};

/** «2026-12-12T19:00» en la hora del navegador, para el campo de fecha. */
const aLocal = (iso: string) => { const d = new Date(iso); const p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const bonito = (iso: string) => new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

export default function Publicar({ token, cuentas, sugerido }: { token: string; cuentas: Cuenta[]; sugerido: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [id, setId] = useState<string | null>(null);
  const [vista, setVista] = useState<{ url: string; video: boolean } | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [texto, setTexto] = useState("");
  const [idea, setIdea] = useState("");
  const [elegidas, setElegidas] = useState<string[]>(cuentas.map((c) => c.id));
  const [cuando, setCuando] = useState<"ahora" | "sugerido" | "otra">("sugerido");
  const [otra, setOtra] = useState(aLocal(sugerido));
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState<string | null>(null);
  const [tableros, setTableros] = useState<Record<string, Array<{ id: string; nombre: string }>>>({});
  const [tablero, setTablero] = useState<Record<string, string>>({});
  const tipo = vista?.video ? "video" : "imagen";
  const visibles = cuentas.filter((c) => aceptaTipo(c.red, tipo));
  const activas = visibles.filter((c) => elegidas.includes(c.id));
  const con = (r: RedId) => activas.some((c) => c.red === r);
  const conThreads = con("threads");
  const pines = id ? activas.filter((c) => c.red === "pinterest" && !tableros[c.id]).map((c) => c.id).join(",") : "";

  // Pinterest necesita saber en qué tablero va el pin.
  useEffect(() => {
    if (!pines) return;
    for (const cuenta of pines.split(",")) fetch(`/api/asistente/${token}/publicaciones`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "tableros", cuenta }) })
      .then((r) => r.ok ? r.json() : null).then((j: { tableros?: Array<{ id: string; nombre: string }> } | null) => {
        const l = j?.tableros ?? [];
        setTableros((x) => ({ ...x, [cuenta]: l }));
        if (l[0]) setTablero((x) => ({ [cuenta]: l[0].id, ...x }));
      }).catch(() => undefined);
  }, [pines, token]);

  useEffect(() => () => { if (vista) URL.revokeObjectURL(vista.url); }, [vista]);

  async function api(body: Record<string, unknown>): Promise<Record<string, unknown> | null> {
    const r = await fetch(`/api/asistente/${token}/publicaciones`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const j = await r?.json().catch(() => null) as Record<string, unknown> | null;
    if (!r?.ok) { setError(ERRORES[String(j?.error)] ?? "No se pudo. Intenta de nuevo."); return null; }
    return j ?? {};
  }

  async function elegir(f: File | undefined) {
    setError(null); setListo(null);
    if (!f) return;
    if (!TIPOS.split(",").includes(f.type)) { setError(ERRORES.tipo); return; }
    if (f.size > MAX(f.type) * 1024 * 1024) { setError(ERRORES.tamano); return; }
    setSubiendo(true);
    const j = await api({ accion: "subir", mime: f.type, tamano: f.size });
    if (!j || typeof j.subirUrl !== "string" || typeof j.id !== "string") { setSubiendo(false); return; }
    const r = await fetch(j.subirUrl, { method: "PUT", headers: { "content-type": f.type, "x-upsert": "true" }, body: f }).catch(() => null);
    setSubiendo(false);
    if (!r?.ok) { setError("No se pudo subir el archivo. Revisa tu conexión e intenta de nuevo."); return; }
    setId(j.id);
    setVista({ url: URL.createObjectURL(f), video: f.type.startsWith("video/") });
  }

  async function sugerir() {
    if (!id) return;
    setOcupado("sugerir"); setError(null);
    const j = await api({ accion: "sugerir", id, idea });
    setOcupado(null);
    if (j && typeof j.texto === "string") setTexto(j.texto);
  }

  function reiniciar() {
    setId(null); setVista(null); setTexto(""); setIdea(""); setCuando("sugerido");
    if (input.current) input.current.value = "";
  }

  async function descartar() {
    if (id) await api({ accion: "cancelar", id });
    reiniciar();
  }

  async function programar() {
    if (!id) return;
    const fecha = cuando === "ahora" ? "ahora" : cuando === "sugerido" ? sugerido : new Date(otra).toISOString();
    setOcupado("programar"); setError(null);
    const j = await api({ accion: "programar", id, texto, cuentas: activas.map((c) => c.id), tableros: tablero, cuando: fecha });
    setOcupado(null);
    if (!j) return;
    setListo(cuando === "ahora" ? "Listo: sale en los próximos minutos. Te avisamos por WhatsApp." : `Listo: sale el ${bonito(fecha)}. Te avisamos por WhatsApp.`);
    reiniciar();
    router.refresh();
  }

  const cambiar = (c: string) => setElegidas((v) => v.includes(c) ? v.filter((x) => x !== c) : [...v, c]);

  return <section className="space-y-4 rounded-xl border border-white/10 p-4">
    {listo && <p role="status" className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">{listo}</p>}
    {!id ? <label className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/20 px-4 py-10 text-center text-sm text-zinc-300 hover:border-[#c4a882]/60 ${subiendo ? "opacity-60" : ""}`}>
        <span className="text-2xl" aria-hidden>{subiendo ? "⏳" : "📤"}</span>
        <span>{subiendo ? "Subiendo…" : "Toca para elegir una foto o un video"}</span>
        <span className="text-[11px] text-zinc-500">Fotos hasta 8 MB · videos hasta 50 MB (reels de 3 a 90 s)</span>
        <input ref={input} type="file" accept={TIPOS} className="sr-only" disabled={subiendo} onChange={(e) => elegir(e.target.files?.[0])} />
      </label>
      : <div className="grid gap-4 sm:grid-cols-[minmax(0,220px)_1fr]">
        <div className="overflow-hidden rounded-lg bg-black/40">
          {vista?.video ? <video src={vista.url} controls muted playsInline className="max-h-80 w-full object-contain" /> : vista && <img src={vista.url} alt="Vista previa" className="max-h-80 w-full object-contain" />}
        </div>
        <div className="space-y-3">
          <label className="block text-xs text-zinc-400">Texto de la publicación
            <textarea value={texto} maxLength={2200} rows={5} onChange={(e) => setTexto(e.target.value)} className={campo} placeholder="Escríbelo tú o pide una sugerencia" />
            <span className={`mt-1 block text-right ${conThreads && texto.length > 500 ? "text-amber-400" : "text-zinc-500"}`}>
              {texto.length} / {conThreads ? "500 (Threads)" : "2,200"}
            </span>
          </label>
          <div className="flex flex-wrap items-end gap-2">
            <label className="min-w-0 flex-1 text-xs text-zinc-400">Idea (opcional)
              <input value={idea} maxLength={300} onChange={(e) => setIdea(e.target.value)} className={campo} placeholder="p. ej. promo de fin de semana" />
            </label>
            <button type="button" onClick={sugerir} disabled={!!ocupado} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-zinc-200 disabled:opacity-40">{ocupado === "sugerir" ? "Pensando…" : "✨ Sugerir texto"}</button>
          </div>
          <fieldset><legend className="text-xs text-zinc-400">Dónde</legend>
            <div className="mt-1 flex flex-wrap gap-2">{visibles.map((c) => <label key={c.id} className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${elegidas.includes(c.id) ? "border-[#c4a882]/70 text-[#f6f3ec]" : "border-white/10 text-zinc-400"}`}>
              <input type="checkbox" checked={elegidas.includes(c.id)} onChange={() => cambiar(c.id)} className="accent-[#c4a882]" />{c.icono} {c.nombre}
            </label>)}</div>
            {activas.filter((c) => c.red === "pinterest" && (tableros[c.id]?.length ?? 0) > 0).map((c) => <label key={c.id} className="mt-2 flex items-center gap-2 text-xs text-zinc-400">Tablero de {c.nombre}
              <select value={tablero[c.id] ?? ""} onChange={(e) => setTablero((x) => ({ ...x, [c.id]: e.target.value }))} className="rounded border border-white/10 bg-[#0d0d14] px-2 py-1 text-[#f6f3ec]">{tableros[c.id].map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select></label>)}
            <ul className="mt-2 space-y-1 text-[11px] text-zinc-500">
              {con("x") && largoX(texto) > 280 && <li>𝕏 acepta 280: ahí saldrá «{paraX(texto)}»</li>}
              {con("tiktok") && <li>🎵 TikTok: te dejamos el video en tu bandeja y tú lo publicas desde la app.</li>}
              {con("youtube") && <li>▶️ YouTube: sale público, con la primera línea como título y marcado como «no es para niños».</li>}
            </ul>
          </fieldset>
          <fieldset><legend className="text-xs text-zinc-400">Cuándo</legend>
            <div className="mt-1 space-y-1.5 text-xs text-zinc-300">
              <label className="flex items-center gap-2"><input type="radio" name="cuando" checked={cuando === "sugerido"} onChange={() => setCuando("sugerido")} className="accent-[#c4a882]" />Sugerido: {bonito(sugerido)}</label>
              <label className="flex items-center gap-2"><input type="radio" name="cuando" checked={cuando === "ahora"} onChange={() => setCuando("ahora")} className="accent-[#c4a882]" />Ahora</label>
              <label className="flex flex-wrap items-center gap-2"><input type="radio" name="cuando" checked={cuando === "otra"} onChange={() => setCuando("otra")} className="accent-[#c4a882]" />Otra fecha
                {cuando === "otra" && <input type="datetime-local" value={otra} onChange={(e) => setOtra(e.target.value)} className="rounded border border-white/10 bg-transparent px-2 py-1 text-[#f6f3ec]" />}
              </label>
            </div>
          </fieldset>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={programar} disabled={!!ocupado || !activas.length} className={boton}>{ocupado === "programar" ? "Programando…" : cuando === "ahora" ? "Publicar ahora" : "Programar"}</button>
            <button type="button" onClick={descartar} disabled={!!ocupado} className="text-xs text-zinc-500 underline">Descartar</button>
          </div>
          <p className="text-[11px] text-zinc-500">Solo publica lo que tú programas. Eres responsable de tener derechos sobre la foto o el video.</p>
        </div>
      </div>}
    {error && <p className="text-xs text-red-400" role="alert">{error}</p>}
  </section>;
}

export function CancelarPublicacion({ token, id }: { token: string; id: string }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  return <button type="button" disabled={ocupado} className="mt-2 text-xs text-zinc-500 underline" onClick={async () => {
    if (!window.confirm("¿Cancelar esta publicación? No saldrá.")) return;
    setOcupado(true);
    await fetch(`/api/asistente/${token}/publicaciones`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "cancelar", id }) }).catch(() => null);
    setOcupado(false); router.refresh();
  }}>Cancelar</button>;
}
