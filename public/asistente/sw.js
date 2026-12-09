// Service worker de la app del tablero (Nasus Assistant). No guarda nada en caché: los datos
// del negocio siempre vienen del servidor. Solo muestra un aviso si no hay internet.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(() => new Response(
    '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sin conexión</title>' +
    '<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#050508;color:#f6f3ec;font-family:system-ui,sans-serif;text-align:center;padding:24px}button{margin-top:16px;padding:12px 20px;border:0;border-radius:10px;background:#c4a882;font-weight:600}</style></head>' +
    '<body><div><p style="color:#c4a882;letter-spacing:.2em;font-size:12px">NASUS ASSISTANT</p><h1 style="font-size:20px">Sin conexión</h1><p style="color:#a1a1aa">Revisa tu internet. Puedes seguir registrando por WhatsApp.</p><button onclick="location.reload()">Reintentar</button></div></body></html>',
    { status: 503, headers: { "content-type": "text/html; charset=utf-8" } },
  )));
});
