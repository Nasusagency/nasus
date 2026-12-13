/**
 * Cálculo de importes e impuestos de un CFDI, en centavos enteros (nunca flotantes acumulados). Reglas del
 * Anexo 20: el importe de cada concepto se redondea a 2 decimales y el impuesto se calcula POR CONCEPTO sobre
 * su base y se redondea ahí; los totales son la suma de esos importes ya redondeados.
 */
export type Traslado = { impuesto: "IVA" | "IEPS"; tasa: number }; // tasa = 0.16, 0.08, 0 (tasa cero)
export type Retencion = { impuesto: "ISR" | "IVA"; tasa: number };

export type ConceptoEntrada = {
  cantidad: number;
  precioUnitario: number; // pesos, hasta 6 decimales
  descuento?: number; // pesos
  /** "01" no objeto de impuesto · "02" sí objeto · "03" sí objeto, no obligado al desglose · "04" sí objeto, sin desglose */
  objetoImp: "01" | "02" | "03" | "04";
  traslados?: Traslado[];
  retenciones?: Retencion[];
};

export type ImpuestoCalculado = { impuesto: string; tasa: number; base: number; importe: number; esRetencion: boolean };
export type ConceptoCalculado = { importe: number; descuento: number; base: number; impuestos: ImpuestoCalculado[]; total: number };
export type TotalesCfdi = {
  subtotal: number; descuento: number; trasladado: number; retenido: number; total: number;
  conceptos: ConceptoCalculado[];
  desglose: { impuesto: string; tasa: number; esRetencion: boolean; base: number; importe: number }[];
};

/** Redondeo comercial (mitad hacia arriba) a centavos, tolerante al error binario de los flotantes. */
export function aCentavos(pesos: number): number {
  if (!Number.isFinite(pesos)) throw new Error("monto_invalido");
  return Math.round((pesos + Math.sign(pesos) * 1e-9) * 100);
}
export const aPesos = (c: number) => c / 100;

export function calcularConcepto(c: ConceptoEntrada): { importeC: number; descuentoC: number; baseC: number; impuestos: { impuesto: string; tasa: number; baseC: number; importeC: number; esRetencion: boolean }[] } {
  if (!(c.cantidad > 0) || c.precioUnitario < 0) throw new Error("concepto_invalido");
  const importeC = aCentavos(c.cantidad * c.precioUnitario);
  const descuentoC = aCentavos(c.descuento ?? 0);
  if (descuentoC < 0 || descuentoC > importeC) throw new Error("descuento_invalido");
  const baseC = importeC - descuentoC;
  const impuestos: { impuesto: string; tasa: number; baseC: number; importeC: number; esRetencion: boolean }[] = [];
  if (c.objetoImp === "02" || c.objetoImp === "03") {
    for (const t of c.traslados ?? []) impuestos.push({ impuesto: t.impuesto, tasa: t.tasa, baseC, importeC: aCentavos((baseC / 100) * t.tasa), esRetencion: false });
    for (const r of c.retenciones ?? []) impuestos.push({ impuesto: r.impuesto, tasa: r.tasa, baseC, importeC: aCentavos((baseC / 100) * r.tasa), esRetencion: true });
  }
  return { importeC, descuentoC, baseC, impuestos };
}

export function calcularTotales(conceptos: ConceptoEntrada[]): TotalesCfdi {
  if (!conceptos.length) throw new Error("sin_conceptos");
  let sub = 0, desc = 0, tras = 0, ret = 0;
  const mapa = new Map<string, { impuesto: string; tasa: number; esRetencion: boolean; baseC: number; importeC: number }>();
  const calculados: ConceptoCalculado[] = [];
  for (const c of conceptos) {
    const r = calcularConcepto(c);
    sub += r.importeC; desc += r.descuentoC;
    let t = 0, rt = 0;
    for (const i of r.impuestos) {
      if (i.esRetencion) { ret += i.importeC; rt += i.importeC; } else { tras += i.importeC; t += i.importeC; }
      const k = `${i.esRetencion ? "R" : "T"}|${i.impuesto}|${i.tasa}`;
      const prev = mapa.get(k);
      if (prev) { prev.baseC += i.baseC; prev.importeC += i.importeC; } else mapa.set(k, { ...i });
    }
    calculados.push({
      importe: aPesos(r.importeC), descuento: aPesos(r.descuentoC), base: aPesos(r.baseC),
      impuestos: r.impuestos.map((i) => ({ impuesto: i.impuesto, tasa: i.tasa, base: aPesos(i.baseC), importe: aPesos(i.importeC), esRetencion: i.esRetencion })),
      total: aPesos(r.baseC + t - rt),
    });
  }
  const total = sub - desc + tras - ret;
  if (total < 0) throw new Error("total_negativo");
  return {
    subtotal: aPesos(sub), descuento: aPesos(desc), trasladado: aPesos(tras), retenido: aPesos(ret), total: aPesos(total), conceptos: calculados,
    desglose: [...mapa.values()].map((d) => ({ impuesto: d.impuesto, tasa: d.tasa, esRetencion: d.esRetencion, base: aPesos(d.baseC), importe: aPesos(d.importeC) })),
  };
}

/** De un precio con IVA incluido (como los planes del Assistant) al precio sin IVA que pide el CFDI. */
export function precioSinIva(conIva: number, tasa = 0.16): number {
  return aPesos(aCentavos(conIva / (1 + tasa)));
}
