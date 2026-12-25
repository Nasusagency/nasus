"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_SALUDO, SALUDO, VOCES, agregarTurno, type Evento, type Fin, type Resultado, type Turno, type Voz } from "@/lib/telefono/llamada-ia-core";
import { Button } from "../../_ui/Button";
import { Chip } from "../../_ui/Chip";

const ESTADO = { marcando: "Marcando…", sonando: "Está sonando tu celular…", en_llamada: "En llamada" };
const FIN: Record<Fin, string> = { buzon: "Era un buzón de voz: colgó.", conmutador: "Era un conmutador con menú: colgó.", colgo: "Colgaste tú.", termino: "La IA se despidió y colgó.", tiempo: "Llegó al máximo de 3 minutos.", no_contesto: "No contestaste.", cancelada: "Llamada cancelada.", falla: "No se pudo llamar." };
const INTERES: Record<Resultado["interes"], string> = { si: "Sí le interesa", no: "No le interesa", dudas: "Con dudas", sin_respuesta: "Sin respuesta" };

export default function Probar({ termina }: { termina: string }) {
  const [saludo, setSaludo] = useState(SALUDO);
  const [voz, setVoz] = useState<Voz>("luciernaga");
  const [estado, setEstado] = useState<keyof typeof ESTADO | null>(null);
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [fin, setFin] = useState<Extract<Evento, { t: "fin" }> | null>(null);
  const [error, setError] = useState("");
  const sesion = useRef(""), corte = useRef<AbortController | null>(null);

  const pedir = (cuerpo: object, signal?: AbortSignal) => fetch("/api/admin/llamada-ia", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo), signal, keepalive: !signal });
  // Si se sale de la pantalla, la llamada también se cuelga.
  useEffect(() => () => { if (sesion.current) void pedir({ accion: "colgar", id: sesion.current }).catch(() => {}); corte.current?.abort(); }, []);

  async function llamar() {
    setError(""); setFin(null); setTurnos([]); setEstado("marcando");
    const c = corte.current = new AbortController();
    let termino = false;
    try {
      const r = await pedir({ accion: "llamar", saludo, voz }, c.signal);
      if (!r.ok || !r.body) { setError(((await r.json().catch(() => null)) as { mensaje?: string } | null)?.mensaje ?? "No se pudo iniciar."); return; }
      const lector = r.body.getReader(), dec = new TextDecoder();
      let resto = "";
      for (;;) {
        const { done, value } = await lector.read();
        if (done) break;
        const partes = (resto + dec.decode(value, { stream: true })).split("\n");
        resto = partes.pop() ?? "";
        for (const p of partes) {
          if (!p) continue;
          const e = JSON.parse(p) as Evento;
          if (e.t === "id") sesion.current = e.id;
          else if (e.t === "estado") setEstado(e.estado);
          else if (e.t === "dicho") setTurnos((x) => agregarTurno(x, e.quien, e.delta));
          else if (e.t === "fin") { termino = true; setFin(e); }
          else { termino = true; setError(e.mensaje); }
        }
      }
      if (!termino) setError("Se cortó la conexión con el panel. Si sigue la llamada, cuélgala en tu celular.");
    } catch { if (!c.signal.aborted) setError("Se cortó la conexión con el panel. Si sigue la llamada, cuélgala en tu celular."); }
    finally { if (termino) sesion.current = ""; setEstado(null); }
  }

  return <div className="space-y-5">
    <fieldset disabled={!!estado} className="space-y-4 rounded-xl border border-zinc-200 bg-white p-4 disabled:opacity-60">
      <label className="block text-sm font-medium text-zinc-900">Lo primero que dice
        <textarea value={saludo} onChange={(e) => setSaludo(e.target.value)} maxLength={MAX_SALUDO} rows={8} className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white p-3 text-sm font-normal leading-relaxed text-zinc-800" />
      </label>
      <div role="group" aria-label="Voz" className="flex flex-wrap gap-2">{(Object.keys(VOCES) as Voz[]).map((v) => <Chip key={v} active={voz === v} onClick={() => setVoz(v)}>{VOCES[v]}</Chip>)}</div>
    </fieldset>
    <div className="flex flex-wrap items-center gap-3">
      {estado ? <Button variant="destructive" onClick={() => { if (sesion.current) void pedir({ accion: "colgar", id: sesion.current }).catch(() => {}); else corte.current?.abort(); }}>Colgar</Button>
        : <Button variant="primary" disabled={saludo.trim().length < 10} onClick={() => void llamar()}>Llámame al …{termina}</Button>}
      <p role="status" className="text-sm text-zinc-700">{estado ? ESTADO[estado] : fin ? `${FIN[fin.fin]}${fin.codigo ? ` Código: ${fin.codigo}` : ""}` : ""}</p>
    </div>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {fin?.detalle && <p role="alert" className="break-words text-sm text-red-700">OpenAI dice: {fin.detalle}</p>}
    {fin?.resultado && <section className="rounded-xl border border-zinc-200 bg-white p-4 text-sm text-zinc-800">
      <h2 className="mb-2 font-semibold text-zinc-950">Lo que habría anotado</h2>
      <p><b>{INTERES[fin.resultado.interes]}</b>{fin.resultado.no_llamar && " · No volver a llamar"} · {fin.segundos} s</p>
      {fin.resultado.contacto && <p className="mt-1 break-words">Contacto: {fin.resultado.contacto}</p>}
      <p className="mt-1">{fin.resultado.resumen}</p>
    </section>}
    {turnos.length > 0 && <section className="rounded-xl border border-zinc-200 bg-white p-4 text-sm">
      <h2 className="mb-3 font-semibold text-zinc-950">Lo que se dijo</h2>
      <ol className="space-y-2.5">{turnos.map((t, i) => <li key={i} className="text-zinc-800"><b className={t.quien === "ia" ? "text-[#8c6a3b]" : "text-zinc-950"}>{t.quien === "ia" ? "IA" : "Tú"}:</b> {t.texto}</li>)}</ol>
    </section>}
  </div>;
}
