import type { Metadata } from "next";
import Link from "next/link";
import Escena, { PasoAnimado } from "@/app/_ui/Escena";
import { WHATSAPP_PHRASES } from "@/lib/acquisition/whatsapp-phrases";
import { funcionesListas } from "@/lib/asistente/disponibilidad";
import { ESCENA_PLAN } from "@/lib/asistente/escenas";
import { WA_ASISTENTE_NUMERO, enlaceWhatsappAlta } from "@/lib/asistente/giro";
import { PLANES, PRECIO_BASICA_DEFAULT, PRECIO_PRO, PRECIO_PROMAX, conFunciones, mxn, precioBasicaHoy, promocionVigente, type PlanId } from "@/lib/asistente/planes";
import { precioMensual } from "@/lib/asistente/suscripcion";

const TITLE = "CRM para WhatsApp con IA en México | Nasus Assistant";
const DESCRIPTION = "Lleva clientes, ventas, cobros e inventario escribiendo por WhatsApp. CRM con IA para negocios en México, con tablero y Excel. Pruébalo 5 días gratis.";
const RUTA = "/crm-para-whatsapp";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: RUTA },
};

export const revalidate = 3600;

const display = "font-[family-name:var(--font-display)]";
const cta = "mi-cta mi-press inline-flex min-h-12 items-center justify-center rounded-xl bg-[#0d0d14] px-6 py-3 text-center text-sm font-bold text-[#f6f3ec] shadow-[4px_4px_0_#00f2ff] [--mi-brillo:rgba(0,242,255,0.35)]";

const PASOS = [
  { dibujo: "chat", titulo: "Le escribes como hablas", texto: "«Le vendí 3 cajas de mango a Lupita, me debe 900». También entiende notas de voz y fotos de tus notas." },
  { dibujo: "personas", titulo: "Se registra solo", texto: "Baja el inventario, se anota la venta y queda claro cuánto te debe cada cliente. Nadie captura nada en otro sistema." },
  { dibujo: "grafica", titulo: "Preguntas o abres tu tablero", texto: "«¿Quién me debe?», «¿qué me falta?». Y todo está en tu tablero, para descargar en Excel o PDF." },
] as const;

/** Solo casos de uso que el producto ya cubre (ver PLANES); son ejemplos, no clientes. */
const NEGOCIOS = [
  { titulo: "Tiendas y abarrotes", texto: "Entradas, ventas, fiado y lo que se está acabando." },
  { titulo: "Mayoreo y distribución", texto: "Quién compra qué, cuánto debe y qué pedirle a cada proveedor." },
  { titulo: "Negocios con apartados", texto: "Anticipos, fecha de entrega y corte del día." },
  { titulo: "Servicios con citas", texto: "Recordatorios de citas y cobros que te llegan por WhatsApp." },
];

