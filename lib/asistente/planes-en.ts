import { promocionVigente, type BloquePlan, type Pendiente, type PlanId } from "./planes";

/**
 * Textos en inglés de los planes (`/en`). Precios, promociones y qué función incluye cada plan salen de `planes.ts`:
 * aquí solo se traduce. `tests/ingles.test.ts` falla si en `planes.ts` se agrega, quita o mueve algo y falta aquí.
 */
export interface PlanEn { nombre: string; para: string; bloques: BloquePlan[]; proximamente: Pendiente[]; personas: string; soporte: string }

export const PLANES_EN: Record<PlanId, PlanEn> = {
  basica: {
    nombre: "Basic", para: "Run your business from WhatsApp",
    bloques: [
      { titulo: "Record", items: [
        "Sales, stock coming in and payments: type the way you talk, send a voice note or a photo of the receipt",
        "Upload your Excel file of products, purchases or sales and it sorts it out",
      ] },
      { titulo: "Get paid", items: [
        "Checkout with your products, discounts, barcode scanner and a receipt you can send on WhatsApp",
        "Layaways with a deposit, and an end-of-day total by cash, transfer and card",
      ] },
      { titulo: "Nothing slips through", items: [
        "Live stock, “what am I running out of?” and “who owes me?”",
        "Reminders: ask it to remind you to collect a payment on Friday and it messages you on WhatsApp",
        "Dashboard with Excel and PDF; custom fields you approve first (up to 5 changes a week)",
      ] },
      { titulo: "For you", items: ["You plus one more person, up to 100 products"] },
    ],
    proximamente: [
      { id: "cobro_mp", bloque: "Get paid", texto: "Take payments by Mercado Pago QR into your own account (Mexico): the sale is recorded when it is paid" },
      { id: "factura", bloque: "Get paid", texto: "Automatic Mexican tax invoices (CFDI) with your Facturama account: your customer requests one from the receipt, and the monthly global invoice goes out by itself" },
    ],
    personas: "2 people", soporte: "Assistant 24/7, and help on WhatsApp during business hours",
  },
  pro: {
    nombre: "Pro", para: "Your whole business in one place",
    bloques: [
      { titulo: "Control", items: [
        "Cost, price and margin for every product, and how much you made on what you sold",
        "Tells you what to reorder, how much and from which supplier, with minimums based on what you sell",
        "Customers and suppliers: each profile builds itself from what they buy or supply and what they owe",
      ] },
      { titulo: "Respond", items: [
        "Leads from your website: a form or button for your site and a link for your social profiles; you get a WhatsApp alert for each contact",
        "Reply to your contacts by email and send news to those who agreed to receive it",
      ] },
      { titulo: "Your team", items: [
        "Up to 6 people, each with their own access and role (manager or team), and 300 products",
        "Custom fields and tables with no weekly limit; turn each feature on or off",
      ] },
      { titulo: "With us", items: ["We set it up with you during your trial, so you can focus on your business"] },
    ],
    proximamente: [
      { id: "wa_propio", bloque: "Respond", texto: "Your own WhatsApp number: the assistant answers your customers with your products and prices, and you step in or call them from the dashboard" },
      { id: "redes", bloque: "Respond", texto: "Post to Facebook, Instagram and Threads from the dashboard or by sending the photo on WhatsApp (20 a month)" },
      { id: "telefono", bloque: "Respond", texto: "Call your customers by phone from their profile with your own Twilio number; the call is logged" },
    ],
    personas: "Up to 6 people", soporte: "24/7 support",
  },
  promax: {
    nombre: "Pro Max", para: "Your business winning customers",
    bloques: [
      { titulo: "Measure", items: [
        "Customer opinion: upload your chats or call transcripts and see who left happy or upset, what holds them back and who to write to",
        "Launch study: before releasing something new, see how many customers already asked for it, who sells it in Mexico and for how much (with the source), how people would reply and what you would earn on each one",
        "Simulate how people modeled on your own customers would reply before you announce something new",
        "Report on your Google and Meta ads: spend, clicks and, when there are any, results and cost per result, on WhatsApp, dashboard, Excel and PDF",
      ] },
      { titulo: "Get found", items: [
        "Articles for search engines written from your business information, published only when you approve them",
      ] },
      { titulo: "Runs itself", items: [
        "Automations such as a Monday list of what to reorder or an alert when someone pays you, each one confirmed by you",
      ] },
      { titulo: "Your team", items: [
        "Up to 20 people with their own access and 1,000 products: your whole team records from their own WhatsApp",
        "We set it up with you during your trial, so you can focus on your business",
      ] },
    ],
    proximamente: [
      { id: "anuncios_crear", bloque: "Get found", texto: "Launch Facebook and Instagram ads by sending the photo: you see the maximum spend and confirm before anything runs (you pay Meta directly)" },
      { id: "redes_mas", bloque: "Get found", texto: "60 posts a month and more networks: YouTube, TikTok, X, LinkedIn and Pinterest" },
      { id: "clientes_anuncio", bloque: "Measure", texto: "How many customers each ad brings you, from the click to your WhatsApp to the sale" },
      { id: "wa_propio", bloque: "Measure", texto: "Automatic customer opinion: every night it reads your business WhatsApp and the calls you choose to transcribe" },
      { id: "voz_sitio", bloque: "Get found", texto: "Voice assistant for your website that answers your customers with your business information" },
    ],
    personas: "Up to 20 people", soporte: "24/7 support",
  },
};

