---
titulo: "Claude Desktop: Anthropic retira una prueba antifraude oculta"
descripcion: "Anthropic apagó una prueba antifraude que corrió en Claude Desktop y recogió datos del equipo. A quién alcanzó y cómo actualizar la aplicación."
fecha: 2026-12-30
tipo: noticia
tema: inteligencia-artificial
palabra_clave: "prueba antifraude en Claude Desktop"
modelo: muse
fuentes:
  - titulo: "Anthropic: Removing a fraud prevention test from Claude"
    url: "https://support.claude.com/en/articles/19289096-removing-a-fraud-prevention-test-from-claude"
pasos:
  - "Actualiza Claude Desktop en cada equipo del trabajo; en Linux o equipos administrados por TI hay que hacerlo a mano."
  - "Actualiza las apps de Claude en iPhone y Android cuando aparezcan las nuevas versiones en la tienda."
  - "Anota quién usa cuentas personales de IA para temas de la empresa y decide qué información no debe entrar ahí."
claves:
  - "claude desktop"
  - "umber finch"
  - "prueba de claude"
  - "antifraude"
estado: publicado
---

Anthropic publicó que apagó una prueba de prevención de fraude que corrió en Claude Desktop, su aplicación de escritorio, del 15 al 27 de diciembre de 2026. La prueba recogía datos sobre el equipo en el que estaba instalada la aplicación, y la empresa reconoce que el código alcanzaba más de lo necesario.

## Qué pasó

Según Anthropic, la prueba se activó en menos del 10 % de las cuentas Free, Pro, Max y Ultra que usaban Claude Desktop. No corrió en planes Team o Enterprise, ni en la API, ni en Claude Code. La razón que da es un aumento de abusos, entre ellos la creación masiva de cuentas falsas.

La prueba ya está apagada para todos. Anthropic dice que está borrando los datos recogidos, salvo lo que la ley le obligue a conservar.

## Qué datos recogía

La lista varía según el equipo, pero según la empresa incluye:

| Tipo | Ejemplos |
| --- | --- |
| Identificadores | ID de máquina cifrado, números de serie, llaves del chip de seguridad |
| Equipo | Procesador, memoria, tarjeta gráfica y disco |
| Seguridad | Versión del sistema, cifrado de disco y antivirus |
| Red y región | Tipo de conexión, uso de VPN o proxy, zona horaria, idioma y país |
| Uso del equipo | Acceso remoto, administración por empresa o escuela, ciertas herramientas |

Anthropic afirma que no leyó chats, documentos ni nada de lo que se tecleó. También admite, en sus palabras traducidas, que el código era más amplio de lo que la prueba requería y que pudo haber permitido acceder a datos que no recogió. Dice que será más transparente en pruebas futuras.

Un detalle práctico: si encuentras un archivo llamado Umber Finch, su sola presencia no significa que se hayan recogido datos. La aplicación lo creaba al pedir permiso para hacer la revisión.

## Qué hacer

Actualizar la aplicación elimina el código que quedó inactivo. Las versiones mínimas, según Anthropic, son:

| Canal | Versión |
| --- | --- |
| Estable (el normal) | 20.3155.2 |
| Latest | 20.9373.0 o mayor |
| Staggered | 19.39161.8 o mayor |

Claude Desktop normalmente se actualiza solo. Las excepciones son Linux y las organizaciones que controlan las actualizaciones: en el primer caso hay que actualizar el paquete y en el segundo pedirlo al área de TI. Las apps de iOS y Android tenían código para una prueba parecida, también apagada, y saldrá con próximas actualizaciones.

## A quién le importa

Le importa sobre todo a empresas donde la gente usa cuentas personales de Claude en computadoras del trabajo, porque esos planes son los que entraban en la prueba. Si tu equipo solo usa planes Team o Enterprise, o solo la API, según Anthropic no quedó incluido. Si usas Claude únicamente desde el navegador, la prueba descrita no corría ahí.

La enseñanza va más allá de este caso: cualquier aplicación instalada en un equipo puede ver cosas del equipo. Conviene saber cuáles se usan, con qué cuenta y para qué información. Lo mismo aplica antes de [integrar IA](/software-a-la-medida/integrar-ia) en sistemas propios o de revisar la [seguridad y los datos](/preguntas-frecuentes/seguridad-y-datos) de cualquier proveedor.

Si quieres ordenar qué herramientas de IA usa tu equipo y con qué información, escríbenos desde [contacto](/contacto).
