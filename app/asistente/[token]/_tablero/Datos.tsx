import { WA_ASISTENTE_NUMERO } from "@/lib/asistente/giro";
import { PLANTILLAS, type TipoImport } from "@/lib/asistente/importar";
import { tiposPermitidos } from "@/lib/asistente/importar-store";
import { puede } from "@/lib/asistente/roles";
import type { Abierto } from "./abrir";
import { AbrirAyuda } from "./Ayuda";
import Importar, { type OpcionImport } from "./Importar";

/** Qué puede subir quien está viendo (dueño, encargado o el soporte de Nasus). */
export function opcionesImport(t: Abierto): OpcionImport[] {
  if (!t.soporte && !puede(t.identidad.rol, "importar")) return [];
  if (t.espacio.estado === "vencido") return [];
  return tiposPermitidos(t.espacio).map((id) => ({ id, nombre: PLANTILLAS[id].nombre, descripcion: PLANTILLAS[id].descripcion }));
}

/** Barra arriba de cada sección: subir Excel y descargar lo que se ve. */
export function BarraDatos({ t, hoja, sugerido }: { t: Abierto; hoja?: string; sugerido?: TipoImport }) {
  const opciones = opcionesImport(t);
  return <div className="flex flex-wrap items-start gap-2">
    {opciones.length > 0 && <Importar token={t.token} opciones={opciones} sugerido={sugerido} />}
    {hoja && <a href={`/api/asistente/${t.token}/excel?hoja=${hoja}`} className="rounded-lg border border-white/10 px-3 py-2 text-sm text-zinc-300 transition-colors hover:border-white/30">⬇️ Descargar Excel</a>}
  </div>;
}

/**
 * Lo primero que ve un negocio con la sección vacía: tres formas de llenarla en un minuto,
 * en vez de una tabla en blanco.
 */
export function Arranque({ t, titulo, ejemplo, sugerido }: { t: Abierto; titulo: string; ejemplo: string; sugerido?: TipoImport }) {
  const opciones = opcionesImport(t);
  const wa = `https://wa.me/${WA_ASISTENTE_NUMERO}?text=${encodeURIComponent(ejemplo)}`;
  return <div className="nt-entra space-y-4 rounded-2xl border border-white/[.08] bg-gradient-to-b from-white/[.04] to-transparent p-5">
    <div>
      <p className="font-[family-name:var(--font-display)] text-lg font-bold text-[#f6f3ec]">{titulo}</p>
      <p className="mt-1 text-sm text-zinc-400">Elige la forma más rápida para ti. Puedes combinarlas.</p>
    </div>
    <div className="grid gap-3 md:grid-cols-3">
      <div className="rounded-xl border border-[#c4a882]/30 p-4">
        <p className="font-semibold text-[#f6f3ec]">📊 ¿Ya lo tienes en Excel?</p>
        <p className="mt-1 text-xs text-zinc-400">Súbelo tal cual: reconozco las columnas.</p>
        <div className="mt-3">{opciones.length ? <Importar token={t.token} opciones={opciones} sugerido={sugerido} etiqueta="Subir Excel" /> : <p className="text-xs text-zinc-500">Pídeselo al dueño o encargado.</p>}</div>
      </div>
      <div className="rounded-xl border border-white/10 p-4">
        <p className="font-semibold text-[#f6f3ec]">💬 Escríbelo como hablas</p>
        <p className="mt-1 text-xs text-zinc-400">Por ejemplo: «{ejemplo}».</p>
        <a href={wa} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block rounded-lg border border-[#25D366]/40 px-3 py-2 text-sm font-semibold text-[#7be3a1] hover:bg-[#25D366]/10">Abrir WhatsApp</a>
      </div>
      <div className="rounded-xl border border-white/10 p-4">
        <p className="font-semibold text-[#f6f3ec]">📎 Mándale el archivo</p>
        <p className="mt-1 text-xs text-zinc-400">Desde el celular: adjunta tu Excel o CSV en el chat de tu asistente y lo carga.</p>
        <AbrirAyuda pestana="chat" className="mt-3 rounded-lg border border-white/10 px-3 py-2 text-sm text-zinc-300 hover:border-white/30">O pregúntale aquí</AbrirAyuda>
      </div>
    </div>
  </div>;
}
