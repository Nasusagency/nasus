import "server-only";
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

/** Descarga de una URL que manda un tercero, sin dejar que apunte a redes internas (SSRF). */
const bloqueadas = new BlockList();
for (const [red, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3]] as const) bloqueadas.addSubnet(red, bits, "ipv4");

export function ipPublica(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) return !bloqueadas.check(ip, "ipv4");
  // IPv6: solo unicast global (2000::/3), sin los rangos que envuelven IPv4 (6to4 y Teredo).
  return v === 6 && /^[23]/i.test(ip) && ip.split(":")[0].length === 4 && !/^(2002:|2001:0{0,4}:)/i.test(ip);
}

/** https, puerto normal, con nombre de dominio (nunca una IP) y sin usuario:contraseña. */
export function urlPublica(texto: string): boolean {
  try {
    const u = new URL(texto);
    const h = u.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
    return u.protocol === "https:" && !u.port && !u.username && !u.password && !isIP(h) && h.includes(".") && !/\.(local|internal|localhost)$/.test(h);
  } catch { return false; }
}

export async function descargarPublico(url: string, maxBytes: number): Promise<{ bytes: Uint8Array; mimeType: string }> {
  if (!urlPublica(url)) throw new Error("url_no_permitida");
  const ips = await lookup(new URL(url).hostname, { all: true });
  if (!ips.length || !ips.every((d) => ipPublica(d.address))) throw new Error("url_no_permitida");
  // Sin redirecciones: podrían llevar a una dirección interna después de la revisión.
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000), redirect: "error" });
  if (!res.ok || !res.body) throw new Error(`fetch_failed:${res.status}`);
  const partes: Uint8Array[] = [];
  let total = 0;
  for await (const p of res.body as unknown as AsyncIterable<Uint8Array>) {
    total += p.byteLength;
    if (total > maxBytes) throw new Error("muy_grande");
    partes.push(p);
  }
  return { bytes: Buffer.concat(partes), mimeType: (res.headers.get("content-type") ?? "").split(";")[0].trim() };
}
