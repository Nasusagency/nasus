import type { Metadata } from "next";
import Link from "next/link";
import Demo from "./Demo";

export const metadata: Metadata = {
  title: "Nasus Assistant · Tu inventario por WhatsApp",
  description: "Escríbele a tu asistente lo que entra y lo que sale. Lo anota, te dice cuánto queda y quién te debe. Prueba gratis 5 días.",
  robots: { index: false, follow: false },
};

const WA = "https://wa.me/523329621602?text=demo%20inventario";
const display = "font-[family-name:var(--font-display)]";
const marca = (color: string, texto: string) => <span className={`${color} px-2 text-[#0d0d14] [box-decoration-break:clone]`}>{texto}</span>;

const PILARES = [
  ["Sin app nueva", "Tu equipo ya usa WhatsApp. Escriben como hablan: «salieron 3 cajas a Don Juan, fiado $450»."],
  ["Se acuerda de todo", "Cada entrada, salida y cobro queda registrado. Nada se pierde en una libreta o en un chat."],
  ["Tu Excel, siempre", "Descarga tu inventario y lo que te deben cuando quieras, en un clic."],
  ["Tu equipo adentro", "Tú y quien tú quieras agregar. Si algo queda mal, escribes DESHACER."],
];

const PLANES = [
  ["Básica", "WhatsApp + Excel", ["Entradas, salidas y cobros por chat", "Inventario y «quién me debe»", "Tú y una persona más", "Excel descargable"]],
  ["Pro", "Con tu CRM", ["Todo lo de Básica", "Prospectos que te escriben y ficha de cada cliente", "Pedidos, hasta 6 personas", "La IA revisa tu Excel con reglas claras"]],
  ["Pro Max", "El paquete completo de Nasus", ["Todo lo de Pro", "Cotizador, llamadas y correos", "Anuncios hasta cliente nuevo", "Conexión con los sistemas que ya usas"]],
] as const;

export default function Asistente() {
  return (
    <main className="min-h-screen bg-[#f6f3ec] text-[#0d0d14]">
      <header className="sticky top-0 z-10 border-b border-[#0d0d14]/10 bg-[#f6f3ec]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
          <span className={`${display} text-sm font-bold tracking-[.2em]`}>NASUS ASSISTANT</span>
          <a href={WA} className="rounded-lg bg-[#0d0d14] px-4 py-2 text-xs font-semibold text-[#f6f3ec]">Probar 5 días gratis</a>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 pb-16 pt-12 sm:pt-16">
        <p className="mb-4 text-xs uppercase tracking-[.2em] text-[#94702f]">Para distribuidores y negocios con almacén</p>
        <h1 className={`${display} max-w-4xl text-[clamp(2.4rem,7vw,5rem)] font-bold leading-[1.05]`}>
          Tu inventario,<br />{marca("bg-[#00f2ff]", "por WhatsApp.")}
        </h1>
        <p className="mt-6 max-w-2xl text-base leading-relaxed text-zinc-700 sm:text-lg">
          Escríbele lo que entra y lo que sale, como a un empleado. Lo anota, te dice cuánto queda y quién te debe. Sin app nueva y sin capturar nada.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href={WA} className="rounded-lg bg-[#0d0d14] px-6 py-3 text-sm font-semibold text-[#f6f3ec]">Probar 5 días gratis</a>
          <a href="#demo" className="rounded-lg border border-[#0d0d14] px-6 py-3 text-sm font-semibold">Probar aquí mismo</a>
        </div>
        <div id="demo" className="mt-12 scroll-mt-20"><Demo /></div>
      </section>

      <section className="border-y border-[#0d0d14]/10 bg-white">
        <div className="mx-auto grid max-w-6xl gap-px bg-[#0d0d14]/10 sm:grid-cols-2 lg:grid-cols-4">
          {PILARES.map(([titulo, texto], i) => (
            <div key={titulo} className="bg-white p-6">
              <p className="mb-3 font-mono text-xs text-[#94702f]">0{i + 1}</p>
              <h2 className={`${display} mb-2 text-xl font-bold`}>{titulo}</h2>
              <p className="text-sm leading-relaxed text-zinc-600">{texto}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <p className={`${display} text-[clamp(1.8rem,5vw,3.5rem)] font-bold leading-[1.15]`}>
          Cada entrada <span className="text-[#007f89]">anotada.</span><br />
          Cada salida <span className="text-[#94702f]">registrada.</span><br />
          Cada cobro <span className="text-[#007f89]">recordado.</span>
        </p>
        <p className="mt-6 max-w-xl text-zinc-600">Eso es llevar el inventario. Lo demás es tiempo que no tienes.</p>
      </section>

      <section className="border-t border-[#0d0d14]/10 bg-[#0d0d14] text-[#f6f3ec]">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <h2 className={`${display} mb-10 text-3xl font-bold`}>Empezar toma 3 minutos</h2>
          <ol className="grid gap-6 sm:grid-cols-3">
            {[
              ["1. Escríbenos", "Manda «demo inventario» a nuestro WhatsApp."],
              ["2. Cuéntanos de tu negocio", "Dos preguntas: cómo se llama y qué quieres registrar."],
              ["3. Registra", "5 días y hasta 50 movimientos gratis. Al terminar, tú decides."],
            ].map(([t, d]) => <li key={t} className="rounded-xl border border-white/15 p-5"><h3 className={`${display} mb-2 text-lg font-bold text-[#c4a882]`}>{t}</h3><p className="text-sm text-zinc-300">{d}</p></li>)}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <h2 className={`${display} mb-2 text-3xl font-bold`}>Crece contigo</h2>
        <p className="mb-10 max-w-xl text-zinc-600">Empiezas con lo básico. Si tu negocio lo pide, sumas CRM e integraciones. Al terminar tu prueba te escribimos y vemos qué plan te conviene.</p>
        <div className="grid gap-4 md:grid-cols-3">
          {PLANES.map(([nombre, lema, lista]) => (
            <article key={nombre} className="rounded-2xl border border-[#0d0d14]/15 bg-white p-6">
              <h3 className={`${display} text-2xl font-bold`}>{nombre}</h3>
              <p className="mb-4 text-xs uppercase tracking-widest text-[#94702f]">{lema}</p>
              <ul className="space-y-2 text-sm text-zinc-700">{lista.map((x) => <li key={x} className="flex gap-2"><span className="text-[#007f89]">✓</span>{x}</li>)}</ul>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-[#c4a882]">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-5 px-5 py-14 sm:flex-row sm:items-center sm:justify-between">
          <h2 className={`${display} max-w-xl text-3xl font-bold`}>Pruébalo 5 días con tu WhatsApp.</h2>
          <a href={WA} className="rounded-lg bg-[#0d0d14] px-6 py-3 text-sm font-semibold text-[#f6f3ec]">Empezar gratis</a>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-8 text-xs text-zinc-500">
        <span>Nasus Agency · Soluciones tecnológicas artesanales</span>
        <span className="flex gap-4"><Link href="/privacidad" className="underline">Privacidad</Link><a href="https://nasus.mx" className="underline">nasus.mx</a></span>
      </footer>
    </main>
  );
}
