"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { empezar, hayPendientes, suscribir } from "./ocupado";

const TOPE_MS = 20_000; // si algo se queda colgado, el aviso no se queda para siempre

/**
 * Aviso de carga de todo el panel, en un solo lugar: lo que tocas responde al momento (ruedita en el botón) y arriba
 * corre una barra hasta que termina. Cubre los enlaces y filtros (hasta que cambia la pantalla) y todo lo que guarda
 * en /api/admin; los `refresh` y `push` los avisa `useRouter` de ./router. Un botón nuevo no necesita nada extra.
 */
export default function Carga() {
  const ruta = usePathname(), consulta = useSearchParams().toString();
  const ocupado = useSyncExternalStore(suscribir, hayPendientes, () => false);
  const tocado = useRef<{ el: HTMLElement; a: number } | null>(null);
  const navegacion = useRef<(() => void) | null>(null);

  // Llegó la pantalla nueva.
  useEffect(() => { navegacion.current?.(); navegacion.current = null; }, [ruta, consulta]);

  useEffect(() => {
    const navegar = () => {
      navegacion.current?.();
      const fin = empezar(), t = setTimeout(fin, TOPE_MS);
      navegacion.current = () => { clearTimeout(t); fin(); };
    };
    const cambia = (url: URL) => url.origin === location.origin && url.pathname.startsWith("/admin") && url.pathname + url.search !== location.pathname + location.search;

    const alTocar = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.<HTMLElement>("a[href],button");
      if (!el) return;
      tocado.current = { el, a: Date.now() };
      if (!(el instanceof HTMLAnchorElement) || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if ((el.target && el.target !== "_self") || el.hasAttribute("download")) return;
      if (cambia(new URL(el.href))) navegar();
    };
    // Filtros (<Form action="/admin/…">): si nada cambió no hay pantalla nueva que esperar.
    const alEnviar = (e: SubmitEvent) => {
      const f = e.target as HTMLFormElement;
      const accion = f.getAttribute("action");
      if (!accion?.startsWith("/admin")) return;
      const url = new URL(accion, location.origin);
      new FormData(f, e.submitter).forEach((v, k) => { if (typeof v === "string") url.searchParams.append(k, v); });
      if (cambia(url)) navegar();
    };

    // Lo que guarda: cualquier petición que no sea de lectura a la API del panel.
    const original = window.fetch;
    const vigilado: typeof fetch = (entrada, opciones) => {
      const url = typeof entrada === "string" ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
      const metodo = (opciones?.method ?? (entrada instanceof Request ? entrada.method : "GET")).toUpperCase();
      const promesa = original(entrada, opciones);
      if (metodo === "GET" || !url.replace(location.origin, "").startsWith("/api/admin/")) return promesa;
      const fin = empezar();
      promesa.then(fin, fin);
      return promesa;
    };
    window.fetch = vigilado;
    document.addEventListener("click", alTocar, true);
    document.addEventListener("submit", alEnviar, true);
    return () => {
      if (window.fetch === vigilado) window.fetch = original;
      document.removeEventListener("click", alTocar, true);
      document.removeEventListener("submit", alEnviar, true);
      navegacion.current?.();
    };
  }, []);

  // Marca lo que se tocó mientras se espera (los botones y chips llevan ruedita; un enlace o una tarjeta solo se atenúa).
  useEffect(() => {
    const t = tocado.current;
    if (!ocupado || !t || Date.now() - t.a > 1500 || !t.el.isConnected) return;
    t.el.dataset.cargando = "";
    // Entre guardar y traer lo nuevo hay un instante libre: sigue siendo el mismo toque.
    return () => { delete t.el.dataset.cargando; t.a = Date.now(); };
  }, [ocupado]);

  return <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-0 z-[60]">
    {ocupado && <div className="ad-barra"><span className="sr-only">Cargando…</span></div>}
  </div>;
}
