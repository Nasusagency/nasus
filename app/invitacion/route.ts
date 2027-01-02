import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ADMIN_COOKIE, verifyAdminToken } from "@/lib/admin/auth";

export const dynamic = "force-dynamic";

const questions = [
  ["contexto", "¿Qué papel tuviste y en qué periodo ocurrió?"],
  ["decision", "¿Qué decisión tuvieron que tomar y qué estaba en juego?"],
  ["informacion", "¿Qué sabían antes de decidir y qué les faltaba?"],
  ["alternativas", "¿Qué alternativas consideraron y por qué eligieron esa?"],
  ["resultado", "¿Qué pasó después y cómo lo supieron?"],
  ["evidencia", "¿Qué evidencia podrías compartir más adelante con permiso?"],
] as const;

export async function GET(request: Request) {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token || !(await verifyAdminToken(token))) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }
  const fields = questions.map(([id, text], index) => `
    <label for="${id}">${text}${index === 5 ? ' <span>(opcional)</span>' : ""}</label>
    <textarea id="${id}" name="${id}" rows="3" maxlength="1600" ${index < 5 ? "required" : ""}></textarea>`).join("");

  return new Response(`<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow">
  <title>Conversación de aporte — Nasus Criterio</title>
  <link rel="icon" href="/favicon-32x32.png">
  <link rel="stylesheet" href="/criterio-invitacion/estilos.css">
  <script defer src="/criterio-invitacion/captura.js"></script>
</head>
<body>
  <header><div class="ancho"><strong>Nasus</strong><span>Criterio</span></div></header>
  <main class="ancho">
    <p class="aviso">Vista de revisión interna. Usa únicamente datos ficticios.</p>
    <h1>Cuéntanos una decisión difícil</h1>
    <p class="introduccion">Buscamos decisiones reales para que otras personas puedan practicar cómo pensar y actuar en situaciones difíciles. Puedes escribir lo que recuerdas o completar el relato acompañado de quien te invitó.</p>
    <p class="aviso" id="aviso">Cuenta la situación con tus propias palabras. Usa roles generales y evita nombres, datos de clientes, cifras reservadas y archivos. Puedes conservar el texto en tu dispositivo y acordar con Oscar cómo entregarlo.</p>
    <noscript><p>Activa JavaScript para preparar la descarga en tu dispositivo.</p></noscript>
    <form id="aporte" method="post" aria-describedby="aviso">
      <fieldset>
        <legend>¿Cómo quieres hacer la aportación?</legend>
        <label class="opcion"><input type="radio" name="modalidad" value="propia" checked> Quiero contarla por mi cuenta</label>
        <label class="opcion"><input type="radio" name="modalidad" value="asistida"> Estoy registrando una entrevista</label>
        <p id="ayuda-modalidad" class="ayuda">Escribe en primera persona. Puedes decir que un dato no lo recuerdas.</p>
      </fieldset>
      <h2>Tu relato</h2>
      ${fields}
      <button id="descargar" type="submit" disabled>Descargar el relato</button>
      <p class="ayuda">La página genera un archivo de texto en tu dispositivo. Tu relato se comparte solo cuando tú decides entregarlo. Después pueden acordar por separado el uso de una versión educativa.</p>
      <p id="estado" role="status"></p>
    </form>
  </main>
</body>
</html>`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
