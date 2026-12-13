"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";

export type CuentaPromo = { id: string; nombre: string; ok: boolean; motivo: string | null };
export type CampanaVista = {
  id: string; nombre: string; objetivo: string; zona: string | null; resumen: string; estado: string; estadoTxt: string; error: string | null;
  gasto: string | null; impresiones: number | null; clics: number | null; fin: string | null;
};
type Zona = { tipo: "pais" } | { tipo: "ciudad" | "region"; key: string; nombre: string };
type Topes = { diario: number; porCampana: number; dias: number; activas: number; minDiario: number };

const campo = "w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-[#c4a882]";
const boton = "rounded-lg bg-[#c4a882] px-3 py-2 text-sm font-semibold text-[#050508] disabled:opacity-50";
const secundario = "rounded-lg border border-white/15 px-3 py-1.5 text-xs disabled:opacity-50";
const mxn = (n: number) => `$${n.toLocaleString("es-MX")}`;

/** Reduce la imagen en el navegador (≤1440 px, JPEG) para no pasar el límite de subida. */
async function reducir(f: File): Promise<Blob | null> {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return null;
  const bmp = await createImageBitmap(f).catch(() => null);
  if (!bmp) return null;
  const k = Math.min(1, 1440 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return await new Promise((ok) => c.toBlob((b) => ok(b), "image/jpeg", 0.88));
}

export default function Promocionar({ token, cuentas, campanas, topes, esDueno, errores, hayPagina }: {
  token: string; cuentas: CuentaPromo[]; campanas: CampanaVista[]; topes: Topes; esDueno: boolean; errores: Record<string, string>; hayPagina: boolean;
}) {
  const router = useRouter();
  const api = `/api/asistente/${token}/anuncios/campanas`;
  const [abierto, setAbierto] = useState(false);
  const [cuenta, setCuenta] = useState(cuentas.find((c) => c.ok)?.id ?? "");
  const [objetivo, setObjetivo] = useState<"trafico" | "reconocimiento">("trafico");
  const [texto, setTexto] = useState(""); const [titulo, setTitulo] = useState(""); const [url, setUrl] = useState("");
  const [diario, setDiario] = useState(100); const [dias, setDias] = useState(7);
  const [edadMin, setEdadMin] = useState(18); const [edadMax, setEdadMax] = useState(65);
  const [genero, setGenero] = useState("todos");
  const [zona, setZona] = useState<Zona>({ tipo: "pais" });
  const [radio, setRadio] = useState(25);
  const [busca, setBusca] = useState(""); const [opciones, setOpciones] = useState<{ key: string; nombre: string; tipo: "ciudad" | "region" }[]>([]);
  const [imagen, setImagen] = useState<File | null>(null);
  const [vista, setVista] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const tBusca = useRef<ReturnType<typeof setTimeout> | null>(null);

  const total = diario * dias;
  const pasa = diario > topes.diario || diario < topes.minDiario || dias > topes.dias || total > topes.porCampana;
  const activas = useMemo(() => campanas.filter((c) => c.estado === "activa").length, [campanas]);
  const msj = (codigo: string | undefined) => (codigo && errores[codigo]) || errores.fallo;

  function buscar(q: string) {
    setBusca(q);
    if (tBusca.current) clearTimeout(tBusca.current);
    if (q.trim().length < 2) { setOpciones([]); return; }
    tBusca.current = setTimeout(async () => {
      const r = await fetch(`${api}?zonas=${encodeURIComponent(q.trim())}`).catch(() => null);
      const j = r?.ok ? await r.json().catch(() => null) as { zonas?: typeof opciones } | null : null;
      setOpciones(j?.zonas ?? []);
    }, 350);
  }

  async function crear() {
    setError(null); setOk(null);
    if (!imagen) { setError(errores.imagen); return; }
    setOcupado("crear");
    const blob = await reducir(imagen);
    if (!blob) { setOcupado(null); setError(errores.imagen); return; }
    const z = zona.tipo === "ciudad" ? { ...zona, radioKm: radio } : zona;
    const f = new FormData();
    f.set("cuenta", cuenta);
    f.set("datos", JSON.stringify({ objetivo, texto, titulo, url, diario, dias, zona: z, edadMin, edadMax, genero }));
    f.set("imagen", blob, "anuncio.jpg");
    const r = await fetch(api, { method: "POST", body: f }).catch(() => null);
    const j = r ? await r.json().catch(() => null) as { error?: string } | null : null;
    setOcupado(null);
    if (!r?.ok) { setError(msj(j?.error)); return; }
    setOk("Listo: tu anuncio quedó preparado en pausa. Revísalo abajo y enciéndelo cuando quieras.");
    setAbierto(false); setTexto(""); setTitulo(""); setImagen(null); setVista(null);
    router.refresh();
  }

  async function accion(accion: string, id?: string) {
    setError(null); setOk(null);
    let confirmacion: string | undefined;
    if (accion === "encender") {
      const c = campanas.find((x) => x.id === id);
      const r = window.prompt(`${c?.resumen ?? ""}\n\nMeta cobrará a tu tarjeta hasta ese monto. Escribe ANUNCIAR para encenderlo.`);
      if (r == null) return;
      confirmacion = r;
    }
    if (accion === "descartar" && !window.confirm("¿Descartar este anuncio? Se borra en Meta.")) return;
    if (accion === "pausar_todo" && !window.confirm("¿Pausar todos tus anuncios ahora?")) return;
    setOcupado(id ?? accion);
    const r = await fetch(api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion, id, confirmacion }) }).catch(() => null);
    const j = r ? await r.json().catch(() => null) as { error?: string } | null : null;
    setOcupado(null);
    if (!r?.ok) { setError(msj(j?.error)); router.refresh(); return; }
    setOk(accion === "encender" ? "Encendido. Meta revisa el anuncio antes de mostrarlo (suele tardar unos minutos)." : accion === "descartar" ? "Descartado." : "Pausado.");
    router.refresh();
  }

  const listas = cuentas.filter((c) => c.ok);
  return <section className="space-y-3 rounded-xl border border-white/10 p-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 className="font-semibold">🚀 Promocionar en Facebook e Instagram</h2>
        <p className="text-xs text-zinc-400">Se prepara en pausa en tu cuenta de Meta. Nada se gasta hasta que tú escribes ANUNCIAR. Tope de tu plan: {mxn(topes.diario)} diarios, {mxn(topes.porCampana)} por campaña, {topes.dias} días y {topes.activas} activas.</p>
      </div>
      {activas > 0 && <button type="button" onClick={() => accion("pausar_todo")} disabled={!!ocupado} className="rounded-lg border border-red-400/50 px-3 py-1.5 text-xs font-semibold text-red-300">⏸ Pausar todos</button>}
    </div>

    {ok && <p className="text-xs text-emerald-300" role="status">{ok}</p>}
    {error && <p className="text-xs text-red-400" role="alert">{error}</p>}

    {!listas.length ? <p className="text-xs text-zinc-400">{cuentas.length ? `Tu cuenta publicitaria no está lista: ${cuentas[0].motivo ?? "revísala en Meta"}.` : "Primero conecta tu cuenta publicitaria en «Tus cuentas» → Anuncios."} <a href={`/asistente/${token}/conexiones#anuncios`} className="underline">Ir a Tus cuentas</a></p>
      : !hayPagina ? <p className="text-xs text-zinc-400">{errores.pagina} <a href={`/asistente/${token}/conexiones`} className="underline">Ir a Tus cuentas</a></p>
      : !esDueno ? <p className="text-xs text-zinc-500">Solo el dueño prepara y enciende anuncios. Tú puedes pausarlos.</p>
      : !abierto ? <button type="button" onClick={() => setAbierto(true)} className={boton}>Preparar un anuncio</button>
      : <div className="grid gap-3 sm:grid-cols-2">
        {listas.length > 1 && <label className="text-xs sm:col-span-2">Cuenta<select value={cuenta} onChange={(e) => setCuenta(e.target.value)} className={`${campo} mt-1`}>{listas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>}
        <fieldset className="text-xs sm:col-span-2"><legend className="mb-1">¿Qué quieres lograr?</legend>
          <div className="flex flex-wrap gap-2">{([["trafico", "Visitas a tu página"], ["reconocimiento", "Que más gente te conozca"]] as const).map(([v, t]) =>
            <button key={v} type="button" onClick={() => setObjetivo(v)} className={`rounded-lg border px-3 py-1.5 ${objetivo === v ? "border-[#c4a882] text-[#c4a882]" : "border-white/15"}`}>{t}</button>)}</div>
        </fieldset>
        <label className="text-xs sm:col-span-2">Imagen (JPG, PNG o WEBP)
          <input type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block text-xs" onChange={(e) => { const f = e.target.files?.[0] ?? null; setImagen(f); setVista(f ? URL.createObjectURL(f) : null); }} />
          {vista && <img src={vista} alt="" className="mt-2 max-h-40 rounded-lg" />}
        </label>
        <label className="text-xs sm:col-span-2">Texto del anuncio<textarea value={texto} maxLength={600} rows={3} onChange={(e) => setTexto(e.target.value)} className={`${campo} mt-1`} placeholder="Pan recién hecho todos los días. Pide por WhatsApp o visítanos." /></label>
        <label className="text-xs">Título (opcional)<input value={titulo} maxLength={40} onChange={(e) => setTitulo(e.target.value)} className={`${campo} mt-1`} /></label>
        <label className="text-xs">Tu página {objetivo === "trafico" ? "" : "(opcional)"}<input value={url} type="url" inputMode="url" onChange={(e) => setUrl(e.target.value)} className={`${campo} mt-1`} placeholder="https://" /></label>
        <label className="text-xs">Por día (MXN)<input type="number" min={topes.minDiario} max={topes.diario} value={diario} onChange={(e) => setDiario(Math.floor(Number(e.target.value) || 0))} className={`${campo} mt-1`} /></label>
        <label className="text-xs">Días<input type="number" min={1} max={topes.dias} value={dias} onChange={(e) => setDias(Math.floor(Number(e.target.value) || 0))} className={`${campo} mt-1`} /></label>
        <div className="text-xs sm:col-span-2">Dónde
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => { setZona({ tipo: "pais" }); setBusca(""); setOpciones([]); }} className={`rounded-lg border px-3 py-1.5 ${zona.tipo === "pais" ? "border-[#c4a882] text-[#c4a882]" : "border-white/15"}`}>Todo México</button>
            {zona.tipo !== "pais" && <span className="rounded-lg border border-[#c4a882] px-3 py-1.5 text-[#c4a882]">{zona.nombre}</span>}
            <input value={busca} onChange={(e) => buscar(e.target.value)} placeholder="Busca tu ciudad o estado" className={`${campo} max-w-xs`} />
          </div>
          {opciones.length > 0 && <ul className="mt-1 max-w-sm rounded-lg border border-white/10">{opciones.map((o) => <li key={o.key}>
            <button type="button" className="w-full px-3 py-1.5 text-left hover:bg-white/5" onClick={() => { setZona({ tipo: o.tipo, key: o.key, nombre: o.nombre }); setOpciones([]); setBusca(""); }}>{o.nombre} <span className="text-zinc-500">· {o.tipo === "ciudad" ? "ciudad" : "estado"}</span></button>
          </li>)}</ul>}
          {zona.tipo === "ciudad" && <label className="mt-2 block">Alrededor de {radio} km<input type="range" min={10} max={80} step={5} value={radio} onChange={(e) => setRadio(Number(e.target.value))} className="block w-full max-w-xs" /></label>}
        </div>
        <label className="text-xs">Edad desde<input type="number" min={18} max={65} value={edadMin} onChange={(e) => setEdadMin(Number(e.target.value))} className={`${campo} mt-1`} /></label>
        <label className="text-xs">hasta<input type="number" min={18} max={65} value={edadMax} onChange={(e) => setEdadMax(Number(e.target.value))} className={`${campo} mt-1`} /></label>
        <label className="text-xs">A quién<select value={genero} onChange={(e) => setGenero(e.target.value)} className={`${campo} mt-1`}><option value="todos">Todos</option><option value="mujeres">Mujeres</option><option value="hombres">Hombres</option></select></label>
        <div className="rounded-lg bg-white/5 p-3 text-sm sm:col-span-2">
          <p><b>{mxn(diario)}</b> diarios × <b>{dias}</b> {dias === 1 ? "día" : "días"} = <b className="text-[#c4a882]">{mxn(total)} máximo</b></p>
          {pasa && <p className="mt-1 text-xs text-amber-300">{errores.diario} {total > topes.porCampana ? errores.total : ""}</p>}
        </div>
        <div className="flex gap-2 sm:col-span-2">
          <button type="button" onClick={crear} disabled={!!ocupado || pasa || !texto.trim() || !imagen} className={boton}>{ocupado === "crear" ? "Preparando…" : "Preparar en pausa"}</button>
          <button type="button" onClick={() => setAbierto(false)} className={secundario}>Cancelar</button>
        </div>
      </div>}

    {campanas.length > 0 && <ul className="space-y-2">{campanas.map((c) => <li key={c.id} className="rounded-lg bg-white/5 p-3 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{c.nombre}</p>
          <p className="text-zinc-400">{c.objetivo} · {c.zona ?? "Todo México"} · {c.resumen}</p>
          {(c.gasto || c.impresiones != null) && <p className="text-zinc-400">Gastado {c.gasto ?? "$0"} · {(c.impresiones ?? 0).toLocaleString("es-MX")} impresiones · {(c.clics ?? 0).toLocaleString("es-MX")} clics{c.fin ? ` · termina ${c.fin}` : ""}</p>}
          {c.error && <p className="text-amber-300">Error de Meta ({c.error}). {c.estado === "error" ? "Descártalo y prepara otro." : ""}</p>}
        </div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 ${c.estado === "activa" ? "bg-emerald-500/15 text-emerald-300" : c.estado === "rechazada" || c.estado === "error" ? "bg-red-500/15 text-red-300" : "bg-white/10 text-zinc-300"}`}>{c.estadoTxt}</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {esDueno && (c.estado === "en_pausa" || c.estado === "pausada") && <button type="button" disabled={!!ocupado} onClick={() => accion("encender", c.id)} className={boton}>{c.estado === "pausada" ? "Reanudar" : "Encender"}</button>}
        {c.estado === "activa" && <button type="button" disabled={!!ocupado} onClick={() => accion("pausar", c.id)} className={secundario}>⏸ Pausar</button>}
        {esDueno && ["en_pausa", "pausada", "error", "rechazada", "terminada"].includes(c.estado) && <button type="button" disabled={!!ocupado} onClick={() => accion("descartar", c.id)} className={`${secundario} text-zinc-400`}>Descartar</button>}
      </div>
    </li>)}</ul>}
  </section>;
}

/** Botón de pánico suelto (cuando el módulo ya no está encendido pero algo sigue activo en Meta). */
export function PausarTodo({ token, n }: { token: string; n: number }) {
  const router = useRouter();
  const [estado, setEstado] = useState<"" | "ocupado" | "ok" | "error">("");
  async function pausar() {
    if (!window.confirm("¿Pausar todos tus anuncios ahora?")) return;
    setEstado("ocupado");
    const r = await fetch(`/api/asistente/${token}/anuncios/campanas`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accion: "pausar_todo" }) }).catch(() => null);
    setEstado(r?.ok ? "ok" : "error");
    router.refresh();
  }
  return <div className="mb-4 rounded-xl border border-red-400/40 p-4 text-sm">
    <p>Tienes {n} {n === 1 ? "anuncio encendido" : "anuncios encendidos"} en Meta desde Nasus.</p>
    <button type="button" onClick={pausar} disabled={estado === "ocupado"} className="mt-2 rounded-lg border border-red-400/50 px-3 py-1.5 text-xs font-semibold text-red-300">⏸ Pausar todos</button>
    {estado === "ok" && <p className="mt-2 text-xs text-emerald-300">Pausados.</p>}
    {estado === "error" && <p className="mt-2 text-xs text-red-400">No se pudieron pausar todos. Intenta de nuevo o páusalos en Meta.</p>}
  </div>;
}
