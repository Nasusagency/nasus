/**
 * Aviso de privacidad del negocio para los datos que recibe por su formulario o botón «Contáctanos».
 * Es un modelo simplificado y fijo (no lo escribe la IA): el negocio es el responsable y Nasus lo trata
 * por su cuenta. Lo que el negocio no puede cambiar aquí (finalidades, permiso, baja) es lo que el sistema
 * hace de verdad, para que el aviso nunca prometa algo distinto.
 */

export interface DatosAviso { negocio: string; correo: string | null; enlaceFormulario: string; /** Tiene asistente de voz en su sitio. */ voz?: boolean; /** Analiza la opinión de sus clientes. */ opinion?: boolean }
export interface SeccionAviso { titulo: string; parrafos: string[] }

const limpio = (s: string, max: number) => s.replace(/[\r\n<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

export function avisoPrivacidadNegocio(d: DatosAviso): SeccionAviso[] {
  const n = limpio(d.negocio, 80) || "Este negocio";
  const contacto = d.correo ? `escribiendo a ${limpio(d.correo, 254)}` : `escribiéndole por su formulario de contacto (${d.enlaceFormulario})`;
  return [
    { titulo: "Quién es responsable de tus datos", parrafos: [`${n} es responsable de los datos personales que le envías por su formulario de contacto. Usa Nasus Assistant (Nasus Agency, México) para recibirlos y responderte; Nasus los trata solo por cuenta de ${n}.`] },
    { titulo: "Qué datos recibe", parrafos: ["Tu nombre, teléfono o WhatsApp, correo y el mensaje que escribas. También el dominio de la página desde la que escribiste. No recibe datos sensibles: no los incluyas en tu mensaje.", ...(d.voz ? ["Si hablas con su asistente de voz, tu voz se procesa al momento con inteligencia artificial (OpenAI) para contestarte. No se graba ni se guarda lo que dices; solo se cuenta el tiempo usado."] : [])] },
    { titulo: "Para qué los usa", parrafos: [
      "Para contestarte, darle seguimiento a lo que pediste y mandarte avisos relacionados con tu solicitud (por ejemplo, una bienvenida o la respuesta a tu pregunta). Esto es necesario para atenderte.",
      ...(d.opinion ? [`Para mejorar su servicio, ${n} analiza con inteligencia artificial los mensajes y llamadas que tiene con sus clientes: cómo quedaste, de qué hablaste y qué te frenó. Nadie recibe un trato distinto por una decisión automática. Puedes oponerte con los datos de abajo.`] : []),
      `Solo si marcaste la casilla, para mandarte novedades y promociones de ${n} por correo. La casilla nunca viene marcada y no es necesaria para que te atiendan.`,
    ] },
    { titulo: "Con quién se comparten", parrafos: [`No se venden ni se ceden a terceros para su publicidad. Se usan proveedores tecnológicos que permiten operar el servicio (infraestructura, envío de correos), que pueden estar fuera de México, solo para ese fin.`] },
    { titulo: "Darte de baja y tus derechos", parrafos: [
      "Cada correo trae un enlace para darte de baja: con él ya no te escriben por correo.",
      `Puedes pedir acceso, corrección o eliminación de tus datos, oponerte a su uso o retirar tu permiso ${contacto}. También puedes escribir a contacto@nasus.mx.`,
    ] },
    { titulo: "Cambios", parrafos: [`Si este aviso cambia, la versión vigente estará en esta misma dirección.`] },
  ];
}
