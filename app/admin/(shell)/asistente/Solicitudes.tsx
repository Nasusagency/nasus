"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import ConectarPorCliente from "./ConectarPorCliente";
import { NOMBRE_SERVICIO } from "@/lib/asistente/conexiones";

const NOMBRE: Record<string, string> = NOMBRE_SERVICIO;

/**
 * Conexiones que pidió el cliente desde su tablero. Meta/Google: verifica que la cuenta sea suya y que ya la
 * compartió con el Business Manager / MCC de Nasus, y guárdala abajo («Guardar y sincronizar» la marca atendida).
 */
export default function Solicitudes({ id, solicitudes }: { id: string; solicitudes: Array<{ servicio: string; dato: string | null; nota: string | null; fecha: string }> }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  async function resolver(servicio: string, estado: "atendida" | "rechazada") {
    const motivo = estado === "rechazada" ? window.prompt("Motivo para el cliente (lo verá en su tablero):", "La cuenta no está compartida con Nasus") : null;
    if (estado === "rechazada" && motivo === null) return;
    setOcupado(true);
    await fetch(`/api/admin/asistente/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "conexion", servicio, estado, motivo }) }).catch(() => null);
    setOcupado(false);
    router.refresh();
  }
  return <div className="mt-2 space-y-1.5 rounded-lg border border-sky-200 bg-sky-50 p-2.5">
    <p className="text-[11px] font-medium text-sky-900">🔌 Pidió conectar:</p>
    {solicitudes.map((x) => <div key={x.servicio} className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-700">
      <b>{NOMBRE[x.servicio] ?? x.servicio}</b>
      {x.dato && <code className="rounded bg-white px-1.5">{x.dato}</code>}
      <span className="text-zinc-500">{x.fecha}</span>
      {x.nota && <span className="italic text-zinc-600">«{x.nota}»</span>}
      <button disabled={ocupado} onClick={() => resolver(x.servicio, "atendida")} className="rounded border border-zinc-300 bg-white px-2 py-0.5 hover:bg-zinc-100 disabled:opacity-40">Atendida</button>
      <button disabled={ocupado} onClick={() => resolver(x.servicio, "rechazada")} className="text-red-600 hover:underline disabled:opacity-40">Rechazar</button>
      {(x.servicio === "facturacion" || x.servicio === "telefono") && <ConectarPorCliente id={id} servicio={x.servicio} />}
    </div>)}
    <p className="text-[10px] text-zinc-500">WhatsApp, correo, página y llamadas: «Hazlo por mí» del cliente; escríbele, déjalo listo y márcalo atendida. Meta/Google: confirma con el cliente que la cuenta es suya y que ya la compartió; luego «Guardar y sincronizar» abajo.</p>
  </div>;
}
