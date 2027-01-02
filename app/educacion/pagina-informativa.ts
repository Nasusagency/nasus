const academy = {
  name: "Nix Academy",
  title: "Aprende a decidir en equipo.",
  intro: "Juega, asume un rol y practica cómo ponerte de acuerdo cuando ninguna opción es perfecta.",
  action: "Explorar las experiencias",
  secondaryAction: { href: "#familias", label: "Para familias" },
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
    <section class="seccion dos-columnas" id="familias" aria-labelledby="titulo-familia">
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
  secondaryAction: { href: "#aportar", label: "Cómo se aporta un caso" },
  anchor: "experiencias",
  visual: `<aside class="caso" aria-label="Ejemplo ficticio de una actividad">
    <p class="nivel">Ejemplo ficticio</p>
    <h2>Una distribuidora detecta pedidos duplicados.</h2>
    <p>El equipo tiene dos opciones y datos incompletos.</p>
    <p class="pregunta">¿Qué necesitarías saber antes de elegir?</p>
    <div class="opciones-caso">
      <details><summary>Revisar los pedidos a diario</summary><p>¿Cuánto tiempo tomaría la revisión y en qué punto del proceso aparecen los duplicados?</p></details>
      <details><summary>Cambiar el sistema completo</summary><p>¿Qué evidencia indica que el sistema causa el problema y qué tendría que seguir funcionando durante el cambio?</p></details>
    </div>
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
  <a class="salto" href="#contenido">Saltar al contenido</a>
  <header class="cabecera">
    <div class="ancho barra">
      <a class="marca" href="/" aria-label="NASUS, inicio"><img src="/educacion-preview/nasus.svg" width="162" height="45" alt=""></a>
      <nav aria-label="Sitio NASUS"><a href="/asistente/planes">Software</a><a href="/articulos">Blog</a><a href="/investigacion/laberinto-de-nasus">Investigación</a></nav>
    </div>
    <div class="subnavegacion"><div class="ancho barra-educacion">
      <span>Educación</span>
      <nav aria-label="Educación en NASUS">${tabs}<a href="#proposito">Misión y visión</a></nav>
    </div></div>
  </header>
  <main id="contenido">
    <section class="ancho hero" aria-labelledby="titulo-principal">
      <div><p class="linea">${page.name}</p><h1 id="titulo-principal">${page.title}</h1><p class="entrada">${page.intro}</p>
      <div class="acciones"><a class="boton" href="#${page.anchor}">${page.action}</a>
      <a class="boton boton-secundario" href="${page.secondaryAction.href}">${page.secondaryAction.label}</a></div></div>
      ${page.visual}
    </section>
    <div class="ancho cuerpo">${page.content}
      <section class="seccion familia" id="proposito" aria-labelledby="titulo-nasus">
        <h2 id="titulo-nasus">Qué mueve a NASUS</h2>
        <p>Somos un equipo mexicano de software, inteligencia artificial y automatización. Diseñamos herramientas para resolver el trabajo diario y experiencias para aprender a decidir en equipo.</p>
        <div class="tarjetas proposito">
          <article><h3>Misión</h3><p>Ayudar a personas y organizaciones a tomar mejores decisiones con software que simplifica el trabajo y experiencias que permiten practicar, discutir y aprender de sus consecuencias.</p></article>
          <article><h3>Visión</h3><p>Construir desde México tecnología útil y un banco de casos autorizados que lleve decisiones reales al aprendizaje y permita comprobar qué funciona.</p></article>
        </div>
        <div class="acciones enlaces"><a class="boton boton-secundario" href="/articulos">Leer el blog</a><a class="boton boton-secundario" href="/investigacion/laberinto-de-nasus">Explorar el Laberinto</a></div>
      </section>
    </div>
  </main>
  <footer><div class="ancho"><span>NASUS · Guadalajara, México</span><a href="/privacidad">Privacidad</a></div></footer>
</body>
</html>`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'",
      "Referrer-Policy": "no-referrer",
      ...(produccion ? {} : { "X-Robots-Tag": "noindex, nofollow" }),
    },
  });
}
