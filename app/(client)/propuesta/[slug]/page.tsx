import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin/auth";
import { registrarVista } from "@/lib/cotizaciones/envio";
import { getPropuesta } from "@/lib/admin/data";
import { getCrmProposalBySlug } from "@/lib/admin/crm-data";
import { fechaMx } from "@/lib/format/fecha";
import { cotizacionPublica } from "@/lib/cotizaciones/store";
import { CotizacionDoc } from "@/app/_components/cotizacion/CotizacionDoc";
import { ImprimirBoton } from "@/app/_components/cotizacion/ImprimirBoton";

export const metadata: Metadata = {
  robots: "noindex, nofollow",
};

// Lee de un store en memoria mutado por el admin en tiempo real; sin marca
// explícita Next lo renderizaría una sola vez en build y quedaría obsoleto.
export const dynamic = "force-dynamic";

// Minimal markdown-to-HTML renderer (headings, bold, lists, code, paragraphs)
function renderMarkdown(md: string): string {
  return md
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .split(/\n\n+/)
    .map((block) => {
      const trimmed = block.trim();
      // H1
      if (/^# /.test(trimmed)) {
        return `<h1>${trimmed.replace(/^# /, "")}</h1>`;
      }
      // H2
      if (/^## /.test(trimmed)) {
        return `<h2>${trimmed.replace(/^## /, "")}</h2>`;
      }
      // H3
      if (/^### /.test(trimmed)) {
        return `<h3>${trimmed.replace(/^### /, "")}</h3>`;
      }
      // Unordered list
      if (/^[•\-\*] /m.test(trimmed)) {
        const items = trimmed
          .split("\n")
          .filter((l) => /^[•\-\*] /.test(l.trim()))
          .map((l) => `<li>${inlineFormat(l.replace(/^[•\-\*] /, ""))}</li>`)
          .join("");
        return `<ul>${items}</ul>`;
      }
      // Ordered list
      if (/^\d+\. /m.test(trimmed)) {
        const items = trimmed
          .split("\n")
          .filter((l) => /^\d+\. /.test(l.trim()))
          .map((l) => `<li>${inlineFormat(l.replace(/^\d+\. /, ""))}</li>`)
          .join("");
        return `<ol>${items}</ol>`;
      }
      // Horizontal rule
      if (/^---+$/.test(trimmed)) return "<hr />";
      // Paragraph
      return `<p>${inlineFormat(trimmed)}</p>`;
    })
    .join("\n");
}

function inlineFormat(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`(.+?)`/g, "<code>$1</code>");
}

/** Vistas previas de enlaces (WhatsApp, Slack…), bots y el propio admin no cuentan como «la abrió». */
const NO_PERSONA = /bot|crawl|spider|preview|facebookexternalhit|whatsapp|slack|telegram|discord|google|bing|curl|wget|python|headless/i;
async function esVistaDelCliente(): Promise<boolean> {
  const ua = (await headers()).get("user-agent") ?? "";
  if (!ua || NO_PERSONA.test(ua)) return false;
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (token && await verifyAdminToken(token).catch(() => false)) return false;
  return true;
}

export default async function PropuestaPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  // Cotizador nuevo (lib/cotizaciones): slug "c-…"; solo se muestra ya aprobada.
  if (slug.startsWith("c-")) {
    const cot = await cotizacionPublica(slug);
    if (!cot) notFound();
    if (await esVistaDelCliente()) after(() => registrarVista(cot));
    return <main className="cot-wrap" style={{ background: "#e7e2d8", minHeight: "100vh", padding: "24px 0 48px" }}>
      <div className="no-print" style={{ maxWidth: 900, margin: "0 auto 16px", padding: "0 16px", display: "flex", justifyContent: "flex-end" }}><ImprimirBoton /></div>
      <CotizacionDoc cot={cot} />
    </main>;
  }
  const crmProposal: any = await getCrmProposalBySlug(slug);
  const legacyProposal = getPropuesta(slug);
  const propuesta = crmProposal ? {
    contenido: crmProposal.content,
    createdAt: crmProposal.created_at,
    clienteSlug: (Array.isArray(crmProposal.whatsapp_leads) ? crmProposal.whatsapp_leads[0] : crmProposal.whatsapp_leads)?.nombre_empresa || null,
  } : legacyProposal;
  if (!propuesta) notFound();

  const html = renderMarkdown(propuesta.contenido);
  const date = fechaMx(propuesta.createdAt, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      {/* Header bar */}
      <header className="bg-white border-b border-zinc-200 px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <span className="text-[#c4a882] font-mono font-bold text-sm tracking-widest">
            NASUS
          </span>
          <span className="text-xs text-zinc-400">Propuesta confidencial · {date}</span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-12">
        {propuesta.clienteSlug && (
          <p className="text-xs text-zinc-400 font-mono uppercase tracking-widest mb-2">
            Preparada para {propuesta.clienteSlug.toUpperCase()}
          </p>
        )}

        <article
          className="prose prose-zinc prose-sm sm:prose-base max-w-none
            [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:text-zinc-900 [&_h1]:mb-6 [&_h1]:mt-0
            [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-zinc-800 [&_h2]:mt-10 [&_h2]:mb-3
            [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-zinc-700 [&_h3]:mt-6 [&_h3]:mb-2
            [&_p]:text-zinc-600 [&_p]:leading-relaxed [&_p]:mb-4
            [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-4 [&_ul_li]:text-zinc-600 [&_ul_li]:mb-1
            [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-4 [&_ol_li]:text-zinc-600 [&_ol_li]:mb-1
            [&_strong]:text-zinc-800 [&_strong]:font-semibold
            [&_code]:bg-zinc-100 [&_code]:text-zinc-700 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-[0.85em]
            [&_hr]:border-zinc-200 [&_hr]:my-8"
          dangerouslySetInnerHTML={{ __html: html }}
        />

        {/* CTA */}
        <div className="mt-16 pt-8 border-t border-zinc-200">
          <p className="text-sm text-zinc-500 mb-4">
            ¿Listo para avanzar? Contacta a Nasus Agency para dar el siguiente paso.
          </p>
          <a
            href="mailto:nasusagency@gmail.com"
            className="inline-block bg-[#050508] text-[#c4a882] font-mono text-sm px-6 py-3 rounded-xl hover:bg-zinc-800 transition-colors"
          >
            Contactar → nasusagency@gmail.com
          </a>
        </div>
      </main>

      <footer className="border-t border-zinc-200 px-6 py-6 mt-12">
        <div className="max-w-3xl mx-auto">
          <p className="text-xs text-zinc-400">
            © NASUS® Agency · nasusagency@gmail.com · nasus.mx · Documento confidencial
          </p>
        </div>
      </footer>
    </div>
  );
}
