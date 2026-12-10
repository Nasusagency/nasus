import { esFormClave } from "@/lib/asistente/leads";
import { espacioPorFormClave, espacioRecibe, siteUrl } from "@/lib/asistente/leads-store";

export const dynamic = "force-dynamic";

/**
 * Botón «Contáctanos» para la página del negocio: una sola línea que se pega en su sitio
 * (`<script src="https://nasus.mx/api/f/<clave>/boton" async></script>`). Dibuja un botón flotante que
 * abre el formulario del negocio (/f/<clave>) en otra pestaña: cada contacto cae en su tablero.
 * No lee ni manda nada de la página donde vive, no pone cookies y no carga nada más.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ clave: string }> }) {
  const { clave } = await params;
  const vacio = () => new Response("/* sin formulario */", { status: 404, headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "public, max-age=300" } });
  if (!esFormClave(clave)) return vacio();
  const espacio = await espacioPorFormClave(clave).catch(() => null);
  if (!espacio || !espacioRecibe(espacio)) return vacio();
  const destino = JSON.stringify(`${siteUrl()}/f/${clave}`);
  const js = `(function(){if(window.__nasusBoton)return;window.__nasusBoton=1;
var a=document.createElement("a");a.href=${destino};a.target="_blank";a.rel="noopener";a.textContent="\\uD83D\\uDCAC Contáctanos";
a.setAttribute("aria-label","Contáctanos");
a.style.cssText="position:fixed;right:18px;bottom:18px;z-index:2147483000;background:#111;color:#fff;font:600 15px/1 system-ui,sans-serif;padding:14px 18px;border-radius:999px;box-shadow:0 6px 24px rgba(0,0,0,.25);text-decoration:none";
(document.body?document.body.appendChild(a):document.addEventListener("DOMContentLoaded",function(){document.body.appendChild(a)}));})();`;
  return new Response(js, {
    headers: {
      "content-type": "text/javascript; charset=utf-8",
      "cache-control": "public, max-age=3600",
      "access-control-allow-origin": "*",
      "x-content-type-options": "nosniff",
    },
  });
}
