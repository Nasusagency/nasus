/**
 * Detecta si el modelo contestó con su razonamiento en vez de con un mensaje para la persona.
 *
 * Solo mira cómo EMPIEZA el texto: antes buscaba palabras sueltas («necesito», «el cliente», «voy a») en
 * cualquier parte, y respuestas buenas como «Para cotizar necesito saber…» se cambiaban por una frase genérica.
 */
const INICIOS = [
  /^(voy a (responder|analizar|revisar|llamar|ejecutar|guardar|actualizar)|voy a consultar (el|la|los|las|nuestr[oa]s?))\b/,
  /^(veo que hay|he visto que|notar que|debo (responder|guardar|actualizar|llamar|ejecutar|preguntar))\b/,
  /^(el|la) (usuario|usuaria|cliente|prospecto|contacto) (pregunta|quiere|pide|dice|escribi[oó]|mand[oó]|est[aá]|parece|ya)\b/,
  /^parece que (el|la) (usuario|cliente|prospecto|contacto|historial)\b/,
  /^the (user|client|customer|prospect|contact) (is (asking|saying|requesting)|wants|asks|says|said|wrote|seems)\b/,
  /^(i (should|need to|must|will)|let me|i'll) (save|update|analy[sz]e) (the|this) (lead|message|context|request)\b/,
];
const MARCAS = ["repetición en el historial", "guardar_actualizar_lead", "notificar_humano", "solicitar_cotizacion", "[tool_use"];

export function isInternalReasoning(text: string): boolean {
  const t = text.trim().toLowerCase();
  return INICIOS.some((r) => r.test(t)) || MARCAS.some((m) => t.includes(m));
}
