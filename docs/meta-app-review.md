# Meta · App Review y verificaciones pendientes (paquete de envío)

Estado: dic-2026. Todo el código ya existe y está apagado detrás de banderas; **lo único que falta es la aprobación de Meta**. Este documento junta lo que hay que configurar y pegar en developers.facebook.com. El envío lo hace una persona con acceso al Business Manager de Nasus.

## 0. Antes de enviar (una sola vez)

| # | Qué | Dónde | Estado |
|---|-----|-------|--------|
| 1 | **Verificación de empresa** (Business Verification) con los documentos de Nasus | Business Manager → Centro de seguridad | confirmar |
| 2 | Convertir la app en **Tech Provider** (para Embedded Signup de WhatsApp) | App → Casos de uso WhatsApp | confirmar |
| 3 | **Política de privacidad** `https://nasus.mx/privacidad` (ya cubre Meta, anuncios y eliminación de datos: secciones `#redes-meta`, `#pagos`, `#eliminar-datos`) | App → Configuración básica | listo en código |
| 4 | **Condiciones del servicio** `https://nasus.mx/terminos` | idem | listo |
| 5 | **Eliminación de datos (instrucciones)** `https://nasus.mx/eliminar-datos` | idem | listo |
| 6 | Ícono 1024×1024, categoría «Negocios y páginas», correo de contacto `contacto@nasus.mx` | idem | confirmar |
| 7 | Dominios de la app: `nasus.mx`, `nasus.lat` | idem | confirmar |
| 8 | **URIs de redirección OAuth** válidas: `https://nasus.mx/api/asistente/redes/callback/meta`, `…/callback/meta_ads`, `…/callback/threads` | Login for Business → Configuración | confirmar |
| 9 | **Webhook de WhatsApp** `https://nasus.lat/api/whatsapp/webhook` (ya activo) con campos `messages` y `calls` | WhatsApp → Configuración | activo |
| 10 | Modo de la app en **Live** (solo después de aprobar) | Panel de la app | pendiente |
| 11 | Configuraciones de **Facebook Login for Business**: una de Embedded Signup (`NEXT_PUBLIC_META_ES_CONFIG_ID`), una de páginas/Instagram (`META_REDES_CONFIG_ID`), una de anuncios (`META_ANUNCIOS_CONFIG_ID`, permisos `ads_management` y `ads_read`) | Login for Business → Configuraciones | confirmar |

Variables en Vercel (solo nombres; los valores los pone una persona): `META_APP_SECRET`, `NEXT_PUBLIC_META_APP_ID`, `NEXT_PUBLIC_META_ES_CONFIG_ID`, `ASISTENTE_WA_PROPIO=true`, `META_REDES_CONFIG_ID`, `ASISTENTE_REDES=meta,threads`, `META_ANUNCIOS_CONFIG_ID`, `ASISTENTE_ANUNCIOS_CREAR=true`, `THREADS_APP_ID/SECRET`. **Se encienden después de aprobar**, no antes.

## 1. Permisos a solicitar y para qué sirven

| Función en Nasus Assistant | Permisos / acceso | Plan |
|---|---|---|
| Conectar el WhatsApp del negocio (Embedded Signup), bandeja y plantillas | `whatsapp_business_management`, `whatsapp_business_messaging` (acceso avanzado + Tech Provider) | Pro |
| Publicar en Facebook e Instagram | `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`, `business_management` | Pro y Pro Max |
| Publicar en Threads | `threads_basic`, `threads_content_publish` (producto Threads API) | Pro |
| Crear y medir anuncios del propio negocio | `ads_management`, `ads_read`, `pages_show_list`, `pages_manage_ads` | Pro Max |

Se pide **solo lo que se usa**. Cada permiso se explica con el texto de la sección 3 y se demuestra con el video de la sección 2.

## 2. Cuenta de prueba para el revisor y guion de los videos

**Cuenta de revisión** (la crea el admin, sin datos reales): en `/admin/asistente` crear un espacio de prueba en plan **Pro Max** y fijarle una contraseña de tablero escribiendo `CONTRASEÑA <clave>` al asistente desde un número de prueba. Entregar a Meta (campo «Instrucciones de prueba»): enlace del tablero, la contraseña y un usuario de prueba de Facebook con una página y una cuenta de Instagram de prueba, y una cuenta publicitaria de prueba (Meta permite usuarios de prueba). **Nunca poner la contraseña en este repositorio.**

