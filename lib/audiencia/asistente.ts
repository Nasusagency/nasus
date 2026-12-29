/**
 * Recorrido de Nasus Assistant: de abrir /asistente a empezar la prueba, y en qué paso se va la gente. Puro.
 * Cuenta visitas (una pestaña abierta = una visita), no personas con nombre.
 */
import { rutaPrivada } from "./core";

export type EventoAsistente = { event_type: string; session_id: string; landing_path: string | null; source: string | null; medium: string | null; metadata: Record<string, string> | null };

export const PAGINAS: Array<{ ruta: string; nombre: string; es: (r: string) => boolean }> = [
  { ruta: "/asistente", nombre: "Entrada (cuenta tu negocio)", es: (r) => r === "/asistente" },
  { ruta: "/crm-para-whatsapp", nombre: "CRM para WhatsApp", es: (r) => r === "/crm-para-whatsapp" },
  { ruta: "/asistente/planes", nombre: "Planes y precios", es: (r) => r === "/asistente/planes" },
  { ruta: "/asistente/manual", nombre: "Manual", es: (r) => r === "/asistente/manual" },
  { ruta: "/asistente/simulador", nombre: "Cómo funciona el simulador", es: (r) => r === "/asistente/simulador" },
  { ruta: "/en", nombre: "Página en inglés", es: (r) => r === "/en" },
  { ruta: "/nasus-assistant", nombre: "Guía de Nasus Assistant", es: (r) => /^\/nasus-assistant(\/|$)/.test(r) },
];

const FUENTES: Record<string, string> = { tiktok: "TikTok", meta: "Meta", google: "Google", direct: "Directo", chatgpt: "ChatGPT", asistentes_ia: "Otros asistentes de IA", linkedin: "LinkedIn", x: "X", twitter: "X", bing: "Bing", organic: "Buscadores" };
export function llegoPor(source: string | null, medium: string | null): string {
  const f = (source ?? "").toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 40), nombre = FUENTES[f] ?? (f || "Directo");
  return /cpc|paid|ads/i.test(medium ?? "") ? `Anuncio de ${nombre}` : nombre;
}

/** Pasos que no son parte de la línea principal pero explican qué pasó. */
const OTROS: Record<string, string> = {
  giro: "Escogieron qué llevar (página anterior)", demo_mensaje: "Probaron la demo (página anterior)",
  ejemplo: "Tocaron un ejemplo", ejemplo_a_lo_mio: "Del ejemplo pasaron a lo suyo", mezcla: "Escribieron dos productos a la vez",
  estudio_visto: "Vieron el formulario del estudio", estudio_pedido: "Pidieron el estudio por correo", estudio_saltado: "Se saltaron el estudio",
  estudio_error: "Tuvieron un error al pedir el estudio", plan: "Escogieron un plan", registro_abierto: "Abrieron el registro con plan",
  registrado: "Se registraron en la página", registro_error: "Tuvieron un error al registrarse",
};

export type Paso = { id: string; nombre: string; n: number; ayuda: string };
export type Recorrido = {
  pasos: Paso[];
  fuentes: Array<{ nombre: string; abrieron: number; interactuaron: number; simularon: number; whatsapp: number }>;
  paginas: Array<{ ruta: string; nombre: string; abrieron: number; personas: number; whatsapp: number }>;
  otros: Array<[string, number]>;
};

