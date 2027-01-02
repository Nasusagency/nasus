const contactoNasus = {
  whatsapp: "https://wa.me/523329621602",
  telefono: "+52 33 2962 1602",
  correo: "contacto@nasus.mx",
};

const guiaAcademy = "/educacion/nix-academy?vista=guia";

const academy = {
  name: "Nix Academy",
  title: 'Tu equipo. <em>Tu jugada.</em>',
  intro: "Juega con tus amigos o dirige una empresa en equipo. Cada decisión cambia lo que pasa después.",
  action: "Explorar el juego",
  secondaryAction: { href: "#simulador", label: "Conocer el simulador" },
  anchor: "juego",
  visual: `<figure class="nix-escena">
    <img src="/educacion-preview/nix.png" width="1024" height="1024" fetchpriority="high" alt="Nix, la mascota de NASUS">
  </figure>`,
  content: `
    <section class="seccion arcade" id="juego" aria-labelledby="titulo-juego">
      <div class="arcade-texto">
        <p class="nivel">Nivel 1 · Juego en equipo</p>
        <h2 id="titulo-juego">Elijan su próxima aventura.</h2>
        <p>Elijan con sus amigos o compañeros una temática que les apasione, repartan roles y decidan juntos. El club de fútbol es un escenario de ejemplo.</p>
        <a class="boton boton-secundario" href="#contacto">Preguntar por una partida</a>
      </div>
      <article class="arcade-reto" aria-labelledby="titulo-vestidor">
        <p class="nivel">Dilema de ejemplo</p>
        <h3 id="titulo-vestidor">¿En qué pondrían el presupuesto?</h3>
        <div class="opciones-caso">
          <details name="nix-club"><summary>Fichar a un delantero</summary><p>Podría ayudar a levantar al equipo pronto. ¿Qué hacen si se lesiona o si el problema del club está en otra posición?</p></details>
          <details name="nix-club"><summary>Invertir en la cantera</summary><p>Le dan futuro al club. ¿Cómo enfrentarían los partidos que quedan mientras se preparan las próximas promesas?</p></details>
        </div>
      </article>
    </section>
    <section class="seccion contraste simulador" id="simulador" aria-labelledby="titulo-simulador">
      <div>
        <p class="nivel">Nivel 2 · Simulación empresarial</p>
        <h2 id="titulo-simulador">Una empresa para tu equipo</h2>
        <p>Tu equipo elige una empresa según sus intereses o lo que quiere estudiar. Cada puesto recibe información y tareas distintas. Una distribuidora es uno de los escenarios del piloto.</p>
        <ol class="proceso">
          <li><strong>Entra en tu rol.</strong> Revisa mensajes, pendientes y fechas.</li>
          <li><strong>Busca lo que falta.</strong> Habla con quien tiene la información y acuerden qué hacer.</li>
          <li><strong>Observa las consecuencias.</strong> Revisa qué consiguió el equipo y qué ajustarías.</li>
        </ol>
        <div class="acciones">
          <a class="boton boton-secundario" href="#resultados">Ver un resultado de ejemplo</a>
          <a class="boton boton-secundario" href="#precio">Ver precio del piloto</a>
        </div>
      </div>
      <article class="tarjeta-ensayo" aria-labelledby="titulo-demo">
        <p class="nivel">Prueba una decisión · Ejemplo ficticio</p>
        <h3 id="titulo-demo">El pedido sale hoy</h3>
        <p>Estás en Operaciones. Hay 40 cajas registradas, pero Almacén todavía no confirma el conteo.</p>
        <fieldset class="decision">
          <legend>¿Qué harías primero?</legend>
          <label><input type="radio" name="decision-academy" value="conteo" aria-controls="resultado-conteo"> <span>Pedir un conteo a Almacén</span></label>
          <label><input type="radio" name="decision-academy" value="salida" aria-controls="resultado-salida"> <span>Preparar la salida con el registro actual</span></label>
        </fieldset>
        <section class="decision-resultado" aria-labelledby="titulo-decision-resultado">
          <h4 id="titulo-decision-resultado">Consecuencias de tu decisión</h4>
          <p class="decision-inicial">Elige una opción para ver el resultado. Puedes probar las dos.</p>
          <dl id="resultado-conteo" class="decision-conteo">
            <div><dt>Qué ganas</dt><dd>Un conteo actualizado para decidir cuántas cajas puedes enviar.</dd></div>
            <div><dt>Qué arriesgas</dt><dd>Si el conteo tarda, Logística tendrá menos tiempo para preparar la salida.</dd></div>
            <div><dt>Qué te falta saber</dt><dd>¿Cuánto tarda el conteo y a qué hora debe salir el camión?</dd></div>
          </dl>
          <dl id="resultado-salida" class="decision-salida">
            <div><dt>Qué ganas</dt><dd>Logística puede adelantar la preparación mientras Almacén confirma las cajas.</dd></div>
            <div><dt>Qué arriesgas</dt><dd>Si el registro está mal, quizá tengas que cambiar la carga o acordar otra entrega.</dd></div>
            <div><dt>Qué te falta saber</dt><dd>¿Cuándo se actualizó el inventario y qué parte de la preparación se puede revertir?</dd></div>
          </dl>
        </section>
      </article>
    </section>
    <section class="seccion resultados" id="resultados" aria-labelledby="titulo-resultados">
      <h2 id="titulo-resultados">Qué te llevas al terminar</h2>
      <p>Al terminar el nivel 2, recibes una devolución sobre lo que hiciste durante la partida y una idea concreta para seguir practicando.</p>
      <div class="tarjetas">
        <article><h3>Para ti</h3><p>Puedes revisar en qué destacaste y qué podrías intentar en la próxima sesión. La devolución se basa en decisiones y conductas observadas en el juego.</p></article>
        <article class="muestra-resultado"><p class="nivel">Ejemplo ilustrativo de devolución</p><p><strong>Algo que hiciste:</strong> consultaste a Almacén antes de confirmar el envío.</p><p><strong>Para practicar:</strong> avisa al resto del equipo cuándo tendrás respuesta y qué puede adelantar mientras tanto.</p></article>
      </div>
    </section>
    <section class="seccion precio-piloto" id="precio" aria-labelledby="titulo-precio">
      <div>
        <p class="nivel">Nivel 2 · Simulación empresarial</p>
        <h2 id="titulo-precio">Programa piloto de tres semanas</h2>
        <p>Trabaja en equipo en la empresa simulada, participa en sesiones guiadas y recibe una devolución individual al cierre.</p>
      </div>
      <div class="precio-tarjeta">
        <p class="precio"><strong>$1,490</strong> <span>MXN por persona</span></p>
        <p>Pago único por el programa piloto.</p>
        <a class="boton" href="#contacto">Preguntar por fechas y cupo</a>
      </div>
    </section>
    <section class="seccion" id="familias" aria-labelledby="titulo-familia">
      <h2 id="titulo-familia">Tu experiencia y tus resultados</h2>
      <p>Conoce cómo se desarrollan las sesiones y cómo recibirás tu devolución. Para participantes menores de edad, explicamos los requisitos de autorización y contacto al inscribirse.</p>
      <p>Próximamente exploraremos intercambios internacionales. Fechas y condiciones por definir.</p>
    </section>
  `,
};

