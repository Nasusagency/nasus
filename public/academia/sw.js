// Avisos de «La semana» (Academia de Nasus). No guarda páginas ni datos: solo enseña el aviso y abre la partida al tocarlo.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

const ICONO = { jefe: "/academia/don-ruben.png" }, CHICO = "/academia/insignia.png";
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const cuenta = async () => { try { const n = (await self.registration.getNotifications()).length; await (n ? self.navigator.setAppBadge?.(n) : self.navigator.clearAppBadge?.()); } catch { /* no todos los celulares ponen el número */ } };

async function enseña(d) {
  const k = String(d.k || ""), tag = String(d.g || "academia"), llama = k === "llamada", tarde = d.v && Date.now() > d.v;
  let titulo = String(d.t || "La semana").slice(0, 80), cuerpo = String(d.c || "Entra a ver qué pasó.").slice(0, 300), antes = [];
  if (llama && tarde) { titulo = titulo.replace(" te está llamando", " te marcó"); cuerpo = "Toca para regresarle la llamada."; }
  if (k === "jefe") {
    // Don Rubén no manda muchos avisos sueltos: se le van juntando en uno, como en un chat.
    antes = ((await self.registration.getNotifications({ tag })).at(-1)?.data?.antes ?? []).slice(-3);
    if (antes.length) titulo = `${titulo} · ${antes.length + 1} mensajes`;
    antes = [...antes, cuerpo]; cuerpo = antes.join("\n");
  }
  const o = { body: cuerpo, tag, renotify: true, icon: ICONO[k] || "/academia/icono-192.png", badge: CHICO, lang: "es-MX", timestamp: Date.now(), data: { u: String(d.u || "/academia"), k, antes } };
  if (llama && !tarde) { o.requireInteraction = true; o.vibrate = [400, 200, 400, 200, 400, 200, 400]; } else if (k !== "jefe") o.vibrate = [80, 60, 80];
  await self.registration.showNotification(titulo, o); await cuenta();
  if (!llama || tarde) return;
  // Si nadie contestó, que no se quede diciendo que le están llamando.
  await espera(Math.min(60_000, Math.max(0, d.v - Date.now())));
  if ((await self.registration.getNotifications({ tag })).length) await self.registration.showNotification(titulo.replace(" te está llamando", " te marcó"), { ...o, body: "Toca para regresarle la llamada.", renotify: false, requireInteraction: false, silent: true, vibrate: undefined });
}
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data?.json() ?? {}; } catch { /* sin texto: se enseña el de siempre */ }
  e.waitUntil(enseña(d));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  // Solo se abren páginas de la academia, venga lo que venga en el aviso.
  const u = new URL(e.notification.data?.u || "/academia", self.location.origin), va = u.origin === self.location.origin && u.pathname.startsWith("/academia") ? u.pathname : "/academia";
  e.waitUntil((async () => {
    await cuenta();
    const w = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).find((c) => new URL(c.url).pathname === va);
    if (w) await w.focus(); else await self.clients.openWindow(va);
  })());
});
