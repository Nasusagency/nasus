"use client";

import Link from "next/link";
import { useState } from "react";
import { ESTATUS, type Estatus } from "@/lib/prospectos/core";
import { botonClase } from "../_ui/boton";
import { Button } from "../_ui/Button";
import { Chip } from "../_ui/Chip";
import { useRouter } from "../_ui/router";

const FALLA: Record<string, string> = { telefono: "Escribe un teléfono de 10 dígitos: el CRM lo necesita.", no_existe: "Ese prospecto ya no está." };

export default function Acciones({ p }: { p: { id: string; estatus: Estatus; nota: string | null; telefono: string | null; lead_id: string | null } }) {
  const router = useRouter();
  const [nota, setNota] = useState(p.nota ?? "");
  const [tel, setTel] = useState(p.telefono ?? "");
  const [ocupado, setOcupado] = useState("");
  const [error, setError] = useState("");
  async function mandar(que: string, cuerpo: object) {
    setOcupado(que); setError("");
    const r = await fetch("/api/admin/prospectos", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: p.id, ...cuerpo }) }).then((x) => x.json()).catch(() => null) as { error?: string } | null;
    setOcupado("");
    if (!r || r.error) return setError(FALLA[r?.error ?? ""] ?? "No se pudo guardar. Intenta otra vez.");
    router.refresh();
  }
  return <div className="space-y-3">
    <div className="flex flex-wrap gap-2">{(Object.keys(ESTATUS) as Estatus[]).map((e) => <Chip key={e} active={p.estatus === e} disabled={!!ocupado} onClick={() => e !== p.estatus && void mandar("estatus", { accion: "cambiar", estatus: e })}>{ESTATUS[e]}</Chip>)}</div>
    <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void mandar("nota", { accion: "cambiar", nota }); }}>
      <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={500} aria-label="Nota" placeholder="Nota: con quién hablaste, qué dijo" className="h-10 min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-800" />
      <Button type="submit" loading={ocupado === "nota"} disabled={nota.trim() === (p.nota ?? "")}>Guardar</Button>
    </form>
    {p.lead_id ? <Link href={`/admin/leads/${p.lead_id}`} className={botonClase("primary")}>Abrir su ficha de lead</Link> : <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void mandar("lead", { accion: "lead", telefono: tel }); }}>
      {!p.telefono && <input value={tel} onChange={(e) => setTel(e.target.value)} inputMode="tel" maxLength={20} required aria-label="Teléfono" placeholder="Teléfono" className="h-10 w-40 rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-800" />}
      <Button type="submit" variant="primary" loading={ocupado === "lead"} loadingText="Pasando…">Pasar a lead</Button>
    </form>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </div>;
}
