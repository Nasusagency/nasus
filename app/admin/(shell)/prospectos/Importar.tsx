"use client";

import { useRef, useState } from "react";
import { POR_LOTE, renglonesDe } from "@/lib/prospectos/core";
import { Button } from "../_ui/Button";
import { useRouter } from "../_ui/router";

/** Lee el CSV en el navegador y lo manda por partes. Si se corta, se vuelve a subir: lo que ya entró no se repite. */
export default function Importar() {
  const router = useRouter();
  const archivo = useRef<HTMLInputElement>(null);
  const [van, setVan] = useState<[number, number] | null>(null);
  const [aviso, setAviso] = useState("");

  async function subir(f: File) {
    setAviso("");
    if (f.size > 30_000_000) return setAviso("El archivo pesa más de 30 MB. Pártelo en dos.");
    const filas = renglonesDe(await f.text());
    if (!filas) return setAviso("No encontré las columnas Empresa y Correo. Guárdalo como CSV separado por comas.");
    if (!filas.length) return setAviso("El archivo no trae renglones.");
    const suma = { nuevos: 0, repetidos: 0, invalidos: 0 };
    let hechos = 0;
    const n = (x: number) => x.toLocaleString("es-MX");
    const resumen = () => [`${n(suma.nuevos)} nuevos`, suma.repetidos ? `${n(suma.repetidos)} ya estaban` : "", suma.invalidos ? `${n(suma.invalidos)} sin correo válido o sin empresa` : ""].filter(Boolean).join(", ");
    setVan([0, filas.length]);
    for (let i = 0; i < filas.length; i += POR_LOTE) {
      const lote = filas.slice(i, i + POR_LOTE);
      let r: typeof suma | null = null;
      for (let intento = 0; intento < 3 && !r; intento++) {
        if (intento) await new Promise((x) => setTimeout(x, 1500 * intento));
        r = await fetch("/api/admin/prospectos", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "importar", filas: lote }) }).then((x) => (x.ok ? x.json() : null)).catch(() => null) as typeof suma | null;
      }
      if (!r) { setVan(null); setAviso(`Se cortó en ${n(hechos)} de ${n(filas.length)}: ${resumen()}. Vuelve a subir el mismo archivo, no se duplica nada.`); return router.refresh(); }
      suma.nuevos += r.nuevos; suma.repetidos += r.repetidos; suma.invalidos += r.invalidos;
      hechos += lote.length; setVan([hechos, filas.length]);
    }
    setVan(null); setAviso(`Listo: ${resumen()}.`); router.refresh();
  }

  return <div className="max-w-xs text-right">
    <input ref={archivo} type="file" accept=".csv,text/csv" aria-label="Archivo CSV" className="sr-only" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void subir(f); }} />
    <Button variant="primary" loading={!!van} loadingText={van ? `${van[0].toLocaleString("es-MX")} de ${van[1].toLocaleString("es-MX")}` : ""} onClick={() => archivo.current?.click()}>Subir CSV</Button>
    <p role="status" className="mt-2 text-xs text-zinc-600">{van ? "Deja esta pantalla abierta." : aviso}</p>
  </div>;
}
