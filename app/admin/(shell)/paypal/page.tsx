/** Crear los planes de PayPal una sola vez (usa las variables de Vercel; no muestra credenciales). */
export default function PaypalPage() {
  const sandbox = process.env.PAYPAL_ENV === "sandbox";
  const listo = Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);
  return (
    <div className="mx-auto max-w-xl space-y-4 p-6 font-mono text-sm text-zinc-300">
      <h1 className="text-lg font-semibold text-zinc-950">PayPal · crear planes</h1>
      <p>Entorno: <b>{sandbox ? "Sandbox (pruebas)" : "Live (real)"}</b> · Llaves en Vercel: <b>{listo ? "sí" : "faltan"}</b></p>
      <p>Crea el producto y los 4 planes (5 días gratis, cobro mensual en MXN) y te muestra los ids para pegarlos en Vercel. Repetirlo es seguro: devuelve los mismos.</p>
      <form method="POST" action="/api/admin/paypal/planes">
        <button disabled={!listo} className="ad-btn ad-btn-primary ad-btn-md">Crear planes</button>
      </form>
    </div>
  );
}
