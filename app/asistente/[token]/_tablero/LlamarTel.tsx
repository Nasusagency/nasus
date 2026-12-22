"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ETIQUETA_ESTADO, ESTADOS_ABIERTOS, type EstadoTel } from "@/lib/telefono/twilio-core";
import { duracionTexto } from "@/lib/asistente/telefono";

/** Llamar a un cliente por teléfono: suena tu celular, contestas y te comunica. Muestra el avance y permite colgar. */
export default function LlamarTel({ token, numero, nombre, children }: { token: string; numero: string; nombre?: string | null; children?: React.ReactNode }) {
  const router = useRouter();
  const [id, setId] = useState<string | null>(null);
  const [estado, setEstado] = useState<EstadoTel | null>(null);
  const [dur, setDur] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const enCurso = !!estado && ESTADOS_ABIERTOS.includes(estado);
  const api = `/api/asistente/${token}/telefono`;
  const post = async (cuerpo: object) => { const r = await fetch(api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }).catch(() => null); return r ? await r.json().catch(() => null) as { ok?: boolean; id?: string; message?: string } | null : null; };

  useEffect(() => {
    if (!id || !enCurso) return;
    const t = setInterval(async () => {
      const j = await fetch(`${api}?id=${id}`, { cache: "no-store" }).then((r) => r.ok ? r.json() : null).catch(() => null) as { estado: EstadoTel; duracion: number | null } | null;
      if (!j) return;
      setEstado(j.estado); setDur(j.duracion);
      if (!ESTADOS_ABIERTOS.includes(j.estado)) router.refresh();
    }, 2500);
    return () => clearInterval(t);
  }, [id, enCurso, api, router]);

  async function llamar() {
    setError(null); setEstado("iniciando");
    const j = await post({ accion: "llamar", numero, nombre: nombre ?? null });
    if (!j?.ok || !j.id) { setEstado(null); setError(j?.message ?? "No se pudo llamar."); return; }
    setId(j.id); setEstado("llamando_a_ti");
  }
  return <span className="inline-flex flex-wrap items-center gap-2 text-xs">
    {!enCurso && <button type="button" onClick={llamar} className="mi-press inline-flex items-center gap-1 rounded-full border border-[#00f2ff]/40 px-2.5 py-1 font-semibold text-[#9cf8ff] hover:bg-[#00f2ff]/10">{children ?? <>📞 Llamar</>}</button>}
    {estado && <span role="status" className={enCurso ? "text-[#9cf8ff]" : "text-zinc-500"}>{enCurso && <span aria-hidden className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[#00f2ff]" />}{ETIQUETA_ESTADO[estado]}{!enCurso && dur ? ` · ${duracionTexto(dur)}` : ""}</span>}
    {enCurso && id && <button type="button" onClick={() => post({ accion: "colgar", id })} className="rounded-full bg-red-500/80 px-2.5 py-1 font-semibold text-white">Colgar</button>}
    {error && <span role="alert" className="text-red-400">{error}</span>}
  </span>;
}
