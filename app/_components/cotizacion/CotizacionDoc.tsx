import { conIva, mxn, totalOpcion, venceEl, type Cotizacion } from "@/lib/cotizaciones/core";
import { fechaMx } from "@/lib/format/fecha";

/**
 * Documento de cotización con el formato de Baldo (nov-2026): encabezado oscuro,
 * tarjetas por opción, tabla de qué incluye cada una, recomendación y términos.
 * Lo usan /propuesta/<slug> (cliente) y la vista previa del admin. Se imprime a PDF
 * desde el navegador (estilos @media print).
 */

const C = { papel: "#f4f1ea", tinta: "#0d0d14", dorado: "#94702f", doradoClaro: "#c4a882", cian: "#007f89", linea: "#d9d3c7", caja: "#e9e3d6" };
const display = { fontFamily: "var(--font-display-block), ui-sans-serif, system-ui, sans-serif" };
const mono = { fontFamily: "var(--font-mono-space), ui-monospace, monospace" };
const pixel = { fontFamily: "var(--font-pixel), ui-monospace, monospace" };

function Marca({ claro = true, chica = false }: { claro?: boolean; chica?: boolean }) {
  return <span style={{ ...display, fontWeight: 700, fontSize: chica ? 18 : 34, color: claro ? C.papel : C.tinta, letterSpacing: "-.01em" }}>
    <span style={{ color: C.doradoClaro }}>[</span> nasus <span style={{ color: C.doradoClaro }}>]</span>
  </span>;
}

function Etiqueta({ children, color = C.dorado }: { children: React.ReactNode; color?: string }) {
  return <p style={{ ...pixel, fontSize: 10, letterSpacing: ".18em", textTransform: "uppercase", color, margin: 0 }}>{children}</p>;
}

function H2({ children }: { children: React.ReactNode }) {
  return <h2 style={{ ...display, color: C.cian, fontSize: 22, fontWeight: 600, margin: "0 0 14px" }}>{children}</h2>;
}

function Lista({ items }: { items: string[] }) {
  return <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>{items.map((t, i) => <li key={i}>{t}</li>)}</ul>;
}