const resumenAcademy = `
  <div class="ancho academy-paneles">
    <article class="academy-panel nivel-juego" id="juego">
      <p class="nivel">Nivel 1 · Juego en equipo</p>
      <h2>Una aventura para tu equipo</h2>
      <p>Elijan una temática, repartan roles y decidan juntos.</p>
      <a href="${guiaAcademy}#juego">Ver el juego <span aria-hidden="true">↗</span></a>
    </article>
    <article class="academy-panel nivel-simulacion" id="simulador">
      <p class="nivel">Nivel 2 · Simulación empresarial</p>
      <h2>Dirige la empresa que imaginas</h2>
      <p>Elijan una empresa que les apasione. Tres semanas guiadas y devolución individual.</p>
      <p class="precio" id="precio"><strong>$1,490</strong> <span>MXN por persona · pago único</span></p>
      <a href="${guiaAcademy}#simulador">Ver cómo funciona <span aria-hidden="true">↗</span></a>
    </article>
    <article class="academy-panel nivel-familias" id="familias">
      <p class="nivel">Próximamente · Nivel 2</p>
      <h2>Intercambios internacionales</h2>
      <p>Estamos explorando experiencias con equipos de otros lugares.</p>
      <a href="#contacto">Pedir información <span aria-hidden="true">↗</span></a>
    </article>
  </div>`;

