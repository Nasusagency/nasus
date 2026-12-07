"use client";

import { useRouter } from "next/navigation";

export default function Desconectar({ token }: { token: string }) {
  const router = useRouter();
  async function salir() {
    if (!window.confirm("¿Desconectar tu número? Dejarás de recibir aquí sus mensajes. Tus conversaciones guardadas se quedan.")) return;
    await fetch(`/api/asistente/${token}/whatsapp`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "desconectar" }) }).catch(() => null);
    router.refresh();
  }
  return <button onClick={salir} className="text-xs text-zinc-500 underline-offset-2 hover:underline">Desconectar número</button>;
}
