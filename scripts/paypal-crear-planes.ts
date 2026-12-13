/**
 * Crea en PayPal el producto y los planes de suscripción de Nasus Assistant y imprime las variables PAYPAL_PLAN_*
 * para pegarlas en Vercel. Se corre una sola vez por entorno:
 *   npm run paypal:planes            (usa PAYPAL_ENV: live por defecto, sandbox para pruebas)
 * Necesita PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET en el entorno (nunca en el repo). No imprime secretos.
 * Alternativa sin terminal: el botón de /admin/paypal (misma lógica, con las variables de Vercel).
 */
import { crearPlanesPaypal } from "../lib/asistente/paypal-planes";

const id = process.env.PAYPAL_CLIENT_ID?.trim(), secreto = process.env.PAYPAL_CLIENT_SECRET?.trim();
if (!id || !secreto) { console.error("Faltan PAYPAL_CLIENT_ID y PAYPAL_CLIENT_SECRET en el entorno."); process.exit(1); }

crearPlanesPaypal({ id, secreto, sandbox: process.env.PAYPAL_ENV === "sandbox", precioBasica: Number(process.env.ASISTENTE_PRECIO_MXN) })
  .then((planes) => {
    for (const p of planes) console.log(`${p.variable}=${p.id}`);
    console.log("\nPega estas variables en Vercel y agrega PAYPAL_WEBHOOK_ID (webhook https://nasus.mx/api/payments/paypal/webhook con los eventos BILLING.SUBSCRIPTION.*).");
  })
  .catch((e) => { console.error(e instanceof Error ? e.message : "error"); process.exit(1); });