export default async function CrmParaWhatsapp() {
  const listas = await funcionesListas();
  const numeroPropio = listas.has("wa_propio");
  const promo = promocionVigente();
  const precios: Record<PlanId, number> = { basica: precioBasicaHoy(precioMensual() ?? PRECIO_BASICA_DEFAULT), pro: PRECIO_PRO, promax: PRECIO_PROMAX };

  const PREGUNTAS = [
    { p: "¿Qué es un CRM para WhatsApp?", r: "Es un sistema que guarda quiénes son tus clientes, qué te compran y qué está pendiente con cada uno, a partir de lo que pasa en WhatsApp. En Nasus Assistant además se llevan el inventario, los cobros y los recordatorios." },
    { p: "¿Cuánto cuesta un CRM para WhatsApp en México?", r: `Nasus Assistant cuesta ${mxn(precios.basica)} al mes en Básica${promo ? ` (${promo.etiqueta.replace(/^P/, "p")}, hasta el ${promo.hastaTexto})` : ""}, ${mxn(precios.pro)} en Pro y ${mxn(precios.promax)} en Pro Max, en pesos y con IVA incluido. La ficha de clientes y proveedores viene desde Pro.` },
    { p: "¿Contesta a mis clientes desde mi número?", r: numeroPropio
      ? "Sí, desde el plan Pro: conectas el número de tu negocio y el asistente contesta con tus productos y precios. Tú tomas la conversación cuando quieras."
      : "Todavía no en los planes: hoy tú y tu equipo le escriben al asistente y él lleva el registro. Contestar desde tu propio número llega pronto al plan Pro. Si lo necesitas ya, construimos un agente de WhatsApp a la medida y se cotiza aparte." },
    { p: "¿Tengo que instalar algo o cambiar de número?", r: "No. Le escribes a nuestro número desde el WhatsApp que ya usas, y tu tablero se abre en el navegador del celular o la computadora." },
    { p: "¿Puedo traer mi lista de Excel?", r: "Sí. Subes tu archivo de productos, compras o ventas y lo acomoda solo. También puedes descargar todo en Excel cuando quieras. La lista de clientes y proveedores se sube desde Pro." },
    { p: "¿Qué pasa si no me gusta?", r: "La prueba dura 5 días, no pide tarjeta y llega hasta 50 movimientos. Si contratas, cancelas cuando quieras por WhatsApp y sigues con tu plan hasta donde ya pagaste." },
  ];
  const esquema = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Nasus", item: "https://nasus.mx/" },
        { "@type": "ListItem", position: 2, name: "CRM para WhatsApp", item: `https://nasus.mx${RUTA}` },
      ] },
      { "@type": "FAQPage", mainEntity: PREGUNTAS.map((q) => ({ "@type": "Question", name: q.p, acceptedAnswer: { "@type": "Answer", text: q.r } })) },
    ],
  };

  return (
    <main className="min-h-dvh bg-[#f6f3ec] px-5 py-8 text-[#0d0d14] sm:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(esquema).replace(/</g, "\\u003c") }} />
      <PasoAnimado />
      <div className="mx-auto max-w-5xl">
        <nav aria-label="Principal" className="flex items-center justify-between gap-4 text-xs">
          <Link href="/" className={`${display} py-2 text-sm font-bold tracking-[.2em]`}>NASUS</Link>
          <Link href="/asistente/planes" className="py-2 font-semibold underline underline-offset-4">Ver planes</Link>
        </nav>

        <header className="mt-8 grid items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <p className="text-xs uppercase tracking-[.2em] text-[#94702f]">Nasus Assistant</p>
            <h1 className={`${display} mt-3 text-3xl font-bold leading-tight text-balance sm:text-5xl`}>CRM para WhatsApp <span className="inline-block bg-[#00f2ff] px-2">que se llena solo</span></h1>
            <p className="mt-4 leading-relaxed text-zinc-700">Le cuentas qué vendiste, a quién y quién te debe. Nasus Assistant lo registra con inteligencia artificial y te lo ordena: clientes, ventas, cobros e inventario, sin salir de WhatsApp.</p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-4">
              <a href={enlaceWhatsappAlta(null)} target="_blank" rel="noopener" data-wa="demo" data-cta-location="asistente_crm" className={cta}>Probar gratis en WhatsApp</a>
              <span className="text-sm text-zinc-700">Desde <b>{mxn(precios.basica)}</b> al mes</span>
            </div>
            <p className="mt-4 text-xs text-zinc-600">5 días de prueba. Se abre WhatsApp con el mensaje listo, sin tarjeta.</p>
          </div>
          <figure className="rounded-3xl bg-[#0d0d14] p-4 text-sm text-[#f6f3ec] sm:p-5">
            <div className="space-y-2.5">
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-[#144d37] px-3.5 py-2.5">Le vendí 3 cajas de mango a Lupita en 900, me los debe</p>
              <p className="w-fit max-w-[85%] rounded-2xl rounded-bl-sm bg-zinc-800 px-3.5 py-2.5">Listo ✅ Venta a Lupita: 3 cajas de mango, $900 a deber. Te quedan 12 cajas.</p>
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-[#144d37] px-3.5 py-2.5">¿Quién me debe?</p>
              <p className="w-fit max-w-[85%] rounded-2xl rounded-bl-sm bg-zinc-800 px-3.5 py-2.5">Lupita $900 y Don Juan $1,250. En total te deben $2,150.</p>
            </div>
            <figcaption className="mt-3 text-xs text-zinc-400">Conversación de ejemplo.</figcaption>
          </figure>
        </header>

        <section className="mt-16">
          <h2 className={`${display} text-2xl font-bold sm:text-3xl`}>Cómo funciona</h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-3">
            {PASOS.map((p) => <div key={p.titulo} className="blog-entra group">
              <Escena dibujo={p.dibujo} clave={`crm-${p.dibujo}`} className="aspect-[2/1] rounded-2xl sm:aspect-video" />
              <h3 className={`${display} mt-4 text-xl font-bold`}>{p.titulo}</h3>
              <p className="mt-1 text-sm leading-6 text-zinc-700">{p.texto}</p>
            </div>)}
          </div>
        </section>

        <section className="mt-16">
          <h2 className={`${display} text-2xl font-bold sm:text-3xl`}>¿Cuál necesitas?</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-700">A dos cosas distintas les dicen «CRM para WhatsApp». Te decimos cuál es cuál antes de que pagues.</p>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="flex flex-col rounded-3xl bg-white p-6">
              <h3 className={`${display} text-xl font-bold`}>Llevar mi negocio desde WhatsApp</h3>
              <p className="mt-2 text-sm leading-6 text-zinc-700">Tú y tu equipo le escriben al asistente, y él lleva clientes, ventas, cobros e inventario. Es Nasus Assistant: empiezas hoy, tú solo.</p>
              <div className="flex-1" />
              <Link href="/asistente" className="mi-press mt-5 inline-grid min-h-11 place-items-center rounded-xl border border-[#0d0d14]/30 px-4 text-sm font-semibold">Ver cómo quedaría en mi negocio</Link>
            </div>
            <div className="flex flex-col rounded-3xl bg-white p-6">
              <h3 className={`${display} text-xl font-bold`}>Que la IA atienda a mis clientes</h3>
              <p className="mt-2 text-sm leading-6 text-zinc-700">{numeroPropio
                ? "Conectas el número de tu negocio y el asistente contesta con tus productos y precios. Viene desde Pro. Si necesitas algo más específico, construimos un agente a la medida."
                : "Un agente en el número de tu empresa que contesta, califica prospectos y le pasa la conversación a una persona. Hoy lo construimos a la medida y se cotiza según el alcance; también llega pronto al plan Pro."}</p>
              <div className="flex-1" />
              <a href={`https://wa.me/${WA_ASISTENTE_NUMERO}?text=${encodeURIComponent(WHATSAPP_PHRASES.crm_agente)}`} target="_blank" rel="noopener" data-wa="comercial" data-cta-location="crm_agente" className="mi-press mt-5 inline-grid min-h-11 place-items-center rounded-xl border border-[#0d0d14]/30 px-4 text-sm font-semibold">Cotizar un agente</a>
            </div>
          </div>
        </section>

        <section className="mt-16">
          <h2 className={`${display} text-2xl font-bold sm:text-3xl`}>Para qué negocios sirve</h2>
          <dl className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {NEGOCIOS.map((n) => <div key={n.titulo} className="border-t border-[#0d0d14]/15 pt-3"><dt className="font-bold">{n.titulo}</dt><dd className="mt-1 text-sm text-zinc-700">{n.texto}</dd></div>)}
          </dl>
        </section>

        <section className="mt-16">
          <h2 className={`${display} text-2xl font-bold sm:text-3xl`}>Precios en pesos</h2>
          <p className="mt-2 text-sm text-zinc-700">Al mes, IVA incluido.{promo && <> Básica está en <b>{promo.etiqueta.replace(/^P/, "p")}</b> hasta el {promo.hastaTexto}.</>}</p>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {PLANES.map((p) => <article key={p.id} className="blog-entra group flex flex-col rounded-3xl bg-white p-5">
              <Escena dibujo={ESCENA_PLAN[p.id]} clave={`plan-${p.id}`} className="-mx-2 -mt-2 mb-5 aspect-[2/1] rounded-2xl" />
              <h3 className={`${display} text-xl font-bold`}>{p.nombre}</h3>
              <p className="mt-1"><span className="text-3xl font-bold">{mxn(precios[p.id])}</span> <span className="text-xs text-zinc-600">al mes</span></p>
              <p className="mt-1 text-xs text-zinc-600">{p.para} · {p.personas}</p>
              <ul className="mt-4 space-y-2 text-sm text-zinc-800">{p.resumen.map((r) => <li key={r}>✓ {r}</li>)}
                {p.id === "pro" && <li>✓ {conFunciones(p, listas).bloques[0].items[2]}</li>}</ul>
            </article>)}
          </div>
          <Link href="/asistente/planes" className="mt-5 inline-block py-2 text-sm font-semibold underline underline-offset-4">Comparar los planes a detalle</Link>
        </section>

        <section className="mt-16">
          <h2 className={`${display} text-2xl font-bold sm:text-3xl`}>Preguntas frecuentes</h2>
          <div className="mt-6 divide-y divide-[#0d0d14]/15 border-y border-[#0d0d14]/15">
            {PREGUNTAS.map((q) => <details key={q.p} className="group/faq py-1">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-2 font-bold [&::-webkit-details-marker]:hidden"><h3>{q.p}</h3><span aria-hidden="true" className="text-xl text-[#94702f] transition-transform group-open/faq:rotate-45">+</span></summary>
              <p className="max-w-3xl pb-4 text-sm leading-6 text-zinc-700">{q.r}</p>
            </details>)}
          </div>
        </section>

        <section className="mt-16 rounded-3xl bg-[#0d0d14] p-6 text-[#f6f3ec] sm:p-9">
          <h2 className={`${display} text-2xl font-bold sm:text-3xl`}>Mándale tu primera venta</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-300">Escríbele o mándale un audio y mira cómo queda registrada. Tienes 5 días para probarlo con tu negocio de verdad.</p>
          <a href={enlaceWhatsappAlta(null)} target="_blank" rel="noopener" data-wa="demo" data-cta-location="asistente_crm" className="mi-cta mi-press mt-5 inline-flex min-h-12 items-center rounded-xl bg-[#00f2ff] px-6 py-3 text-sm font-bold text-[#0d0d14]">Probar gratis en WhatsApp</a>
        </section>

        <nav aria-label="Para seguir leyendo" className="mt-10 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <Link href="/articulos/crm-con-inteligencia-artificial-para-pymes" className="py-2 underline underline-offset-4">Qué cambia con un CRM con IA</Link>
          <Link href="/articulos/como-llevar-pedidos-y-cobros-por-whatsapp" className="py-2 underline underline-offset-4">Pedidos y cobros por WhatsApp</Link>
          <Link href="/asistente/manual" className="py-2 underline underline-offset-4">Manual de Nasus Assistant</Link>
        </nav>
        <footer className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-[#0d0d14]/15 pt-5 text-xs text-zinc-600">
          <span>© Nasus · México</span>
          <a href="mailto:contacto@nasus.mx" className="underline">contacto@nasus.mx</a>
          <Link href="/privacidad" className="underline">Privacidad</Link>
          <Link href="/terminos" className="underline">Términos</Link>
        </footer>
      </div>
    </main>
  );
}