Cada video: pantalla completa, voz o subtítulos en inglés, 1–2 min, **mostrando la ventana de permisos de Meta**.

1. *WhatsApp (Embedded Signup)* — Tablero → **Tus cuentas** → «Conectar mi WhatsApp» → ventana de Meta → elegir número → vuelve al tablero «conectado» → llega un mensaje de prueba y se **responde desde la bandeja** (`/whatsapp`) → «Desconectar».
2. *Facebook/Instagram* — Tus cuentas → Redes sociales → «Conectar» en la tarjeta de Facebook e Instagram → ventana de permisos donde se **eligen** páginas → vuelve con las cuentas → **Publicaciones** → subir foto → «Sugerir texto» → elegir Facebook e Instagram, hora → «Programar» → mostrar que se publicó en la página.
3. *Threads* — igual con «Conectar» en la tarjeta de Threads y una publicación de texto.
4. *Anuncios* — Tus cuentas → Anuncios → «Lanzar anuncios desde Nasus (Meta)» → «Conectar mi cuenta» → permisos → elegir cuenta publicitaria → **Anuncios → «Promocionar en Facebook e Instagram»**: imagen, texto, zona, monto diario y días (se ven los topes) → queda **en pausa** → escribir **ANUNCIAR** para encender → «Pausar». Mostrar que sin ANUNCIAR no se gasta nada.
5. En todos: mostrar «Desconectar» y la sección de privacidad `#eliminar-datos`.

## 3. Justificaciones (pegar en inglés)

**whatsapp_business_management / whatsapp_business_messaging** — Nasus Assistant is a business assistant for small and medium businesses in Mexico. As a Tech Provider, we let a business owner connect their own WhatsApp Business number through Embedded Signup so they can read and answer their customers' messages from a shared inbox in our dashboard and manage their message templates. We only read messages sent to the connected number, only reply inside the 24-hour customer service window (or with approved templates), and never message people who did not contact the business or opted out. The business can disconnect at any time and the token is deleted immediately.

**pages_show_list, pages_read_engagement, pages_manage_posts** — The business owner connects their Facebook Page(s) with Facebook Login for Business and chooses which Pages to share. We use these permissions to list the chosen Pages and to publish posts (photo, video or text) that the owner prepared and explicitly scheduled in our dashboard. We do not post anything without the owner's confirmation and do not read content of other users.

**instagram_basic, instagram_content_publish** — Same flow for the Instagram professional account linked to the chosen Page: identify the account and publish the photo or video the owner scheduled in our dashboard. Nothing is published without the owner's explicit scheduling action.

**business_management** — Needed to read the Pages and Instagram accounts that the owner granted access to through their Business, so they can be selected and used for publishing. We do not manage other assets.

**threads_basic, threads_content_publish** — Lets the owner connect their Threads profile and publish text posts they wrote and scheduled in our dashboard. No content is published without the owner's confirmation.

**ads_management, pages_manage_ads** — Lets the owner (only the account owner role in our app) create an ad for their own business from our dashboard: a traffic or awareness campaign with the image and text they provide, a location, an age range and a budget. Nasus enforces hard limits (daily and total budget, maximum duration, maximum active campaigns, MXN accounts only, no special-ad categories). The campaign is always created **paused**; it only starts after the owner types the confirmation word and can be paused at any time. We use the owner's own permission on their own ad account, never ours.

**ads_read** — Shows the owner the spend, impressions, clicks and results of their own campaigns in the dashboard and in a report. Read-only.

**Data handling (for the data-use questionnaire)** — We store the account id and name, its status, ad metrics and the access token (encrypted, in a secrets vault, separate from the database). We do not sell data, use it for advertising, or train models with it. Users can delete everything from the dashboard (Disconnect), by removing the app in their Meta settings, or by emailing contacto@nasus.mx (deleted within 30 days). Instructions: https://nasus.mx/eliminar-datos.

## 4. Después de la aprobación (orden)

1. Verificación de empresa y Tech Provider listos → pedir primero **WhatsApp** (no depende de nada más).
2. Pedir **Facebook/Instagram/Threads**.
3. Pedir **Anuncios** al final (es la revisión más estricta; ya hay topes y confirmación).
4. Con cada aprobación: poner la variable de Vercel correspondiente, publicar la app en Live y probar con una cuenta real de bajo riesgo.
5. Si Meta pide cambios: ajustar el texto del video o el flujo, **no** ampliar permisos.
