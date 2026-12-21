"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CLAVE_MAX, CLAVE_MIN, claveValida } from "@/lib/asistente/core";

/** Contraseña del tablero (solo el dueño). Es opcional: sirve para la app en iPhone o una compu compartida. */
export default function Clave({ token, tiene, entroConClave }: { token: string; tiene: boolean; entroConClave: boolean }) {
  const router = useRouter();
  const [clave, setClave] = useState("");
  const [ver, setVer] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);

  async function guardar(cuerpo: { clave: string } | { quitar: true }) {
    setOcupado(true); setAviso(null);
    const r = await fetch(`/api/asistente/${token}/clave`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }).catch(() => null);
    setOcupado(false);
    if (!r?.ok) { setAviso({ ok: false, texto: "No se pudo guardar. Intenta de nuevo." }); return; }
    setClave("");
    setAviso({ ok: true, texto: "quitar" in cuerpo ? "Listo, quité la contraseña." : "Listo, tu contraseña quedó guardada." });
    router.refresh();
  }

  return <form className="space-y-3 rounded-xl border border-white/10 p-4 text-sm" onSubmit={(e) => {
    e.preventDefault();
    if (!claveValida(clave)) { setAviso({ ok: false, texto: `Usa de ${CLAVE_MIN} a ${CLAVE_MAX} caracteres, sin espacios.` }); return; }
    void guardar({ clave });
  }}>
    <p className="text-zinc-300">{tiene ? "Tu tablero ya tiene contraseña. Si la cambias, los demás dispositivos que entraron con ella tendrán que ponerla otra vez." : "Todavía no tienes contraseña. Ponla para entrar desde la app en iPhone o desde una compu, sin pedir el enlace."}</p>
    <label className="block text-xs text-zinc-400" htmlFor="clave-tablero">{tiene ? "Nueva contraseña" : "Contraseña"}</label>
    <div className="flex gap-2">
      <input id="clave-tablero" type={ver ? "text" : "password"} value={clave} onChange={(e) => { setClave(e.target.value); setAviso(null); }} autoComplete="new-password" autoCapitalize="none" spellCheck={false} maxLength={CLAVE_MAX}
        className="min-w-0 flex-1 rounded-lg border border-white/20 bg-transparent px-3 py-3 text-base focus:border-[#00f2ff] focus:outline-none" />
      <button type="button" onClick={() => setVer((v) => !v)} aria-pressed={ver} className="shrink-0 rounded-lg border border-white/15 px-3 text-xs text-zinc-300">{ver ? "Ocultar" : "Ver"}</button>
    </div>
    <div className="flex flex-wrap items-center gap-3">
      <button disabled={ocupado || !clave} className="min-h-11 rounded-lg bg-[#c4a882] px-4 py-2 font-semibold text-black disabled:opacity-50">{ocupado ? "Guardando…" : tiene ? "Cambiar contraseña" : "Poner contraseña"}</button>
      {tiene && !entroConClave && <button type="button" disabled={ocupado} onClick={() => guardar({ quitar: true })} className="min-h-11 px-2 text-zinc-400 underline">Quitarla</button>}
    </div>
    {aviso && <p role={aviso.ok ? "status" : "alert"} className={aviso.ok ? "text-emerald-400" : "text-red-400"}>{aviso.texto}</p>}
  </form>;
}