const criterio = {
  name: "Nasus Criterio",
  title: "Decide antes de conocer el desenlace.",
  intro: "Practica decisiones profesionales a partir de casos reales, con la información que tenían las personas en ese momento.",
  action: "Conocer cómo funciona",
  secondaryAction: { href: "#aportar", label: "Cómo seleccionamos los casos" },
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
    <section class="seccion resultados" aria-labelledby="titulo-entregables">
      <h2 id="titulo-entregables">Qué puedes obtener de la práctica</h2>
      <div class="tarjetas">
        <article><h3>Una decisión documentada</h3><p>Dejas por escrito qué decidiste, qué evidencia usaste, qué riesgos aceptaste y qué información te habría hecho cambiar de opinión.</p></article>
        <article><h3>Retroalimentación para el siguiente caso</h3><p>Revisas cómo comparaste alternativas, argumentaste con evidencia y respondiste a objeciones. Sales con una acción concreta para practicar.</p></article>
      </div>
    </section>
    <section class="seccion precio-piloto" id="precio" aria-labelledby="precio-criterio">
      <div><p class="nivel">Nivel 3 · NASUS Criterio</p><h2 id="precio-criterio">Piloto de práctica con un caso</h2><p>Analiza un caso y recibe retroalimentación. Prevemos acompañamiento de una persona con más de 20 años de experiencia empresarial, sujeto a disponibilidad.</p></div>
      <div class="precio-tarjeta"><p class="precio"><strong>$1,990</strong> <span>MXN por persona</span></p><p>Precio propuesto para una actividad piloto. Consulta alcance, fechas y cupo.</p><a class="boton" href="#contacto">Solicitar información</a></div>
    </section>
    <section class="seccion" id="aportar" aria-labelledby="titulo-aporte">
      <h2 id="titulo-aporte">Los aportes son por invitación</h2>
      <p>NASUS invita directamente a las personas que participaron en una decisión. Si recibes una invitación, te indicamos por privado cómo compartir tu experiencia por escrito o en entrevista.</p>
      <ol class="proceso">
        <li><strong>Escuchamos.</strong> Reconstruimos la decisión y acordamos qué se puede compartir.</li>
        <li><strong>Contrastamos.</strong> Una persona revisora independiente distingue qué está respaldado y qué queda por verificar.</li>
        <li><strong>Preparamos el caso.</strong> La versión educativa se desidentifica y requiere el permiso correspondiente y la aprobación de Dirección.</li>
      </ol>
    </section>
  `,
};

export function paginaEducativa(linea: "academy" | "criterio", verGuia = false) {
  const page = linea === "academy" ? academy : criterio;
  const portadaAcademy = linea === "academy" && !verGuia;
  const tabs = [
    { href: "/educacion/nix-academy", label: "Nix Academy", active: linea === "academy" },
    { href: "/educacion/criterio", label: "Nasus Criterio", active: linea === "criterio" },
  ].map(({ href, label, active }) => `<a href="${href}"${active ? ' aria-current="page"' : ""}>${label}</a>`).join("");

  return new Response(`<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow">
  <title>${verGuia ? "Guía de " : ""}${page.name} — Nasus</title>
  <link rel="icon" href="/favicon-32x32.png">
  <link rel="stylesheet" href="/educacion-preview/estilos.css">
</head>
<body class="${linea}${portadaAcademy ? " academy-portada" : ""}">
  <a class="salto" href="#contenido">Saltar al contenido</a>
  <header class="cabecera">
    <div class="ancho barra">
      <a class="marca" href="/" aria-label="NASUS, inicio"><img src="/educacion-preview/nasus.svg" width="162" height="45" alt=""></a>
      <nav aria-label="Sitio NASUS">${portadaAcademy ? "" : '<a href="/asistente/planes">Software</a><a href="/articulos">Blog</a><a href="/investigacion/laberinto-de-nasus">Investigación</a>'}<a href="#contacto">Contáctanos</a></nav>
    </div>
    <div class="subnavegacion"><div class="ancho barra-educacion">
      <span>Educación</span>
      <nav aria-label="Educación en NASUS">${tabs}${portadaAcademy ? `<a href="${guiaAcademy}">Guía de Academy</a>` : `${verGuia ? '<a href="#familias">Tu experiencia</a>' : ""}<a href="#proposito">Misión y visión</a>`}</nav>
    </div></div>
  </header>
  <main id="contenido">
    ${verGuia ? `<section class="ancho encabezado-guia" aria-labelledby="titulo-principal">
      <a href="/educacion/nix-academy">← Volver a Nix Academy</a>
      <h1 id="titulo-principal">Guía de Nix Academy</h1>
      <nav aria-label="Secciones de la guía"><a href="#juego">Juego</a><a href="#simulador">Simulador</a><a href="#resultados">Resultados</a><a href="#precio">Precio</a><a href="#familias">Tu experiencia</a></nav>
    </section>` : `<section class="ancho hero" aria-labelledby="titulo-principal">
      <div><p class="linea">${page.name}</p><h1 id="titulo-principal">${page.title}</h1><p class="entrada">${page.intro}</p>
      <div class="acciones"><a class="boton" href="#${page.anchor}">${page.action}</a>
      <a class="boton boton-secundario" href="${page.secondaryAction.href}">${page.secondaryAction.label}</a></div></div>
      ${page.visual}
    </section>`}
    ${portadaAcademy ? resumenAcademy : ""}
    <div class="ancho cuerpo">${portadaAcademy ? "" : page.content}
      ${portadaAcademy ? "" : `
      <section class="seccion familia" id="proposito" aria-labelledby="titulo-nasus">
        <h2 id="titulo-nasus">Qué mueve a NASUS</h2>
        <p>Somos un equipo mexicano de software, inteligencia artificial y automatización. Diseñamos herramientas para resolver el trabajo diario y experiencias para aprender a decidir en equipo.</p>
        <div class="tarjetas proposito">
          <article><h3>Misión</h3><p>Ayudar a personas y organizaciones a tomar mejores decisiones con software que simplifica el trabajo y experiencias que permiten practicar, discutir y aprender de sus consecuencias.</p></article>
          <article><h3>Visión</h3><p>Construir desde México tecnología útil y un banco de casos autorizados que lleve decisiones reales al aprendizaje y permita comprobar qué funciona.</p></article>
        </div>
        <div class="acciones enlaces"><a class="boton boton-secundario" href="/articulos">Leer el blog</a><a class="boton boton-secundario" href="/investigacion/laberinto-de-nasus">Explorar el Laberinto</a></div>
      </section>`}
      <section class="seccion contacto" id="contacto" aria-labelledby="titulo-contacto">
        <h2 id="titulo-contacto">Contáctanos</h2>
        <p>${linea === "academy" ? "Pregunta por fechas y cupo." : "Escríbenos para conocer las próximas actividades de NASUS Criterio o consultar opciones para tu institución."}</p>
        <div class="acciones">
          <a class="boton" href="${contactoNasus.whatsapp}">WhatsApp ${contactoNasus.telefono}</a>
          <a class="boton boton-secundario" href="mailto:${contactoNasus.correo}">${contactoNasus.correo}</a>
        </div>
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
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
