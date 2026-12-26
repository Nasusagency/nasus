"use client";

import { useState } from "react";
import type { EstadoPagina } from "@/lib/google/search-console-core";
import { Button } from "../_ui/Button";
import { useRouter } from "../_ui/router";

async function mandar<T>(accion: "sitemap" | "indexacion"): Promise<T & { mensaje?: string; fallo?: boolean }> {
  const r = await fetch("/api/admin/buscador", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion }) }).catch(() => null);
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

export function Indexacion({ sitio }: { sitio: string }) {
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState(""), [paginas, setPaginas] = useState<EstadoPagina[] | null>(null);
  const faltan = paginas?.filter((p) => !p.indexada) ?? [];
  return <div className="mt-3">
    <Button size="sm" loading={ocupado} loadingText="Preguntando a Google…" onClick={async () => {
      setOcupado(true); setError("");
      const r = await mandar<{ paginas?: EstadoPagina[] }>("indexacion");
      setOcupado(false);
      if (r.fallo || !r.paginas) setError(r.mensaje ?? "No se pudo."); else setPaginas(r.paginas);
    }}>Revisar indexación</Button>
    {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
    {paginas && <>
      <p role="status" className="mt-3 text-sm font-medium text-zinc-900">{paginas.length - faltan.length} de {paginas.length} están en Google.</p>
      {faltan.length > 0 && <ul className="mt-2 divide-y divide-zinc-100 text-xs">{faltan.map((p) => <li key={p.url} className="py-2">
        <a href={p.url} target="_blank" rel="noreferrer" className="break-all font-medium text-zinc-900 underline underline-offset-2">{p.url.replace(sitio, "") || "/"}</a>
        <p className="mt-0.5 text-zinc-500">{p.motivo}</p>
      </li>)}</ul>}
    </>}
  </div>;
}