export function CotizacionDoc({ cot }: { cot: Cotizacion }) {
  const d = cot.contenido;
  const ops = d.opciones;
  const varias = ops.length > 1;
  const fecha = fechaMx(cot.aprobada_at ?? cot.created_at, { day: "numeric", month: "long", year: "numeric" });
  // Las opciones van tras la primera frase: «…con la opción elegida: "Acepto Opción A" u "Acepto Opción B". Esa respuesta…»
  const corte = d.terminos.aceptar.search(/\.(\s|$)/);
  const aceptar = varias && corte > 0
    ? `${d.terminos.aceptar.slice(0, corte)}: ${ops.map(o => `"Acepto Opción ${o.clave}"`).join(" u ")}${d.terminos.aceptar.slice(corte)}`
    : d.terminos.aceptar;

  return <article className="cotizacion-doc" style={{ ...mono, background: C.papel, color: C.tinta, fontSize: 14, lineHeight: 1.6, maxWidth: 900, margin: "0 auto" }}>
    <style>{`
      .cotizacion-doc a { color: ${C.cian}; }
      .cot-grid2 { display: grid; gap: 24px; grid-template-columns: 1fr; }
      @media (min-width: 720px) { .cot-grid2 { grid-template-columns: repeat(var(--cols, 2), minmax(0, 1fr)); } }
      .cot-tabla { width: 100%; border-collapse: collapse; }
      .cot-tabla td, .cot-tabla th { padding: 12px 8px 12px 0; border-bottom: 1px solid ${C.linea}; text-align: left; vertical-align: top; }
      @media print {
        @page { margin: 0; }
        body { background: ${C.papel} !important; }
        .no-print { display: none !important; }
        .cot-wrap { padding: 0 !important; background: none !important; }
        .cotizacion-doc { -webkit-print-color-adjust: exact; print-color-adjust: exact; max-width: none; }
        .cot-grid2 { grid-template-columns: repeat(var(--cols, 2), minmax(0, 1fr)); }
        .cot-bloque { break-inside: avoid; }
      }
    `}</style>

    <header style={{ background: C.tinta, color: C.papel, padding: "40px 32px 36px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16 }}>
        <Marca />
        <Etiqueta color="#00c2cc">Cotización</Etiqueta>
      </div>
      <h1 style={{ ...display, fontSize: "clamp(26px, 5vw, 40px)", fontWeight: 600, margin: "28px 0 24px", lineHeight: 1.15 }}>{d.titulo}</h1>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "16px 48px" }}>
        {[["Para", cot.cliente], ["Fecha", fecha], ["Vigencia", `${cot.vigencia_dias} días`]].map(([k, v]) =>
          <div key={k}><Etiqueta color={C.doradoClaro}>{k}</Etiqueta><p style={{ margin: "4px 0 0" }}>{v}</p></div>)}
      </div>
    </header>

    <div style={{ padding: "32px 32px 8px", display: "grid", gap: 36 }}>
      {d.intro && <p style={{ margin: 0 }}>{d.intro}</p>}

      <div className="cot-grid2 cot-bloque" style={{ ["--cols" as string]: ops.length || 1 }}>
        {ops.map((o, i) => {
          const oscuro = varias && i === ops.length - 1;
          return <div key={o.clave} style={{ border: `1px solid ${C.tinta}`, background: oscuro ? C.tinta : "transparent", color: oscuro ? C.papel : C.tinta, padding: "24px 26px" }}>
            <Etiqueta color={C.doradoClaro}>{varias ? `Opción ${o.clave}` : "Propuesta"}</Etiqueta>
            <p style={{ ...display, fontSize: 20, fontWeight: 600, margin: "10px 0 12px", lineHeight: 1.25 }}>{o.nombre}</p>
            <p style={{ ...display, fontSize: 38, fontWeight: 700, margin: 0, lineHeight: 1 }}>{mxn(totalOpcion(o))} <span style={{ fontSize: 13, fontWeight: 400, color: oscuro ? C.doradoClaro : "#666" }}>+ IVA</span></p>
          </div>;
        })}
      </div>

      {varias && d.comparativa.length > 0 && <section className="cot-bloque">
        <H2>Qué incluye cada opción</H2>
        <table className="cot-tabla" style={{ borderTop: `1px solid ${C.tinta}` }}>
          <thead><tr><th />{ops.map(o => <th key={o.clave}><Etiqueta color="#555">Opción {o.clave}</Etiqueta></th>)}</tr></thead>
          <tbody>{d.comparativa.map((f, i) => <tr key={i}><td>{f.concepto}</td>{ops.map(o => <td key={o.clave} style={{ whiteSpace: "nowrap", color: f.incluidoEn.includes(o.clave) ? C.tinta : "#888" }}>{f.incluidoEn.includes(o.clave) ? "Incluido" : "No incluido"}</td>)}</tr>)}</tbody>
        </table>
      </section>}

      <div className="cot-grid2" style={{ ["--cols" as string]: Math.min(ops.length, 2) || 1 }}>
        {ops.map(o => <section key={o.clave} className="cot-bloque">
          <H2>{varias ? `Opción ${o.clave}: ${o.resumen || o.nombre}` : (o.resumen || "Qué incluye")}</H2>
          <Lista items={o.incluye} />
          <table className="cot-tabla" style={{ marginTop: 16, borderTop: `1px solid ${C.linea}` }}><tbody>
            {o.conceptos.map((c, i) => <tr key={i}><td>{c.nombre}</td><td style={{ textAlign: "right" }}>{mxn(c.precio)}</td></tr>)}
            <tr><td style={{ fontWeight: 700 }}>Total{varias ? ` ${o.clave}` : ""} (+ IVA)</td><td style={{ textAlign: "right", fontWeight: 700 }}>{mxn(totalOpcion(o))}</td></tr>
          </tbody></table>
          <p style={{ fontSize: 12, color: "#777", margin: "8px 0 0" }}>Con IVA ({cot.iva_pct}%): {mxn(conIva(totalOpcion(o), cot.iva_pct))}</p>
        </section>)}
      </div>

      {d.notas.length > 0 && <div style={{ fontSize: 12, color: "#666", display: "grid", gap: 6 }}>{d.notas.map((n, i) => <p key={i} style={{ margin: 0 }}>{n}</p>)}</div>}

      {d.avisos.map((a, i) => <div key={i} className="cot-bloque" style={{ borderLeft: `3px solid ${C.dorado}`, paddingLeft: 20 }}>
        <Etiqueta>{a.titulo}</Etiqueta><p style={{ margin: "8px 0 0" }}>{a.texto}</p>
      </div>)}

      {(d.recomendacion.texto || d.recomendacion.puntos.length > 0) && <section className="cot-bloque" style={{ background: C.caja, padding: "28px 28px" }}>
        <h2 style={{ ...display, fontSize: 24, fontWeight: 600, margin: "0 0 14px" }}>Recomendación de Nasus</h2>
        {d.recomendacion.texto && <p style={{ margin: "0 0 14px" }}>{d.recomendacion.texto}</p>}
        <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 10 }}>
          {d.recomendacion.puntos.map((p, i) => <li key={i}>{p.titulo && <strong>{p.titulo}: </strong>}{p.texto}</li>)}
        </ul>
      </section>}

      {d.demos.length > 0 && <section className="cot-bloque">
        <H2>Demo</H2>
        <div style={{ display: "grid", gap: 12 }}>
          {d.demos.map((m, i) => <a key={i} href={m.url} target="_blank" rel="noopener noreferrer" style={{ display: "block", border: `1px solid ${C.tinta}`, padding: "16px 20px", textDecoration: "none", color: C.tinta }}>
            <strong style={display}>{m.titulo || "Ver demo"} →</strong>
            {m.descripcion && <span style={{ display: "block", marginTop: 4 }}>{m.descripcion}</span>}
          </a>)}
        </div>
      </section>}

      <div className="cot-grid2" style={{ ["--cols" as string]: 2 }}>
        <section className="cot-bloque">
          <H2>Ajustes y trabajo adicional</H2>
          <p style={{ margin: "0 0 12px" }}>{d.terminos.ajustes}</p>
          <p style={{ margin: "0 0 10px" }}>Todo lo demás se cotiza por separado, con aprobación del cliente antes de empezar:</p>
          <Lista items={d.terminos.adicionales} />
          <p style={{ margin: "12px 0 0" }}>{d.terminos.cambios}</p>
        </section>
        <section className="cot-bloque">
          <H2>Pago y facturación</H2>
          <Lista items={[...d.terminos.pago, `Esta cotización tiene vigencia de ${cot.vigencia_dias} días (hasta el ${fechaMx(venceEl(cot), { day: "numeric", month: "long" })}).`]} />
        </section>
      </div>

      {d.siguientePaso && <section className="cot-bloque"><H2>Siguiente paso</H2><p style={{ margin: 0, whiteSpace: "pre-line" }}>{d.siguientePaso}</p></section>}

      <div className="cot-bloque" style={{ border: `1px solid ${C.tinta}`, padding: "22px 26px", marginBottom: 32 }}>
        <Etiqueta>Para aceptar</Etiqueta><p style={{ margin: "8px 0 0" }}>{aceptar}</p>
      </div>
    </div>

    <footer style={{ background: C.tinta, padding: "22px 32px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
      <Marca chica />
      <span style={{ color: C.doradoClaro, fontSize: 13 }}>Soluciones tecnológicas artesanales · nasus.mx</span>
    </footer>
  </article>;
}
