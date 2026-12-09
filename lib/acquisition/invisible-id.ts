/**
 * ID de clic invisible: el attribution_id (8 caracteres del alfabeto de `shortId`) se codifica con
 * caracteres Unicode de ancho cero y se pega al final del texto prellenado de WhatsApp.
 * Cada carácter del ID = 5 bits; 0 = U+200B, 1 = U+200C; el bloque va entre dos U+200D.
 * Si WhatsApp los elimina al enviar, no pasa nada: el webhook cae a las frases por botón.
 * El ID es aleatorio y ligado a un clic anónimo: no contiene datos personales.
 */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ZERO = String.fromCharCode(0x200b);
const ONE = String.fromCharCode(0x200c);
const DELIM = String.fromCharCode(0x200d);
const BLOCK_PATTERN = "\\u200D([\\u200B\\u200C]{40})\\u200D";
const BLOCK_ALL = new RegExp(BLOCK_PATTERN, "g");
const BLOCK_ONE = new RegExp(BLOCK_PATTERN);
// Tramos de 4 o más U+200B/U+200C seguidos (con su U+200D pegado): no aparecen en texto normal ni en emojis.
const LEFTOVERS = new RegExp("\\u200D?[\\u200B\\u200C]{4,}\\u200D?", "g");

export function encodeInvisibleId(id: string): string {
  const clean = id.toUpperCase();
  if (clean.length !== 8 || [...clean].some(ch => !ALPHABET.includes(ch))) return "";
  const bits = [...clean].map(ch => ALPHABET.indexOf(ch).toString(2).padStart(5, "0")).join("");
  return DELIM + [...bits].map(bit => (bit === "1" ? ONE : ZERO)).join("") + DELIM;
}

/** Quita solo el bloque codificado (no toca el U+200D de los emojis compuestos) y devuelve el ID. */
export function extractInvisibleId(text: string): { cleanText: string; attributionId: string | null } {
  const match = text.match(BLOCK_ONE);
  if (!match) {
    // Bloque dañado (la persona borró parte del final): no se inventa un ID, pero se limpian los restos
    // para que no queden caracteres invisibles sueltos en el mensaje guardado ni en lo que lee el asistente.
    const cleaned = text.replace(LEFTOVERS, "");
    return { cleanText: cleaned === text ? text : cleaned.trimEnd(), attributionId: null };
  }
  const bits = [...match[1]].map(ch => (ch === ONE ? "1" : "0")).join("");
  const chars: string[] = [];
  for (let i = 0; i < 40; i += 5) chars.push(ALPHABET[parseInt(bits.slice(i, i + 5), 2)]);
  return {
    cleanText: text.replace(BLOCK_ALL, "").trimEnd(),
    attributionId: chars.every(Boolean) ? chars.join("") : null,
  };
}
