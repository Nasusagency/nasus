---
titulo: "Copiaron a Google código de Gemini 4: qué pasó y qué revisar"
descripcion: "Google confirmó que un atacante entró a un entorno de pruebas y copió código de dos modelos Gemini 4. Qué se sabe y qué revisar en tu empresa."
fecha: 2026-12-30
tipo: noticia
tema: inteligencia-artificial
palabra_clave: "copian código de Gemini 4 a Google"
modelo: muse
fuentes:
  - titulo: "Google: Unauthorized exfiltration from a testing environment"
    url: "https://blog.google/innovation-and-ai/technology/safety-security/unauthorized-exfiltration-testing-environment/"
pasos:
  - "Haz una lista de quién tiene accesos a tus sistemas en la nube y quita los de personas y proveedores que ya no los usan."
  - "Activa la verificación en dos pasos en el correo, la nube y las cuentas de anuncios de tu empresa."
  - "Revisa que tus copias de prueba no tengan datos reales de clientes ni contraseñas que sirvan en el sistema principal."
claves:
  - "google"
  - "gemini 4"
  - "hackeo a google"
  - "código de gemini"
estado: publicado
---

El 29 de diciembre de 2026 Google publicó que un atacante externo entró a uno de sus entornos de pruebas y copió código de Gemini 4. No fue un rumor ni una filtración de terceros: lo contó la propia empresa, en un texto firmado por Heather Adkins, vicepresidenta de ingeniería de seguridad, y Chris Betz, director de seguridad de la información de Google Cloud.

## Qué pasó

Según Google, la intrusión ocurrió el 24 y el 25 de diciembre de 2026. El objetivo fue un entorno de pruebas aislado en la nube que alojaba modelos Gemini. El atacante aprovechó una vulnerabilidad relacionada con la credencial de un empleado.

De ahí se copió código de versiones de dos modelos que ya están ampliamente disponibles: Gemini 4 Hydrogen y Gemini 4 Carbon. Los equipos de seguridad de la empresa bloquearon el acceso y Google dice que trabaja con las autoridades para investigar e identificar al responsable.

## Qué no se vio afectado, según Google

La empresa afirma que no hay señales de que los modelos hayan sido manipulados, de participación de personal interno ni de acceso no autorizado a datos de clientes, de usuarios o de entrenamiento. También dice que no hay indicios de que el atacante haya llegado a otros modelos, incluidos los que todavía no se anuncian, y que sus productos operan con normalidad.

El comunicado tampoco responde todo. No dice cuánto código se llevó el atacante, quién fue ni para qué lo quiere. Cualquier versión que circule sobre esos puntos va más allá de lo que Google publicó.

## Qué cambia para quien usa Gemini

Con la información disponible, nada obliga a cambiar la forma en que una empresa usa Gemini. Google no pide a sus clientes que roten contraseñas, que actualicen algo ni que suspendan integraciones.

Si tu operación depende de un modelo de un solo proveedor, sí es un buen momento para preguntarte qué harías si ese servicio se detuviera o cambiara sus condiciones. No por este incidente en particular, sino porque conviene saberlo antes de necesitarlo.

## La lección que sí aplica a tu negocio

Lo incómodo del caso es la puerta: una credencial de empleado y un entorno de pruebas. Si a Google le pasó con un espacio separado del resto, una empresa pequeña o mediana tiene motivos para revisar los suyos.

Los ambientes de prueba suelen recibir menos cuidado que el sistema principal. Se crean para un proyecto, se quedan encendidos, conservan accesos de gente que ya no está y a veces tienen una copia de datos reales porque era lo más rápido. Nadie los vigila hasta que aparecen en un reporte.

Tres preguntas sirven para empezar:

- ¿Quién puede entrar hoy a tus sistemas y por qué?
- ¿Qué pasa si alguien obtiene la contraseña de una sola persona?
- ¿Qué hay dentro de tus copias de prueba que no debería estar ahí?

## A quién le conviene actuar y a quién no

Le conviene revisar esto a cualquier empresa con sistemas en la nube, varios usuarios o proveedores externos con acceso. Si desarrollas software o alguien lo desarrolla para ti, pide que te expliquen cómo se separan las pruebas de la operación real; es parte de cómo se cuida la [seguridad y los datos](/preguntas-frecuentes/seguridad-y-datos).

Si solo usas Gemini desde su aplicación para redactar o resumir, no hay una acción específica derivada del anuncio. Basta con las medidas de siempre: verificación en dos pasos y cuidado con lo que pegas en cualquier asistente.

Antes de conectar un modelo de IA con tus sistemas, conviene definir qué datos verá y con qué permisos, algo que forma parte de [integrar IA](/software-a-la-medida/integrar-ia) con orden. Si quieres revisar quién tiene acceso a qué en tu operación, escríbenos desde [contacto](/contacto).
