"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "../_ui/router";
import { Button } from "../_ui/Button";

type Respuesta = { id?: string; hechos?: number; terminada?: boolean; error?: string } | null;
const pedir = (cuerpo: unknown): Promise<Respuesta> => fetch("/api/admin/simulador", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }).then((r) => r.json()).catch(() => null);
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Va pidiendo pasos hasta terminar. Si se cierra la pantalla, la prueba queda en pausa y se retoma donde iba. */
export default function Correr({ id, hechos, total, repetir }: { id: string | null; hechos: number; total: number; repetir: boolean }) {
  const router = useRouter();
  const [van, setVan] = useState(hechos);
  const [corriendo, setCorriendo] = useState(false);
  const [error, setError] = useState("");
  const activo = useRef(false);
  useEffect(() => () => { activo.current = false; }, []);

  async function correr() {
    setError(""); setCorriendo(true); activo.current = true;
    const prueba = id ?? (await pedir({ accion: "iniciar" }))?.id;
    if (!prueba) { setError("No se pudo iniciar. Revisa que la migración 0100 esté aplicada."); setCorriendo(false); return; }
    let fallos = 0;
    while (activo.current) {
      const r = await pedir({ accion: "paso", id: prueba });
      if (r && typeof r.hechos === "number") { fallos = 0; setVan(r.hechos); if (r.terminada) break; continue; }
      if (++fallos >= 6) { setError(r?.error === "ia" ? "Claude no está respondiendo. Lo hecho queda guardado: continúa más tarde." : "Se detuvo. Lo hecho queda guardado: toca «Continuar»."); break; }
      await espera(r?.error === "ocupada" ? 8000 : 4000);
    }
    activo.current = false; setCorriendo(false);
    router.refresh();
  }

  return <div>
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="primary" loading={corriendo} loadingText={`Probando ${van} de ${total}`} onClick={() => void correr()}>{id ? "Continuar" : repetir ? "Repetir la prueba" : "Iniciar prueba"}</Button>
      {corriendo && <Button variant="ghost" onClick={() => { activo.current = false; }}>Pausar</Button>}
      <p className="text-xs text-zinc-500">{corriendo ? "Deja esta pantalla abierta." : "Gasta IA de tu cuenta de Claude. Se puede pausar."}</p>
    </div>
    {(corriendo || van > 0) && <div className="mt-4 h-2 overflow-hidden rounded bg-zinc-100"><div className="h-full rounded bg-[#8c6a3b] transition-[width]" style={{ width: `${(van / total) * 100}%` }} /></div>}
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
  </div>;
}
