import { vozPorClave } from "@/lib/asistente/voz-sitio-store";
import { esFormClave } from "@/lib/asistente/leads";
import { after } from "next/server";
import { dominioDe } from "@/lib/asistente/leads";
import { anotarBoton, espacioPorFormClave, espacioRecibe, siteUrl } from "@/lib/asistente/leads-store";

export const dynamic = "force-dynamic";

/**
 * Botón «Contáctanos» para la página del negocio: una sola línea que se pega en su sitio
 * (`<script src="https://nasus.mx/api/f/<clave>/boton" async></script>`). Dibuja un botón flotante que
 * abre el formulario del negocio (/f/<clave>) en otra pestaña: cada contacto cae en su tablero.
 * No lee ni manda nada de la página donde vive, no pone cookies y no carga nada más. Del navegador solo se
 * usa el dominio que lo pidió (Origin/Referer) para marcar la página como conectada en «Tus cuentas».
 */
export async function GET(req: Request, { params }: { params: Promise<{ clave: string }> }) {
  const { clave } = await params;
  const vacio = () => new Response("/* sin formulario */", { status: 404, headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "public, max-age=300" } });
  if (!esFormClave(clave)) return vacio();
  const espacio = await espacioPorFormClave(clave).catch(() => null);
  if (!espacio || !espacioRecibe(espacio)) return vacio();
  const dominio = dominioDe(req.headers.get("origin") ?? req.headers.get("referer"));
  after(() => anotarBoton(clave, dominio));
  const voz = await vozPorClave(clave).catch(() => null);
  const destino = JSON.stringify(`${siteUrl()}/f/${clave}`), hablar = voz ? JSON.stringify(`${siteUrl()}/f/${clave}/voz`) : "null";
  const js = `(function(){if(window.__nasusBoton)return;window.__nasusBoton=1;
var a=document.createElement("a");a.href=${destino};a.target="_blank";a.rel="noopener";a.textContent="\\uD83D\\uDCAC Contáctanos";
a.setAttribute("aria-label","Contáctanos");
a.style.cssText="position:fixed;right:18px;bottom:18px;z-index:2147483000;background:#111;color:#fff;font:600 15px/1 system-ui,sans-serif;padding:14px 18px;border-radius:999px;box-shadow:0 6px 24px rgba(0,0,0,.25);text-decoration:none";
var v=${hablar},c=[a];if(v){var b=a.cloneNode(true);b.href=v;b.textContent="\\uD83C\\uDF99\\uFE0F Pregúntale a la IA";b.setAttribute("aria-label","Hablar con el asistente de voz");b.style.bottom="72px";c.push(b)}
function p(){c.forEach(function(x){document.body.appendChild(x)})}
(document.body?p():document.addEventListener("DOMContentLoaded",p));})();`;
  return new Response(js, {
    headers: {
      "content-type": "text/javascript; charset=utf-8",
      // Sin caché compartida: así cada página que lo carga llega al servidor (máx. una vez por hora por navegador).
      "cache-control": "private, max-age=3600",
      "access-control-allow-origin": "*",
      "x-content-type-options": "nosniff",
    },
  });
}
