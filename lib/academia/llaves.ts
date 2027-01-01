import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";

/** Códigos de partida y llaves de aparato: lo mismo para «La semana» que para Nasus Criterio. Se guarda la huella, nunca la llave. */
const LETRAS = "abcdefghjkmnpqrstuvwxyz23456789";
export const nuevoCodigo = () => Array.from({ length: 7 }, () => LETRAS[randomInt(LETRAS.length)]).join("");
export const esCodigo = (v: unknown): v is string => typeof v === "string" && /^[a-z2-9]{7}$/.test(v);
export const huella = (llave: string) => createHash("sha256").update(llave).digest("hex");
export const nuevaLlave = () => randomBytes(24).toString("base64url");
export const base = () => { const c = createServiceClient(); if (!c) throw new Error("sin_base"); return c; };
/** Un rato corto y distinto cada vez, para que dos que chocaron no vuelvan a chocar. */
export const espera = (i: number) => new Promise((ok) => setTimeout(ok, 15 + Math.random() * 50 * (i + 1)));
