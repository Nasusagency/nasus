const academy = {
  name: "Nix Academy",
  title: "Aprende a decidir en equipo.",
  intro: "Juega, asume un rol y practica cómo ponerte de acuerdo cuando ninguna opción es perfecta.",
  action: "Explorar las experiencias",
  anchor: "experiencias",
  visual: '<div class="nix-escena"><div class="orbita" aria-hidden="true"></div><img src="/educacion-preview/nix.png" width="1024" height="1024" alt="Nix, la mascota de Nasus que da nombre a Nix Academy"><p>Nix · Guardiana de Nasus</p></div>',
  content: `
    <section class="seccion" id="experiencias" aria-labelledby="titulo-experiencias">
      <h2 id="titulo-experiencias">Dos formas de participar</h2>
      <div class="tarjetas">
        <article><p class="nivel">Nivel 1</p><h3>Una partida con amigos</h3><p>Elijan un escenario, repártanse los roles y resuelvan juntos un reto. Cada quien trae información distinta. La conversación es parte del juego.</p></article>
        <article><p class="nivel">Nivel 2</p><h3>Una empresa simulada</h3><p>Practica durante varias sesiones. Revisa mensajes, prioriza tareas y decide con tu equipo. Las consecuencias de hoy cambian lo que toca resolver después.</p></article>
      </div>
    </section>
    <section class="seccion contraste" aria-labelledby="titulo-ciclo">
      <h2 id="titulo-ciclo">Así se vive una sesión</h2>
      <ol class="pasos"><li>Entiende qué sabe tu rol.</li><li>Explica tu postura y escucha a los demás.</li><li>Decide y observa qué cambia.</li><li>Reflexiona y vuelve a intentarlo.</li></ol>
    </section>
    <section class="seccion dos-columnas" aria-labelledby="titulo-familia">
      <div><h2 id="titulo-familia">Lo que verían las familias</h2><p>La devolución parte de acciones observables. Por ejemplo, cuándo alguien pidió más información o revisó una decisión al escuchar otra perspectiva. La persona participante y su familia pueden conversar sobre lo ocurrido según los permisos acordados.</p></div>
      <div><h2>Probar algo distinto</h2><p>Queremos explorar proyectos locales y colaboraciones con jóvenes de otros lugares. Las fechas, los apoyos y los posibles viajes se confirmarían por separado cuando exista un programa viable.</p></div>
    </section>
  `,
};

const criterio = {
  name: "Nasus Criterio",
  title: "Decide antes de conocer el desenlace.",
  intro: "Practica decisiones profesionales a partir de casos reales, con la información que tenían las personas en ese momento.",
  action: "Conocer cómo funciona",
  anchor: "experiencias",
  visual: `<aside class="caso" aria-label="Ejemplo ficticio de una actividad">
    <p class="nivel">Ejemplo ficticio</p>
    <h2>Una distribuidora detecta pedidos duplicados.</h2>
    <p>El equipo tiene dos opciones y datos incompletos.</p>
    <dl><div><dt>Opción A</dt><dd>Introducir una revisión diaria de los pedidos.</dd></div><div><dt>Opción B</dt><dd>Cambiar el sistema completo.</dd></div></dl>
    <p class="pregunta">¿Qué necesitarías saber antes de elegir?</p>
  </aside>`,
  content: `
    <section class="seccion" id="experiencias" aria-labelledby="titulo-experiencias">
      <h2 id="titulo-experiencias">Cómo aprendes con un caso</h2>
      <ol class="pasos"><li>Revisa lo que se sabía en ese momento.</li><li>Elige una opción y explica tus razones.</li><li>Contrasta alternativas con el grupo.</li><li>Conoce el desenlace y revisa qué cambiarías.</li></ol>
    </section>
    <section class="seccion contraste dos-columnas" aria-labelledby="titulo-publico">
      <div><h2 id="titulo-publico">Para quien quiere practicar</h2><p>Estudiantes y profesionales pueden discutir, justificar y revisar decisiones que afectan a otras personas. El aprendizaje se documenta con lo que hicieron en la actividad y las evidencias que presentaron.</p></div>
      <div><h2>Para instituciones y equipos</h2><p>Una sesión puede servir para practicar decisiones en grupo y conversar sobre qué información faltaba. El formato, los casos y los objetivos se acuerdan para cada piloto.</p></div>
    </section>
    <section class="seccion" id="aportar" aria-labelledby="titulo-aporte">
      <h2 id="titulo-aporte">¿Viviste una decisión que vale la pena estudiar?</h2>
      <p>El caso empieza con una conversación de aporte. Puedes contarla por escrito o mediante una entrevista asistida. Buscamos entender las opciones, lo que sabían y qué ocurrió después.</p>
      <p>El relato se contrasta con evidencia autorizada. Su uso educativo requiere una versión desidentificada y un permiso específico antes de que Dirección la apruebe.</p>
    </section>
  `,
};

export function paginaEducativa(linea: "academy" | "criterio") {
  const page = linea === "academy" ? academy : criterio;
  const produccion = process.env.VERCEL_ENV === "production";
  const urlPublica = linea === "academy" ? "/educacion/nix-academy" : "/educacion/criterio";
  const tabs = [
    { href: "/educacion/nix-academy", label: "Nix Academy", active: linea === "academy" },
    { href: "/educacion/criterio", label: "Nasus Criterio", active: linea === "criterio" },
  ].map(({ href, label, active }) => `<a href="${href}"${active ? ' aria-current="page"' : ""}>${label}</a>`).join("");

  return new Response(`<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${produccion ? `<link rel="canonical" href="https://nasus.mx${urlPublica}">` : '<meta name="robots" content="noindex,nofollow">'}
  <title>${page.name} — Nasus</title>
  <link rel="icon" href="/favicon-32x32.png">
  <link rel="stylesheet" href="/educacion-preview/estilos.css">
</head>
<body class="${linea}">
  <header class="cabecera">
    <div class="ancho barra"><a class="marca" href="https://nasus.mx/" aria-label="Nasus, inicio">Nasus</a><nav aria-label="Educación en Nasus">${tabs}</nav></div>
  </header>
  <main>
    <section class="ancho hero" aria-labelledby="titulo-principal">
      <div><p class="linea">${page.name}</p><h1 id="titulo-principal">${page.title}</h1><p class="entrada">${page.intro}</p>
      <a class="boton" href="#${page.anchor}">${page.action}</a></div>
      ${page.visual}
    </section>
    <div class="ancho cuerpo">${page.content}
      <section class="seccion familia" aria-labelledby="titulo-nasus">
        <h2 id="titulo-nasus">Parte de Nasus</h2>
        <p>Somos un equipo mexicano de software, inteligencia artificial y automatización. En nuestra línea educativa creamos espacios para practicar cómo las personas deciden, discuten y aprenden juntas.</p>
        <div class="enlaces"><a href="https://nasus.mx/articulos">Artículos y noticias de Nasus</a><a href="https://nasus.mx/investigacion/laberinto-de-nasus">El Laberinto de Nasus</a></div>
      </section>
    </div>
  </main>
  <footer><div class="ancho"><span>Nasus · Guadalajara, México</span><a href="https://nasus.mx/privacidad">Privacidad</a></div></footer>
</body>
</html>`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'",
      "Referrer-Policy": "no-referrer",
      ...(produccion ? {} : { "X-Robots-Tag": "noindex, nofollow" }),
    },
  });
}