export const GRUPOS_EN: Record<string, string> = { Vende: "Sell", Controla: "Control", Atiende: "Respond", Entiende: "Understand", Atrae: "Attract" };

/** Clave = `funcion` de COMPARATIVA. */
export const FUNCIONES_EN: Record<string, string> = {
  "Registro por WhatsApp, audio y foto": "Record by WhatsApp message, voice note or photo",
  "Caja: ticket, descuentos, código de barras y corte": "Checkout: receipt, discounts, barcodes and daily total",
  "Apartados con anticipo": "Layaways with a deposit",
  "Cobro con QR de Mercado Pago": "Mercado Pago QR payments (Mexico)",
  "Facturas automáticas (CFDI)": "Automatic Mexican tax invoices (CFDI)",
  "Inventario, faltantes, fiado y recordatorios": "Stock, shortages, customer credit and reminders",
  "Márgenes y qué pedir a qué proveedor": "Margins, and what to reorder from whom",
  "Clientes y proveedores": "Customers and suppliers",
  "Estudio de lanzamiento: tus mensajes, el mercado y tu ganancia": "Launch study: your messages, the market and your margin",
  "Opinión de clientes: chats y llamadas que subes": "Customer opinion from the chats and calls you upload",
  "Simulación con tus propios clientes": "Simulation with your own customers",
  "Lectura diaria del WhatsApp de tu negocio": "Daily reading of your business WhatsApp",
  "Leads de tu página web": "Leads from your website",
  "Correos a tus contactos": "Email your contacts",
  "Tu propio WhatsApp con llamadas": "Your own WhatsApp number, with calls",
  "Publicaciones en Facebook, Instagram y Threads": "Posts to Facebook, Instagram and Threads",
  "Llamadas por teléfono desde la ficha": "Phone calls from the customer profile",
  "Reporte de anuncios de Google y Meta": "Google and Meta ads report",
  "Artículos para buscadores": "Articles for search engines",
  "Automatizaciones": "Automations",
  "Lanzar anuncios desde WhatsApp": "Launch ads from WhatsApp",
  "YouTube, TikTok, X, LinkedIn y Pinterest": "YouTube, TikTok, X, LinkedIn and Pinterest",
  "Cuántos clientes te trae cada anuncio": "How many customers each ad brings you",
  "Asistente de voz en tu sitio": "Voice assistant on your website",
};

const PROMOCIONES_EN: Record<string, { etiqueta: string; hasta: string }> = {
  lanzamiento: { etiqueta: "Launch price", hasta: "December 14" },
  navidad: { etiqueta: "Holiday price", hasta: "December 25" },
  "ano-nuevo": { etiqueta: "New Year price", hasta: "January 6" },
};
export const promocionEn = (id: string) => PROMOCIONES_EN[id] ?? null;
export const promocionVigenteEn = (ahora: number = Date.now()) => {
  const p = promocionVigente(ahora);
  return p ? promocionEn(p.id) ?? { etiqueta: "Limited-time price", hasta: null } : null;
};

export const mxnEn = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(n);

/** Lo que alguien fuera de México debe saber ANTES de escribir. Actualizar cuando el producto cambie. */
export const ANTES_DE_EMPEZAR_EN: Array<{ titulo: string; texto: string }> = [
  { titulo: "It works in Spanish today", texto: "The assistant replies in Spanish, and the dashboard and support are in Spanish too. If you need English, message us and we will let you know when it is available." },
  { titulo: "Prices are in Mexican pesos", texto: "Every plan is charged monthly in MXN, VAT included. Your bank or PayPal converts it to your currency." },
  { titulo: "Dates use Mexico City time", texto: "Reminders, daily totals and scheduled reports follow that time zone." },
  { titulo: "Invoices outside Mexico", texto: "If your company needs an invoice and is not in Mexico, ask us before you subscribe." },
];

export const REGLAS_EN = [
  "The trial lasts 5 days and covers up to 50 records. If you add a payment method, nothing is charged today and the trial has no record limit.",
  "Cancel whenever you want by messaging the assistant, and keep your plan until the end of what you already paid. No calls and no minimum term.",
  "You pay or change plans yourself by messaging the assistant. If you move to a higher plan, what you already paid counts as days of the new plan.",
  "What you recorded is kept if you cancel, and you can restart your trial once.",
  "Promotional prices apply to sign-ups within their dates. If you join at a promotional price, you keep it while you stay active.",
  "You can start any plan on your own. With Pro and Pro Max we can also set it up with you during your trial. If you register your payment, the first charge happens when the 5 days end; if you start without a card, you pay when you decide to stay.",
  "Anything marked “coming soon” is not available yet. We will tell you when it is.",
];
