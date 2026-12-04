"use client";

export function ImprimirBoton() {
  return <button onClick={() => window.print()} className="no-print" style={{ fontFamily: "var(--font-mono-space), monospace", fontSize: 13, padding: "10px 18px", background: "#0d0d14", color: "#f4f1ea", border: 0, cursor: "pointer" }}>
    Descargar PDF
  </button>;
}