export function resumirAsistente(eventos: EventoAsistente[], pruebas: number): Recorrido {
  const abrieron = new Map<string, string>();
  const vistas = PAGINAS.map(() => ({ a: new Set<string>(), p: new Set<string>(), w: new Set<string>() }));
  const reales = new Set<string>(), conto = new Set<string>(), resultado = new Set<string>(), asistente = new Set<string>(), wa = new Set<string>();
  const otros = new Map<string, Set<string>>();
  const publicos = eventos.filter((e) => !rutaPrivada(e.landing_path ?? "/"));
  // Quien es del equipo no manda «page_view» (AcquisitionTracker): sin esa carga, sus pasos son pruebas nuestras.
  const visitas = new Set(publicos.filter((e) => e.event_type === "page_view").map((e) => e.session_id));

  for (const e of publicos) {
    const s = e.session_id, ruta = (e.landing_path ?? "/").replace(/(.)\/$/, "$1");
    if (!visitas.has(s)) continue;
    const i = PAGINAS.findIndex((p) => p.es(ruta)), principal = i === 0;
    if (i < 0) continue;
    if (e.event_type === "page_view") { vistas[i].a.add(s); if (principal && !abrieron.has(s)) abrieron.set(s, llegoPor(e.source, e.medium)); }
    else if (e.event_type === "lectura") { vistas[i].p.add(s); if (principal) reales.add(s); }
    else if (e.event_type === "whatsapp_click") { vistas[i].w.add(s); vistas[i].p.add(s); if (principal) { wa.add(s); reales.add(s); } }
    else if (e.event_type === "asistente_paso" && principal) {
      const paso = e.metadata?.paso ?? "";
      reales.add(s); vistas[i].p.add(s);
      if (["pregunta_negocio", "ejemplo", "simulador_inicio", "simulador_fin", "mezcla", "giro", "demo_mensaje"].includes(paso)) conto.add(s);
      if (paso === "simulador_fin") resultado.add(s);
      if (paso === "vio_asistente" || paso === "vio_plan") asistente.add(s);
      if (paso === "whatsapp" || paso === "registrado") { wa.add(s); vistas[i].w.add(s); }
      if (Object.hasOwn(OTROS, paso)) { const x = otros.get(paso) ?? new Set<string>(); x.add(s); otros.set(paso, x); }
    }
  }
  // Quien llegó a un paso de adentro abrió la página, aunque su carga se haya registrado en otra.
  const cuenta = (c: Set<string>) => [...c].filter((s) => abrieron.has(s)).length;
  const fuentes = new Map<string, { abrieron: number; interactuaron: number; simularon: number; whatsapp: number }>();
  for (const [s, f] of abrieron) {
    const x = fuentes.get(f) ?? { abrieron: 0, interactuaron: 0, simularon: 0, whatsapp: 0 };
    x.abrieron++; if (reales.has(s)) x.interactuaron++; if (resultado.has(s)) x.simularon++; if (wa.has(s)) x.whatsapp++;
    fuentes.set(f, x);
  }
  return {
    pasos: [
      { id: "abrio", nombre: "Abrieron la página", n: abrieron.size, ayuda: "Incluye a quien se fue de inmediato y a robots que se hacen pasar por personas" },
      { id: "real", nombre: "Se quedaron", n: cuenta(reales), ayuda: "Estuvieron unos segundos y movieron o tocaron algo" },
      { id: "conto", nombre: "Escribieron su negocio o tocaron un ejemplo", n: cuenta(conto), ayuda: "Pasaron de la primera pantalla" },
      { id: "resultado", nombre: "Vieron qué opinaron las 100 personas", n: cuenta(resultado), ayuda: "Terminó su simulación" },
      { id: "asistente", nombre: "Vieron su asistente o los planes", n: cuenta(asistente), ayuda: "Llegaron a las últimas pantallas" },
      { id: "whatsapp", nombre: "Tocaron WhatsApp o se registraron", n: cuenta(wa), ayuda: "Pueden hacerlo desde cualquier pantalla" },
      { id: "prueba", nombre: "Empezaron la prueba", n: pruebas, ayuda: "Mandaron el mensaje. Cuenta todas las pruebas, también las que no pasaron por la página" },
    ],
    fuentes: [...fuentes].map(([nombre, x]) => ({ nombre, ...x })).sort((a, b) => b.abrieron - a.abrieron),
    paginas: PAGINAS.map((p, i) => ({ ruta: p.ruta, nombre: p.nombre, abrieron: vistas[i].a.size, personas: vistas[i].p.size, whatsapp: vistas[i].w.size })),
    otros: [...otros].map(([k, s]) => [OTROS[k], s.size] as [string, number]).sort((a, b) => b[1] - a[1]),
  };
}

/** Desde aquí se sabe quién se quedó y existe el recorrido actual: antes la página era otra (giro y demo) y no se señala fuga. */
export const SE_MIDE_DESDE = "2026-12-23";
/** Reparte los eventos por el día en que empezó cada visita: así el total es la suma de sus días. */
export function porVisita<T extends { event_type: string; session_id: string; created_at: string }>(eventos: T[], diaDe: (iso: string) => string): Map<string, T[]> {
  const inicio = new Map<string, string>(), dias = new Map<string, T[]>();
  for (const e of eventos) if (e.event_type === "page_view") { const a = inicio.get(e.session_id); if (!a || e.created_at < a) inicio.set(e.session_id, e.created_at); }
  for (const e of eventos) { const i = inicio.get(e.session_id); if (!i) continue; const d = diaDe(i), l = dias.get(d); if (l) l.push(e); else dias.set(d, [e]); }
  return dias;
}

/** Con menos visitas que esto no se señala una fuga: puede ser casualidad. */
export const MINIMO_FUGA = 10;
/** El paso donde se pierde la mayor proporción de gente. Solo compara pasos que sí van uno detrás de otro. */
export function mayorFuga(pasos: Paso[]): { de: Paso; a: Paso; seVan: number } | null {
  const linea = ["abrio", "real", "conto", "resultado"].flatMap((id) => pasos.filter((p) => p.id === id));
  let peor: { de: Paso; a: Paso; seVan: number } | null = null;
  for (let i = 1; i < linea.length; i++) {
    const de = linea[i - 1], a = linea[i];
    if (de.n < MINIMO_FUGA) break;
    const seVan = Math.round((1 - a.n / de.n) * 100);
    if (seVan > (peor?.seVan ?? 0)) peor = { de, a, seVan };
  }
  return peor;
}

/** La respuesta en una frase. La escribe el código, no la IA. */
export function recorridoEnPalabras(r: Recorrido, cuando: string): string {
  const [abrio, real, conto, , , wa, prueba] = r.pasos;
  if (!abrio.n) return `${cuando} nadie abrió la entrada de Nasus Assistant.`;
  const f = r.fuentes[0], v = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
  return `${cuando} hubo ${v(abrio.n, "visita", "visitas")}, sobre todo por ${f.nombre === "Directo" ? "enlace directo" : f.nombre}. ${v(real.n, "se quedó", "se quedaron")}, ${v(conto.n, "contó su negocio o probó un ejemplo", "contaron su negocio o probaron un ejemplo")}, ${v(wa.n, "tocó WhatsApp o se registró", "tocaron WhatsApp o se registraron")} y ${v(prueba.n, "empezó la prueba", "empezaron la prueba")}.`;
}
