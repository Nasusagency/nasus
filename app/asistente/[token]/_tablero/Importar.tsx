"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

export interface OpcionImport { id: string; nombre: string; descripcion: string }

type Estado =
  | { fase: "listo" }
  | { fase: "subiendo" }
  | { fase: "hecho"; id: string; resumen: string }
  | { fase: "error"; mensaje: string }
  | { fase: "deshecho"; mensaje: string };

/**
 * «Subir Excel»: elige qué es (o que se detecte solo), sube y muestra el resumen con «Deshacer».
 * El botón abre un panel en línea: nada de pantallas nuevas.
 */
export default function Importar({ token, opciones, sugerido, abierto: abiertoInicial = false, etiqueta = "📤 Subir Excel" }: {
  token: string; opciones: OpcionImport[]; sugerido?: string; abierto?: boolean; etiqueta?: string;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(abiertoInicial);
  const [tipo, setTipo] = useState(sugerido && opciones.some((o) => o.id === sugerido) ? sugerido : "auto");
  const [estado, setEstado] = useState<Estado>({ fase: "listo" });
  const input = useRef<HTMLInputElement>(null);
  const api = `/api/asistente/${token}/importar`;
  const plantilla = (id: string) => `/api/asistente/${token}/excel?plantilla=${id}`;
  const elegido = opciones.find((o) => o.id === tipo);

  if (!opciones.length) return null;

  async function subir(archivo: File) {
    setEstado({ fase: "subiendo" });
    const datos = new FormData();
    datos.set("archivo", archivo);
    if (tipo !== "auto") datos.set("tipo", tipo);
    try {
      const res = await fetch(api, { method: "POST", body: datos });
      const r = await res.json().catch(() => ({})) as { id?: string; resumen?: string; mensaje?: string };
      if (!res.ok || !r.id) { setEstado({ fase: "error", mensaje: r.mensaje ?? "No pude subir el archivo." }); return; }
      setEstado({ fase: "hecho", id: r.id, resumen: r.resumen ?? "Listo." });
      router.refresh();
    } catch {
      setEstado({ fase: "error", mensaje: "Sin conexión. Intenta de nuevo." });
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  async function deshacer(id: string) {
    setEstado({ fase: "subiendo" });
    const res = await fetch(api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "deshacer", id }) }).catch(() => null);
    const r = await res?.json().catch(() => ({})) as { mensaje?: string } | undefined;
    setEstado(res?.ok ? { fase: "deshecho", mensaje: r?.mensaje ?? "Listo, la deshice." } : { fase: "error", mensaje: r?.mensaje ?? "No pude deshacerla." });
    router.refresh();
  }

  if (!abierto) return <button type="button" onClick={() => setAbierto(true)} className="rounded-lg border border-[#c4a882]/40 px-3 py-2 text-sm font-semibold text-[#e7d4b5] transition-colors hover:bg-[#c4a882]/10">{etiqueta}</button>;

  return <div className="nt-entra space-y-3 rounded-2xl border border-[#c4a882]/30 bg-[#c4a882]/[.04] p-4 text-sm">
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="font-[family-name:var(--font-display)] font-bold text-[#f6f3ec]">Sube tu Excel</p>
        <p className="mt-0.5 text-xs text-zinc-400">.xlsx o CSV, hasta 500 filas. Reconozco las columnas por su nombre: no tienes que acomodarlo.</p>
      </div>
      {!abiertoInicial && <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar" className="text-zinc-500 hover:text-zinc-200">✕</button>}
    </div>

    <label className="block">
      <span className="text-xs text-zinc-400">¿Qué trae?</span>
      <select value={tipo} onChange={(e) => setTipo(e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-[#0b0b10] px-3 py-2 text-[#f6f3ec]">
        <option value="auto">Que lo detecte solo</option>
        {opciones.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
      </select>
    </label>
    {elegido && <p className="text-xs text-zinc-400">{elegido.descripcion}</p>}

    <div className="flex flex-wrap items-center gap-2">
      <input ref={input} type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void subir(f); }} />
      <button type="button" disabled={estado.fase === "subiendo"} onClick={() => input.current?.click()}
        className="rounded-lg bg-[#c4a882] px-4 py-2 font-semibold text-[#0d0d14] transition-opacity disabled:opacity-50">
        {estado.fase === "subiendo" ? "Cargando…" : "Elegir archivo"}
      </button>
      {tipo !== "auto"
        ? <a href={plantilla(tipo)} className="rounded-lg border border-white/10 px-3 py-2 text-zinc-300 hover:border-white/30">⬇️ Plantilla</a>
        : <details className="relative">
            <summary className="cursor-pointer list-none rounded-lg border border-white/10 px-3 py-2 text-zinc-300 hover:border-white/30">⬇️ Plantillas</summary>
            <div className="absolute left-0 z-10 mt-1 w-60 rounded-xl border border-white/10 bg-[#0b0b10] p-1 shadow-xl">
              {opciones.map((o) => <a key={o.id} href={plantilla(o.id)} className="block rounded-lg px-3 py-2 text-zinc-300 hover:bg-white/5">{o.nombre}</a>)}
            </div>
          </details>}
    </div>

    {estado.fase === "hecho" && <div className="space-y-2 rounded-xl border border-emerald-400/30 bg-emerald-400/[.06] p-3">
      <p className="whitespace-pre-line text-emerald-100">{estado.resumen}</p>
      <button type="button" onClick={() => void deshacer(estado.id)} className="text-xs text-zinc-400 underline hover:text-zinc-200">Me equivoqué: deshacer esta importación</button>
    </div>}
    {estado.fase === "deshecho" && <p className="rounded-xl border border-white/10 p-3 text-zinc-300">{estado.mensaje}</p>}
    {estado.fase === "error" && <p className="rounded-xl border border-red-400/30 bg-red-400/[.06] p-3 text-red-200">{estado.mensaje}</p>}

    <p className="text-xs text-zinc-500">¿Desde el celular? Mándale el archivo a tu asistente por WhatsApp y lo carga igual.</p>
  </div>;
}

/** Botón «Deshacer» del historial de importaciones (Ajustes). */
export function DeshacerImport({ token, id }: { token: string; id: string }) {
  const router = useRouter();
  const [fase, setFase] = useState<"listo" | "enviando" | "error">("listo");
  return <button type="button" disabled={fase === "enviando"} className="text-xs text-zinc-400 underline hover:text-zinc-200 disabled:opacity-50"
    onClick={async () => {
      if (!window.confirm("¿Deshacer esta importación? Se anulan sus movimientos y pagos.")) return;
      setFase("enviando");
      const res = await fetch(`/api/asistente/${token}/importar`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "deshacer", id }) }).catch(() => null);
      setFase(res?.ok ? "listo" : "error");
      router.refresh();
    }}>{fase === "error" ? "No se pudo, reintentar" : fase === "enviando" ? "Deshaciendo…" : "Deshacer"}</button>;
}
