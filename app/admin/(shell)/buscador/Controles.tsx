"use client";

import { useState } from "react";
import type { EstadoPagina } from "@/lib/google/search-console-core";
import { Button } from "../_ui/Button";
import { botonClase } from "../_ui/boton";
import { useRouter } from "../_ui/router";

async function mandar<T>(accion: "sitemap" | "indexacion", desde = 0): Promise<T & { mensaje?: string; fallo?: boolean }> {
  const r = await fetch("/api/admin/buscador", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion, desde }) }).catch(() => null);
  const j = await r?.json().catch(() => null) as (T & { mensaje?: string }) | null;
  return r?.ok && j ? j : { ...(j ?? {} as T), mensaje: j?.mensaje ?? "No se pudo. Intenta otra vez.", fallo: true };
}

export function Conectar({ otra = false }: { otra?: boolean }) {
  return <Button size="sm" variant={otra ? "ghost" : "primary"} onClick={() => { window.location.href = "/api/admin/google/conectar?para=buscador"; }}>{otra ? "Conectar otra cuenta" : "Conectar Search Console"}</Button>;
}

export function Sitemap() {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false), [aviso, setAviso] = useState("");
  return <div className="mt-3">
    <Button size="sm" loading={ocupado} loadingText="Enviando…" onClick={async () => {
      setOcupado(true); setAviso("");
      const r = await mandar<{ ok?: boolean }>("sitemap");
      setOcupado(false); setAviso(r.fallo ? r.mensaje! : "Enviado. Google tarda en leerlo.");
      if (!r.fallo) router.refresh();
    }}>Reenviar sitemap</Button>
    {aviso && <p role="status" className="mt-2 text-xs text-zinc-600">{aviso}</p>}
  </div>;
}

const HOY = 10;

function Faltan({ paginas, sitio }: { paginas: EstadoPagina[]; sitio: string }) {
  return <ul className="divide-y divide-zinc-100 text-xs">{paginas.map((p) => <li key={p.url} className="flex items-start justify-between gap-3 py-2">
    <div className="min-w-0">
      <a href={p.url} target="_blank" rel="noreferrer" className="break-all font-medium text-zinc-900 underline underline-offset-2">{p.url.replace(sitio, "") || "/"}</a>
      <p className="mt-0.5 text-zinc-500">{p.motivo}</p>
    </div>
    {p.enlace && <a href={p.enlace} target="_blank" rel="noreferrer" className={botonClase("secondary", "sm")}>Pedirla</a>}
  </li>)}</ul>;
}

export function Indexacion({ sitio }: { sitio: string }) {
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState(""), [paginas, setPaginas] = useState<EstadoPagina[] | null>(null), [total, setTotal] = useState(0);
  const faltan = paginas?.filter((p) => p.indexada === false) ?? [], sinRespuesta = paginas?.filter((p) => p.indexada === null).length ?? 0;
  const dentro = (paginas?.length ?? 0) - faltan.length - sinRespuesta;

  async function revisar() {
    setOcupado(true); setError(""); setPaginas(null);
    const juntas: EstadoPagina[] = [];
    for (let desde: number | null = 0; desde !== null;) {
      const r: { paginas?: EstadoPagina[]; siguiente?: number | null; total?: number; mensaje?: string; fallo?: boolean } = await mandar("indexacion", desde);
      if (r.fallo || !r.paginas) { setError(r.mensaje ?? "No se pudo."); break; }
      juntas.push(...r.paginas); setPaginas([...juntas]); setTotal(r.total ?? juntas.length);
      desde = r.siguiente ?? null;
    }
    setOcupado(false);
  }

  return <div className="mt-3">
    <Button size="sm" loading={ocupado} loadingText={paginas ? `Van ${paginas.length} de ${total}…` : "Preguntando a Google…"} onClick={revisar}>Revisar todo el sitio</Button>
    {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}{paginas ? " Lo de abajo es hasta donde llegó." : ""}</p>}
    {paginas && <>
      <p role="status" className="mt-3 text-sm font-medium text-zinc-900">{dentro} de {paginas.length} ya están en Google.{sinRespuesta > 0 && ` De ${sinRespuesta} no contestó.`}</p>
      {faltan.length > 0 && !ocupado && <>
        <p className="mt-2 text-xs text-zinc-600">Pide estas primero: abre «Pedirla» y toca «Solicitar indexación». Google solo acepta unas {HOY} al día.</p>
        <Faltan paginas={faltan.slice(0, HOY)} sitio={sitio} />
        {faltan.length > HOY && <details><summary className="cursor-pointer py-2 text-xs font-medium text-zinc-700">Ver las otras {faltan.length - HOY}</summary><Faltan paginas={faltan.slice(HOY)} sitio={sitio} /></details>}
      </>}
    </>}
  </div>;
}
