# Nasus Agency — Sistema Operativo Interno
## Rol: Arquitecto de Infraestructura IA

---

### 1. Descripción del Proyecto

**Nasus Agency** es una agencia mexicana de soluciones tecnológicas artesanales. Este repositorio es el sistema operativo completo de la agencia: sitio principal, productos de IA para clientes B2B + infraestructura administrativa interna.

**Sitio principal:**
- `https://nasus.mx` — Landing comercial (dominio principal desde nov-2026; `nasus.lat` redirige con 308 conservando ruta y query, **excepto `/api/*`**, que responde en ambos dominios porque webhooks de Meta/Mercado Pago apuntan a nasus.lat y no siguen redirecciones — ver `next.config.ts`) con portafolio de casos (CEEMI, Vazto, WhatsApp Assistant) y servicios.
- Mensaje: _"Soluciones tecnológicas artesanales para empresas en escala. Implementamos IA directamente en tus sistemas."_
- Asistente de voz integrado (ElevenLabs TTS, Web Speech API).

**Productos activos (destacados en nasus.lat):**
- **Nasus WhatsApp Assistant** — Sistema conectado a WhatsApp Cloud API que distingue prospectos de clientes, responde con contexto de negocio, detecta solicitudes formales y genera tickets. Es el **único WhatsApp que anuncia el sitio** (`+52 33 2962 1602`): todo prospecto entra al CRM, el asistente lo califica y, cuando hay intención real, una persona toma la conversación desde `/admin/whatsapp` (el bot se pausa en ese hilo).
  - El `+52 33 2914 2391` (WhatsApp Business normal) ya no se anuncia: lo que llega ahí no entra al CRM ni se puede atribuir a una campaña.
- **Validador de documentos** — Unifica validación de documentos de identidad (INE, CURP, RFC, actas, pasaportes), académicos (títulos, cédulas) y facturas de Google/Meta Ads → Excel.
- **Asistente de voz** — Interfaz de voz en el sitio principal (GPT-Live), contacto vía WhatsApp al 1602.

**Sistema admin interno (privado):**
- Adquisición (`/admin`): tabla "Gasto por plataforma" (Google, Meta, ChatGPT: gasto, % del gasto, impresiones, clics, costo por clic, visitas, leads y costo por lead; cada fila filtra el panel) y tarjetas por campaña con impresiones y clics. Google manda su número de campaña en la URL (`{campaignid}`) y la API el nombre: `acquisition_campaign_metrics.external_campaign_id` (migración 0026, lo escriben las dos sincronizaciones) los une en una sola tarjeta. Costo por lead en "—" = 0 leads (nunca se inventa). El funnel va de Impresiones → Clics en anuncio → Visitas → WhatsApp → Conversaciones → Leads → Qualified → High intent, con % del paso anterior y % punta a punta a la derecha (barras en escala logarítmica; "—" cuando un paso supera al anterior porque visitas/leads incluyen tráfico sin anuncio). Las campañas de Instagram que buscan visitas al perfil no generan visitas ni leads al sitio: su resultado se mide en Meta (pendiente importarlo).
- **Nasus IA (`/admin/ia`, `lib/admin/ia/`, `POST /api/admin/ia`):** chat interno con Claude Haiku 5.5 (`ADMIN_IA_MODEL` para cambiarlo, `feature = admin_ia`, sin pensamiento) y herramientas que leen el panel: adquisición y anuncios por plataforma, leads (búsqueda y ficha con mensajes, llamadas, requerimientos y cotizaciones), pendientes (piden humano, cotizaciones abiertas, seguimientos vencidos, conexiones por revisar), cotizaciones, consumo de IA, clientes de Nasus Assistant y bitácora del Laberinto. Única escritura: `pedir_cotizacion` crea un **borrador** (`origen = manual`) que se aprueba como siempre. No envía mensajes, no cambia etapas ni borra. Los números salen enmascarados (últimos 4) y lo escrito por contactos va marcado como datos. Solo sesión de admin + mismo origen; la conversación vive en `sessionStorage` (no se guarda). Hasta 6 vueltas de herramientas por pregunta.
- Configuración (`/admin/configuracion`): solo muestra qué integraciones tienen llave (nunca valores). Las tarifas por hora y el «template comercial y legal» del flujo viejo de propuestas se quitaron (dic-2026; sus tablas `crm_pricing_*`/`crm_proposal_templates` quedan como historial).
- Consumo (`/admin/consumo`): tokens y gasto estimado de IA por función, modelo y día, volumen de mensajes de WhatsApp (entrantes, salientes por IA y por persona) y sesiones de voz. Costos reales de OpenAI/Anthropic/Meta: pendiente (Fase 2). `/admin/acquisition` ya no existe como pantalla propia: era una copia del Dashboard y redirige a `/admin`.
- Panel de leads con calificación progresiva (exploring → opportunity → qualified → high_intent).
- Control de requerimientos/tickets de clientes.
- En construcción: Dashboard unificado (ver Roadmap).

**URL de producción:** `https://nasus.mx` (antes `https://nasus.lat`, que nunca debe soltarse: propuestas y pagos ya enviados usan ese dominio)
**Repo:** `github.com/Nasusagency/nasus`

---

### 2. Arquitectura de Rutas

#### Públicas (indexadas)
| Ruta | Descripción |
|------|-------------|
| `/` | Landing en **módulos** (Inicio, Productos, Servicios, Casos, Proceso, Contacto) con menú fijo. Un módulo visible a la vez; todos están en el HTML y se abren por hash (`/#casos`). Ver `app/_components/SiteShell.tsx` |
| `/validador` | Validador de documentos (requiere auth Supabase) |
| `/facturas` | Extractor de facturas (requiere auth Supabase) |
| `/articulos`, `/articulos/[slug]` | Artículos SEO: archivos `content/articulos/*.md` con `estado: publicado`. Los genera `npm run articulo:generar` (Claude) o la tarea programada de Claude (diaria, 2 a.m. CDMX), que abre un PR; el merge los publica. **No usar `/blog`** (ruta sensor del Laberinto) Visitas por artículo (personas, IA, buscadores y de dónde llegan) en `/admin/articulos`: el middleware escribe en `articulo_visitas` (migración 0048, aparte del Laberinto; sin IP, solo HMAC de IP + día; no cuenta la sesión de admin; RLS sin políticas) |
| `/fotos` | Validador de fotografías (requiere auth Supabase) |

#### Públicas (noindex — compartidas con clientes)
| Ruta | Descripción |
|------|-------------|
| `/cliente/[slug]` | Panel de estado del proyecto para el cliente |
| `/propuesta/[slug]` | Cotización con formato Baldo si el slug empieza con `c-` (solo aprobada o después; PDF con el botón de imprimir). Otros slugs: propuestas anteriores |

#### Admin privadas (JWT httpOnly cookie `nasus_admin`)
| Ruta | Descripción |
|------|-------------|
| `/admin/login` | Acceso con ADMIN_EMAIL + ADMIN_PASSWORD |
| `/admin` | Dashboard: stats, clientes recientes |
| `/admin/clientes` | CRM — lista de clientes con fases |
| `/admin/clientes/[slug]` | Detalle: milestones, endpoints, notas |
| `/admin/cotizaciones` | Cotizador: Claude (Opus 5.5) redacta el borrador con el contexto del lead; la persona pone precios, agrega demo y aprueba (ver §4 «Cotizador») |
| `/admin/cotizaciones/anteriores`, `/admin/propuestas` | Flujo anterior (crm_quotes → crm_proposals, tarifas por hora + revisor) y generador viejo: solo histórico, fuera del menú |

#### API Endpoints
| Ruta | Descripción |
|------|-------------|
| `POST /api/assistant` | Asistente de voz (respaldo en texto) — Claude + ElevenLabs TTS (público, 5/IP/hora) |
| `POST /api/live/session` | Asistente de voz en vivo (tarjeta `VoiceCard` en Inicio; sin botón flotante en `/`) — GPT-Live por WebRTC. Acepta `lang` opcional (auto por defecto). Reserva presupuesto en Supabase (`live_reserve`, migración 0020) antes de abrir sesión; falla cerrado |
| `POST /api/validate` | Validación de documentos generales |
| `POST /api/validate-photo` | Validación de fotografías |
| `POST /api/facturas/extract` | Extracción de facturas PDF → JSON/Excel |
| `POST /api/uag/validate` | Validación de documentos UAG (B2B, API key) |
| `POST /api/admin/login` | Autenticación admin |
| `POST /api/admin/logout` | Cierre de sesión admin |
| `POST /api/admin/propuestas/generar` | Generación de propuesta con Claude streaming |
| `GET/POST /api/admin/propuestas` | Guardar/listar propuestas |

---

### 3. Stack Tecnológico

| Capa | Tecnología |
|------|-----------|
| Frontend | Next.js 16.2.4 (App Router) + Tailwind CSS v4 + TypeScript |
| Auth usuarios | Supabase Auth (SSR, cookies) |
| Auth admin | JWT propio con Web Crypto API (httpOnly cookie) |
| Base de datos | Supabase (PostgreSQL) |
| IA — LLM principal | Claude Haiku 5.5 (`claude-haiku-5-5`) — agente de WhatsApp, modo admin, CRM (cotizaciones, propuestas). Sin pensamiento (`thinking: disabled`) en esas rutas. Documentos, fotos, facturas, UAG y voz siguen en Sonnet. El **cotizador** usa Opus 5.5 (`claude-opus-5-5`, una llamada por borrador o ajuste) |
| IA — Groq (opcional) | `openai/gpt-oss-120b`, apagado por defecto. Solo se usa con `LLM_PREFER_GROQ=true` (+ `GROQ_API_KEY`), y cae a Claude si falla |
| Voz | OpenAI GPT-Live (`gpt-live-1.1`, WebRTC, backend `gpt-5.6-luna`). Respaldo: Web Speech API (STT) + Claude + ElevenLabs TTS |
| WhatsApp | Meta Cloud API (webhook, mensajes) |
| Verificación ext. | Didit API (validación CURP en base de datos oficial) |
| Eventos/Ticketing | Zoho Backstage (OAuth, crear órdenes con UTM tracking) — experimento rápido |
| Despliegue | Vercel (Edge + Node.js runtime según ruta) |
| Exports | SheetJS (XLSX) |

**Tokens de diseño (landing: oscuro por defecto; el tema claro `.theme-light` quedó disponible, sin usarse):**
- Papel: `#f6f3ec` · Tinta: `#0d0d14` · Dorado (texto): `#94702f` · Cian (texto): `#007f89`
- Tipografía: títulos en **Chakra Petch** (letra de bloque con esquinas cortadas, a juego con el logo) y texto en **Space Mono**. Todos los `h1`–`h3` de la landing usan `--font-display` (ver `app/globals.css`).
- El tema claro vive en `.theme-light` (`app/globals.css`): reasigna las variables de Tailwind (`--color-white`, `--color-zinc-*`) y ajusta los colores arbitrarios. Fondo animado "espacial arcade" en `SpaceSketch.tsx` (constelación + piezas de Tetris + nave pixelada); órbitas en `OrbitSketch.tsx`; logo (lápiz + corchetes) en `Logo.tsx`. Etiquetas pequeñas en Silkscreen (`font-pixel`).

**Tokens de diseño (tema oscuro original):**
- Fondo: `#050508`
- Dorado: `#c4a882`
- Cian: `#00f2ff`
- Fuente mono: utilizada en UI admin y datos técnicos

---

### 4. Nasus WhatsApp Assistant — Arquitectura Groq Agent v1

**Propósito:** Calificar prospectos automáticamente, preservar contexto, detectar oportunidades reales y escalar a humano cuando sea necesario.

**Flujo general:**
```
Meta WhatsApp webhook
  ↓ (número entra)
  → preflight: consultar contexto (¿cliente?, ¿lead existente?)
  → selectProvider: ¿Groq (allowlist) o Claude?
  → [Groq Agent] o [Claude clásico]
  → detectarSolicitud / guardar_actualizar_lead
  → responder en WhatsApp
  → escalación a humano si high_intent
```

**Modelo + Provider:**
- **Todos los contactos** (prospectos y clientes) pasan por el agente con herramientas (`callGroqAgent`, nombre histórico) con **Claude Haiku 5.5** (`claude-haiku-5-5`) vía `callLLM`. El modo admin (`WHATSAPP_MASTER_ADMIN_NUMBERS`) también usa Haiku 5.5.
- **Respaldo:** si el agente falla (error o `refusal`), responde el flujo clásico sin herramientas (`responderConClaude` + `detectarSolicitud` y su ticket).
- **Groq:** apagado (plan gratuito con límites bajos; el de pago no está disponible). `WHATSAPP_AGENT_PROVIDER` / `WHATSAPP_GROQ_TEST_NUMBERS` ya no deciden la ruta. Se reactiva con `LLM_PREFER_GROQ=true`.

**Stages del Lead (calificación progresiva):**

| Stage | Descripción | Acción del Agente |
|---|---|---|
| `exploring` | Interés general, pocos datos | Preguntar sector, negocio |
| `opportunity` | Problema concreto, Nasus puede ayudar | Preguntar contexto: volumen, proceso actual |
| `qualified` | Contexto suficiente (sector, problema, volumen) | Estar listo para handoff |
| `high_intent` | Señal explícita ("quiero cotizar", "asesor", "empezar") | Marcar `requiere_humano=true`, notificar equipo, responder brevemente |

**6 Tools disponibles (Groq Agent):**

1. **`consultar_contexto_contacto`** — Obtener cliente/lead existente, historial, notas
2. **`consultar_servicios`** — Servicios que Nasus ofrece
3. **`consultar_portafolio`** — Casos públicos (CEEMI, Theia, WhatsApp Assistant)
4. **`guardar_actualizar_lead`** — Crear/actualizar lead con nueva info, cambiar stage (MANDATORIO en cada mensaje)
5. **`registrar_requerimiento`** — Formalizar solicitud/ticket de cliente
6. **`notificar_humano`** — Enviar correo a equipo cuando `high_intent`
7. **`solicitar_cotizacion`** — Pedir el borrador de cotización cuando el contacto la pide y ya hay contexto (ver «Cotizador»). Nunca da precios
8. **Pagos** (`consultar_estado_pago`, `consultar_pagos_pendientes`, `recuperar_link_pago_existente`) — solo leen o reenvían lo que creó una persona

**Tablas de Supabase (privadas, RLS activo, solo service role):**

- `whatsapp_clientes` — Clientes registrados, contexto de negocio
- `whatsapp_leads` — Prospectos en pipeline: stage, problema_descrito, nombre_empresa, resumen
- `whatsapp_mensajes` — Conversaciones persistidas (numero, contenido, direction, mediaId)
- `whatsapp_requerimientos` — Tickets formales (tipo, descripción, prioridad, estado)
- `idempotency_keys` — Prevenir duplicados en operaciones sensibles (notificar_humano, guardar_lead)

**Rate Limit:**
- Clientes registrados: 100 msg/hora
- Números desconocidos: 30 msg/hora
- El límite solo frena la respuesta automática: el mensaje siempre se guarda, y si una persona ya tomó la conversación no aplica

**Números de WhatsApp:**

| Número | Propósito | Qué es |
|---|---|---|
| `+52 33 2962 1602` | **Único número del sitio, Google Ads y mundo.nasus.lat** | Cloud API: Groq Agent + Claude califican; una persona toma el hilo desde `/admin/whatsapp` |
| `+52 33 2914 2391` | Ya no se anuncia | WhatsApp Business normal: fuera del CRM y sin atribución |

Antes (v1.0, ago-2026) los CTA comerciales iban al 2391 porque en el 1602 no podía atender una persona. Desde el inbox con handoff humano (`b5bf293`) sí puede, y mantener el 2391 dejaba a los prospectos de pago fuera del CRM. En el sitio, los enlaces de "probar el asistente" llevan `data-wa="demo"`: cuentan como demo y no disparan la conversión de Google Ads; el resto son `comercial` y sí la disparan. Cada botón manda una frase prellenada distinta (`lib/acquisition/whatsapp-phrases.ts`, sin código visible): el webhook la reconoce y liga el chat con el clic más reciente de ese botón (ventana de 30 min, `resolveAttributionByPhrase`). Además, el ID del clic viaja escondido al final del texto con caracteres de ancho cero (`lib/acquisition/invisible-id.ts`): si WhatsApp los conserva, el chat se liga al clic exacto (el webhook registra `attribution_method=invisible_id` en los logs, sin datos del mensaje); si los borra, se usa la frase. Los anuncios de Meta se atribuyen por su referral. El token `[N:...]` ya no se agrega, pero el webhook lo sigue aceptando por enlaces viejos.

**Avisos al admin por WhatsApp (`lib/whatsapp/avisos-admin.ts`, migraciones 0028–0029):**
- El 1602 le escribe a los números de `WHATSAPP_MASTER_ADMIN_NUMBERS` cuando: llega el primer mensaje de una conversación (un solo aviso: el bot ya atiende), alguien pide asesor, el lead pasa a alta intención (o el flujo clásico detecta una solicitud), o escriben en un chat que tomó una persona.
- Salvo el primer mensaje, si nadie responde desde `/admin/whatsapp` hay recordatorios a los 5 min y luego cada 5 h, hasta 20 h. Un mensaje humano en esa conversación lo cierra. Un aviso abierto por conversación; solo se reenvía si sube de importancia.
- Dentro de las 24 h desde el último mensaje del admin al 1602 va como texto; fuera, con la plantilla `WHATSAPP_AVISO_TEMPLATE` (default `aviso_contacto`, `es_MX`, 3 variables: motivo, contacto, enlace), que debe estar aprobada en Meta.
- El reloj es pg_cron en Supabase (Vercel Hobby solo permite crons diarios): cada minuto, y solo si hay un recordatorio vencido, llama a `/api/internal/whatsapp/avisos` con `x-avisos-token`, cuyo valor vive únicamente en Supabase Vault (`avisos_cron_token_valido`).
- `whatsapp_avisos_admin` no guarda PII (solo `conversation_id`); RLS sin políticas.

**Plantillas de WhatsApp (`/admin/whatsapp/plantillas`, `lib/whatsapp/templates.ts`):**
- Lista, crea (encabezado, cuerpo con `{{n}}` + ejemplos, pie, respuestas rápidas, botón de enlace) y borra plantillas en Meta con el mismo `WHATSAPP_TOKEN`, que necesita el permiso `whatsapp_business_management`. La WABA sale de `WHATSAPP_BUSINESS_ACCOUNT_ID` o de los permisos del token (`debug_token`).
- API: `GET/POST /api/admin/whatsapp/plantillas`, `DELETE /api/admin/whatsapp/plantillas/[name]`. Aceptan sesión de admin o `Authorization: Bearer NASUS_AGENT_API_KEY` (≥32 caracteres; solo en estas rutas) para que un agente (Claude) las administre.
- Crear es gratis; enviar plantillas se cobra por mensaje y Meta exige método de pago en la cuenta de WhatsApp.

**Correos automáticos del CRM (`/admin/correos`, `lib/email/`, migración 0030):**
- Salen de `news@nasus.online` por Resend (dominio verificado con DKIM y CNAME `send`/`rsend`; sin MX, para no tocar el buzón de Google). Plantillas editables con `{{nombre}}` y `{{empresa}}`; cada una nace **apagada** y solo una sesión de admin la activa.
- `transaccional` = respuesta a algo que la persona pidió (p. ej. `bienvenida` al llenar el formulario, una vez por contacto). `marketing` = solo con `crm_consent_status = granted` en canal correo; lleva enlace de baja firmado (`/baja`, HMAC con `EMAIL_UNSUBSCRIBE_SECRET` o `ADMIN_JWT_SECRET`) y `List-Unsubscribe` de un clic. Una baja se respeta en TODAS las categorías.
- Tope diario `EMAIL_DAILY_CAP` (default 100) y clave de idempotencia por envío. `email_envios` no guarda correo ni contenido, solo plantilla, contacto, resultado e ID de Resend. RLS sin políticas, nada en consola.
- Firma: texto único editable en `/admin/correos` (tabla `email_ajustes`, clave `firma`, migración 0031; API `GET/PUT /api/admin/correos/firma`). Se agrega a texto y HTML de todos los correos, antes del pie de baja; vacía = sin firma. Las plantillas no deben llevar su propia firma.
- Un agente (Claude) puede crear y editar plantillas con `NASUS_AGENT_API_KEY`, pero **no** activarlas. **Nunca** enviar prospección a quien no dio permiso.

**Cotizador (`/admin/cotizaciones`, `lib/cotizaciones/`, migración 0032, tabla `crm_cotizaciones`):**
- Formato de la cotización de Baldo (nov-2026): 1 a 3 opciones (A/B/C) con conceptos y precio sin IVA, tabla de qué incluye cada una, recomendación, avisos (p. ej. dominio no incluido), demo con enlaces, siguiente paso y términos. Componente `app/_components/cotizacion/CotizacionDoc.tsx`.
- Claude (Opus 5.5, salida estructurada `ESQUEMA_COTIZACION`) redacta en `after()` a partir del lead, los últimos 80 mensajes de WhatsApp de su número y las notas que escribe la persona; la conversación va delimitada como datos. **Los precios de la IA son sugerencia**; los totales e IVA los calcula el código. **La IA no escribe términos** (pago, ajustes, aceptación): salen de `TERMINOS_DEFAULT` y se editan por cotización.
- Estados: `generando → borrador → aprobada → enviada → aceptada | rechazada` (`error` si falló la primera redacción). Solo se edita en borrador; aprobar exige conceptos con precio y publica `/propuesta/c-…` (slug aleatorio). «Editar de nuevo» regresa a borrador con versión +1 mientras no se envíe.
- **Desde WhatsApp:** cuando el contacto pide cotización y el agente ya sabe qué quiere y de qué es su negocio, llama `solicitar_cotizacion` (necesidad + detalles; el número lo pone el servidor). `solicitarDesdeWhatsapp` crea el borrador (`origen = whatsapp`, uno abierto por lead cada 30 días) y arranca la redacción en `POST /api/internal/cotizaciones/generar` (maxDuration 300, autenticada con HMAC del id con `ADMIN_JWT_SECRET`; sin token responde 404), porque el webhook solo tiene 30 s. Al terminar, `avisarAdmin` manda «Cotización lista para validar» con el enlace al editor (texto en la ventana de 24 h; si no, plantilla `aviso_contacto`). Si la redacción se cuelga más de 6 min, el editor ofrece «Reintentar».
- **Envío y seguimiento (`lib/cotizaciones/envio.ts`, migración 0033):** al aprobar, el editor muestra asunto, correo y WhatsApp prellenados (editables; «Redactar con IA» usa Haiku 5.5, `feature = cotizador_mensajes`) y los botones «Correo + WhatsApp», «Solo correo», «Solo WhatsApp» y «Lo envío yo» (solo marca enviada). El correo sale por Gmail (`GMAIL_*`, el hilo queda en `envio_correo_ref` y «¿Respondió por correo?» lo revisa); si Gmail no autentica, por Resend con `reply_to` = `COTIZACION_REPLY_TO` → `EMAIL_REPLY_TO` → `ADMIN_EMAIL`. WhatsApp sale del 1602 solo dentro de las 24 h desde el último mensaje del contacto (fuera, el editor lo bloquea) y se guarda como mensaje humano sin pausar al bot. Enviar pasa el lead a `proposal`.
- **Seguimiento:** `/propuesta/c-…` registra `vista_at`/`vistas` (sin contar vistas previas de enlaces, bots ni la sesión de admin) y avisa al admin la primera vez. Si el contacto escribe al 1602 con una cotización `enviada` (30 días), se marca `respondio_at` y se avisa «Respondió tu cotización» (máx. cada 6 h; de inmediato si escribe «Acepto Opción X»). El cierre es manual: «Marcar aceptada» (opción) → `aceptada` y lead a `won` (actor human); «Rechazada» solo cierra la cotización. La IA nunca cierra.

**Llamadas y reuniones (`/admin/leads/[id]`, `lib/crm/interacciones*.ts`, migraciones 0034–0035, tabla `crm_interacciones`):**
- En la ficha del lead: «📞 Llamar» abre el marcador (`tel:`) y un cronómetro; «Colgué» llena la duración. «Registrar llamada/reunión» para lo que pasó fuera (resultado: realizada, no contestó, buzón, reprogramar; medio: teléfono, WhatsApp, Meet, Zoom, presencial). Las notas pueden ser sueltas o la transcripción pegada (hasta 20 000 caracteres).
- Con notas de ≥60 caracteres, Haiku 5.5 (`procesarInteraccion`, `feature = crm_interaccion_resumen`, en `after()`) escribe resumen, acuerdos y, si la persona no lo puso, el siguiente paso; **actualiza el lead** (nombre y empresa solo si estaban vacíos; sector, problema, servicio y resumen vivo se refrescan; queda en `lead_actualizado`) y avanza la etapa con `resolveGroqStage` (nunca baja, nunca `proposal`/`won`/`lost`). Si quedó en mandar cotización, `solicitarCotizacion` crea el borrador (`origen = llamada | reunion`, uno abierto por lead cada 30 días) y Opus lo redacta. Avisa al admin la primera vez (siempre para Meet/WhatsApp; para notas manuales solo si se creó cotización).
- Transcripción: botón «Subir transcripción» (.txt/.vtt/.srt, `fuente = archivo`, se limpian marcas de tiempo) o pegarla. Límite 150 000 caracteres (migración 0036).
- **Google Meet (`lib/google/meet.ts`, `/admin/transcripciones` «Reuniones», migraciones 0036–0037):** «Conectar Google» (OAuth con `GOOGLE_OAUTH_CLIENT_ID/SECRET` o los de Gmail; scopes Meet y Calendar de solo lectura; redirect `/api/admin/google/callback`, state firmado + cookie). El refresh token se guarda **solo en Supabase Vault** (`google_meet_token_guardar/leer`). pg_cron `meet-sync` cada 15 min (solo si hay token) llama `/api/internal/meet/sync` con el token de avisos: baja `conferenceRecords` terminados con transcripción, arma «Nombre: texto», busca el evento de Calendar por código de reunión y liga al lead por el correo de los invitados (`datos_estructurados.email`). Un lead → se registra y procesa; ninguno o varios → bandeja `crm_transcripciones` y aviso «Reunión sin asignar». Descartar borra el texto. Requiere Workspace con transcripción (Business Standard o superior) y habilitar Meet REST API + Calendar API en Google Cloud.
- **Llamadas por WhatsApp desde el 1602 (`lib/whatsapp/llamadas*.ts`, `app/admin/(shell)/_llamadas/Llamadas.tsx`, migración 0038, tabla `whatsapp_llamadas`):** Calling API de Meta con señalización por Graph API + webhook `calls`; el audio va por WebRTC entre el navegador del admin y Meta (el servidor solo pasa SDP, que se borran al terminar). «🟢 Llamar por WhatsApp» en la ficha del lead; las entrantes salen como aviso flotante en todo el panel (consulta cada 4 s) con Contestar (`pre_accept` → `accept`) o Rechazar. Con «Transcribir» (default) se manda `transcription` (`announcement_language = es`, propósito `PROPOSITO_TRANSCRIPCION`): Meta lo anuncia en voz alta, transcribe gratis (por ahora) y manda `call_transcription_available`; el webhook baja el JSON, arma «Nasus:/Cliente:» y llama `registrarTranscripcion(fuente = whatsapp_llamada, ref = wa_call:<id>)` + `procesarInteraccion`. Sin lead por número → bandeja `crm_transcripciones` + aviso. Entrante no contestada → aviso «Llamada perdida». No se graba audio. Error 138006 = sin permiso: botón «Pedir permiso» (mensaje interactivo `call_permission_request`, solo en la ventana de 24 h). En México las salientes usan el modelo por calidad (no exige permiso salvo que el contacto lo niegue). Requisitos en Meta: llamadas activadas en el 1602, app suscrita al campo `calls`, límite de mensajes ≥ 2000 y método de pago (las salientes se cobran por minuto; las entrantes son gratis).
- **Nasus Assistant · Básica (demo, rama aparte, apagada por defecto):** `ASISTENTE_ACTIVO=true` hace que el webhook pase primero cada mensaje a `lib/asistente/agente.ts`: solo atiende a números de un espacio o a quien escribe la palabra de alta (`ASISTENTE_PALABRA_ALTA`, default «demo inventario»); si no, el flujo de Nasus sigue igual. Alta conversacional (negocio → a qué se dedica y qué registrar) crea un espacio con prueba de 5 días y 50 movimientos. Haiku 5.5 solo elige la herramienta (registrar movimientos, consultar stock o deudas, registrar pago, resumen, agregar miembro, deshacer); las respuestas las arma el código. `ASISTENTE_ENLACE_PAGO` (opcional) es el enlace que se muestra al terminar la prueba; el cobro es manual en las primeras pruebas.
- El cotizador recibe las últimas 10 como `<llamadas_y_reuniones>` y `consultar_contexto_contacto` las 3 últimas (resumen o notas recortadas a 600) para que el bot no repregunte lo ya hablado.
- «Recordármelo» (`siguiente_at`): el mismo pg_cron de avisos (0035) despierta `/api/internal/whatsapp/avisos` cuando vence un seguimiento y `procesarSeguimientos` avisa al admin por WhatsApp una sola vez (vencidos hace más de 24 h se ignoran). «✓ Hecho» lo quita.

**Prompt caching:**
- En Haiku 5.5 el mínimo cacheable baja a ~512 tokens. El prompt clásico (~160 tokens) sigue sin cachear; el del agente (herramientas + system) puede rebasarlo. Confirmarlo con `cache_read` en `ai_usage_log` / `/admin/consumo` antes de asumir ahorro

---

### 5. Clientes Activos

#### UAG — Universidad Autónoma de Guadalajara
- **Fase:** Propuesta
- **Contacto:** Gaby Di (impulsa internamente; decisor = sistemas/admisiones)
- **Sistema:** Ping (powered by Valkiria)
- **Modalidad:** API (Modalidad B)
- **Endpoint listo:** `POST /api/uag/validate` v1.0
- **Documentos configurados:** `certificado_licenciatura`, `acta_nacimiento`, `constancia_certificado`, `fotografia`, `carta_compromiso`
- **Pendiente:** Confirmar si Ping/Valkiria soporta webhooks externos
- **Panel cliente:** `/cliente/uag`
- **API key:** `UAG_API_KEY` en variables de entorno

---

### 6. Reglas de Desarrollo

1b. **Rutas de diagnóstico** (`/api/test-*`): solo con sesión de admin (`lib/admin/require-admin.ts`); sin ella responden 404. Nunca dejar rutas que llamen a la IA o escriban datos accesibles sin autenticación.

2. **Endpoints por cliente:** Cada cliente B2B tiene su propia ruta aislada `app/api/[cliente]/`. Nunca compartir lógica de validación entre clientes distintos sin abstraer en `lib/`.

3. **Seguridad antes de deploy:** Invocar el **Agente de Seguridad** (`.cloud/agents/security.md`) para auditar cualquier cambio que toque rutas de API, auth, o manejo de imágenes.

4. **Sin PII en logs:** Nunca escribir datos personales en `console.log` / `console.error` — los logs de Vercel no tienen RLS, se retienen fuera de nuestro control y son visibles para cualquiera con acceso al proyecto. Esta parte no tiene excepciones. En los módulos de documentos y fotos tampoco se persiste: se procesan en memoria y solo se guarda tipo de documento y resultado (válido/inválido), nunca nombres, números de documento ni imágenes.

   **Excepción documentada — WhatsApp (`lib/whatsapp/store.ts`):** las conversaciones sí se guardan, incluyendo el número del contacto y el contenido de los mensajes. Es lo que permite armar los tickets de solicitud y darle contexto al hilo. Condiciones que hacen válida la excepción:
   - Solo en Postgres, en `whatsapp_mensajes` y `whatsapp_clientes`. Ambas con **RLS activo y sin políticas**: ni `anon` ni `authenticated` pueden leerlas. El único acceso es `SUPABASE_SERVICE_ROLE_KEY` desde el servidor (`lib/supabase/service.ts`).
   - **Nunca en consola.** El contenido de los mensajes y el número completo no aparecen en ningún `console.*`; los errores del módulo registran solo el mensaje de error.
   - Las imágenes no se copian: se guarda el `media_id` de Meta como referencia, no el archivo.

   **Excepción documentada — Permisos de contacto (`crm_consents`, migración 0021, `lib/crm/consents.ts`):** se guarda el correo o teléfono al que aplica cada permiso de marketing, el texto exacto aceptado, su origen y fecha. Mismas condiciones: RLS activo sin políticas (solo service role), nunca en consola, registro de solo-alta (aceptar y retirar son filas nuevas; la más reciente por canal + destino manda, vista `crm_consent_status`).
   - El permiso **nunca se pide dentro de WhatsApp** (la conversación debe ser fluida): llega por las casillas del formulario (sin marcar por defecto) o, más adelante, por un enlace en correos. Los textos viven en `lib/crm/consent-text.ts` y se guardan tal cual.
   - Si alguien escribe solo "BAJA" (o "stop", "cancelar") al 1602, se registra el retiro del permiso de WhatsApp y se confirma; cualquier otro mensaje sigue igual. Lo promete `/privacidad`.
   - Todo envío masivo (correo o plantillas de WhatsApp) debe filtrar por `crm_consent_status` con `status = 'granted'`.

   **Excepción documentada — Cotizaciones (`crm_cotizaciones`, migración 0032, `lib/cotizaciones/`):** se guarda el nombre del cliente, el contexto que escribe la persona (notas de llamadas o reuniones) y el documento de la cotización. Para redactar, el servidor lee el lead y sus mensajes de WhatsApp y los manda a Claude (Anthropic), igual que el agente de WhatsApp; no se copian a otra tabla. Mismas condiciones: RLS activo sin políticas (solo service role), nunca en consola (los errores registran solo un código). El enlace público `/propuesta/c-…` usa un slug aleatorio de 16 caracteres y solo muestra cotizaciones aprobadas.

   **Excepción documentada — Llamadas de WhatsApp (`whatsapp_llamadas`, migración 0038, `lib/whatsapp/llamadas.ts`):** se guarda el número del contacto, estado y duración de cada llamada, y mientras está abierta los SDP (llevan IPs de red; se borran al cerrar). La transcripción no se guarda aquí sino en `crm_interacciones`. Mismas condiciones: RLS activo sin políticas (solo service role), nunca en consola (solo códigos).

   **Excepción documentada — Nasus Assistant · registro web (migración 0040, `POST /api/asistente/registro`, `/asistente`):** la página es una sola pantalla sin scroll: intro con rayo → «¿Qué quieres llevar?» (Inventario, Pedidos y ventas, Citas; cambia título, saludo y ejemplos de la demo; Citas usa las herramientas de recordatorios con la agenda en el navegador) → registro (plan con botón fijo abajo → lada + número que se formatea solo, correo, negocio opcional) → Básica con tarjeta va directo a Mercado Pago; al volver, «Tu prueba ha sido activada» + WhatsApp. Mientras tanto rotan «detallitos» (`app/asistente/tips.ts`). **Desde dic-2026 el botón principal («Probar gratis en WhatsApp», también el de la demo) abre el 1602 con el texto del giro: la prueba empieza ahí, sin tarjeta; el registro con plan y tarjeta queda como enlace secundario.** **Entrada humana (12-dic-2026, `lib/asistente/giro.ts`):** de 29 personas que abrieron WhatsApp con «demo inventario» ninguna lo envió (parecía contraseña). El texto prellenado ahora es «Hola, quiero probar Nasus Assistant 5 días gratis» (+ «para mi inventario / mis pedidos y ventas / mis citas»), con la línea «Se abre WhatsApp con el mensaje listo. Sin tarjeta, cancelas cuando quieras.» bajo el botón. La prueba **empieza con ese primer mensaje** (sin preguntar el negocio: nombre provisional `NOMBRE_PROVISIONAL` = «Mi negocio», que el CRM no copia) y la bienvenida (`textoBienvenidaRapida`) invita a mandar un audio como si registrara una venta; el dueño lo nombra después con «Mi negocio se llama …» (`parseNombreNegocio`; las formas cortas solo con el nombre provisional). Disparo: «demo …» como siempre; el texto nuevo (`esIntencionPrueba`: «nasus assistant» + probar/prueba/gratis) o cualquier texto desde un botón del Assistant (ID invisible cuyo `cta_location` empieza con `asistente`) o desde un anuncio de Meta clic-a-WhatsApp cuya campaña diga «Nasus Assistant» (`esCampanaAsistente`; «WhatsApp Assistant» o «asistente» a secas no cuentan; nunca clientes ni admins) **solo en el primer contacto** (`primerContacto` en el webhook: sin historial en el 1602, no es cliente, ni admin, ni lead de la agencia; falla cerrado), para no sacar a un prospecto de la agencia del bot de ventas. Con el nombre provisional no se publica artículo, el aviso de privacidad del negocio da 404 y los correos salen como «Tu negocio vía Nasus». El alta que empieza por WhatsApp guarda la campaña del clic (`atribucionDeClic`: ID invisible del botón o referral del anuncio clic-a-WhatsApp). Quien llega con `utm_source`, `fbclid` o `gclid` no ve la animación de entrada. Cada paso se mide como `acquisition_events.event_type = asistente_paso` (migración 0057; `metadata.paso`: giro, demo_mensaje, demo_3_mensajes, whatsapp, registro_abierto, plan, registrado, registro_error), sin datos personales. Negocio vacío = el asistente lo pregunta en WhatsApp. Registrarse guarda el número en `asistente_altas` con `acepto_privacidad_at` y `origen = web` (vigencia 24 h); no envía nada: la persona abre el WhatsApp del 1602 con «demo inventario» y el alta sigue ahí. El aviso vive en `/privacidad#asistente`. Apagado con `ASISTENTE_DEMO_WEB`. Con `ASISTENTE_ENLACE_PAGO` se ofrece el paso de tarjeta antes de WhatsApp (el cobro automático con Mercado Pago es la fase siguiente).

**Nasus Assistant · audios, fotos y contraseña (migración 0045, `lib/asistente/media.ts|clave.ts`):** las notas de voz se transcriben con OpenAI (`gpt-4o-mini-transcribe`, `ASISTENTE_TRANSCRIPCION_MODEL`, `feature = asistente_audio`) y las fotos (notas, remisiones, tickets) las lee Haiku 5.5 con visión (`feature = asistente_foto`, «NADA» si no hay qué registrar); el texto resultante sigue el camino normal y la respuesta empieza con 🎤/📷 y lo que se entendió. Solo se procesa media de miembros de un espacio o de quien está en el alta (audio); en memoria, sin guardar audio, imagen ni transcripción completa. El tope diario se cuenta antes de llamar a la IA. «CONTRASEÑA clave» (solo el dueño, 6–64 caracteres sin espacios) protege tablero y Excel: se guarda solo el hash scrypt (`tablero_clave_hash`), nunca pasa por la IA ni el contexto; el tablero pide la clave una vez por dispositivo (cookie httpOnly firmada con HMAC de token + hash, ~400 días; `POST /api/asistente/[token]/acceso`, 8 intentos/15 min). Cambiarla o «QUITAR CONTRASEÑA» cierra todos los dispositivos. En cada registro ya no se repiten DESHACER ni el contador: el contador aparece solo con ≤10 movimientos restantes.

**Nasus Assistant · tablero con menú (dic-2026, `app/asistente/[token]/`, `lib/asistente/menu-tablero.ts`):** una ruta por sección (Inicio, `inventario`, `cobros`, `clientes`, `recordatorios`, `whatsapp`, `anuncios`, `articulos`, `automatizaciones`, `tablas`, `ajustes`) dentro de `_tablero/Shell.tsx` (menú lateral en compu, desplegable en celular). Todas pasan por `abrirTablero` (`_tablero/abrir.tsx`: enlace + cookie de contraseña; sin acceso devuelve el candado). El menú sale de los módulos: lo que el plan no incluye va con candado hacia `/asistente/planes`; lo que el dueño apagó desaparece y se enciende en Ajustes (`POST /api/asistente/[token]/modulos`, exige tablero con CONTRASEÑA y mismo origen, como «Tu WhatsApp»). La bandeja de WhatsApp sigue exigiendo contraseña. Una sesión de admin entra sin contraseña como «vista de soporte» (botón «Abrir tablero» en `/admin/asistente`, que también tiene «Guardar plan» para cambiar el plan sin activar). **Acceso por persona (migración 0058, `lib/asistente/sesion.ts`, `roles.ts`):** el enlace del tablero ya no basta. Cada miembro escribe TABLERO o ENTRAR a su asistente y recibe un enlace de un solo uso (15 min, `asistente_accesos` guarda solo el hash). El enlace abre `/asistente/<token>/entrar` con un botón: la vista previa de WhatsApp no lo gasta. Al tocarlo queda la cookie `nasus_sesion_<token16>` firmada (id del miembro + `sesion_version`, ~400 días). CERRAR SESIONES sube la versión: la persona sale de todos sus dispositivos, o todo el equipo si lo pide el dueño. Roles: `dueno` (todo), `encargado` (Pro y Pro Max: todo menos el equipo) y `equipo` (operación diaria, sin anuncios, artículos, automatizaciones ni módulos). Se asignan en Ajustes; cambiar el rol cierra las sesiones de esa persona. La CONTRASEÑA del dueño sigue sirviendo (la app en iPhone no recibe enlaces). Las APIs del tablero pasan por `accesoApi`. **Ayuda y chat con tu asistente (`_tablero/Ayuda.tsx`, `lib/asistente/chat-web.ts`, `POST /api/asistente/[token]/chat`):** botón flotante abajo a la derecha en todas las pantallas (lugar reservado para la mascota: `Mascota` en `Ayuda.tsx`). Abre un panel (lateral en compu, hoja inferior en celular que se cierra deslizando hacia abajo) con «Pregúntale» (el chat) y «Cómo funciona» (la ayuda de esa pantalla, de `lib/asistente/manual.ts`, con enlace al manual). Ya no ocupa lugar en el menú: `/asistente/<token>/chat` redirige a Inicio con `?ayuda=chat`; otros botones lo abren con `AbrirAyuda`. **Manual público (`/asistente/manual`):** funciones, alcance por plan (de `modulos.ts`/`core.ts`), palabras clave, cómo vincular cuentas, seguridad y recomendaciones; misma fuente que la ayuda del tablero y sin precios (viven en `planes.ts`). «Conexiones» se llama **«Tus cuentas»** en el menú (la ruta sigue siendo `conexiones`). Diseño del tablero: títulos en `--font-display`, rayo compartido (`app/asistente/_ui/Rayo.tsx`), `loading.tsx` con el rayo, entradas y paneles con clases `nt-*` de `globals.css` (solo con `prefers-reduced-motion: no-preference`); el menú del celular es un cajón lateral (portal a `body`) que se cierra deslizando a la izquierda. El chat es para todos los roles. Usa el mismo motor que WhatsApp (`manejarAsistente` con un `enviar` que devuelve la respuesta en vez de mandarla), así que respeta roles, módulos, topes diarios y presupuesto, y el administrador IA (proponer cambio → SÍ/NO, DESHACER CAMBIO) funciona igual. El número sale del miembro de la sesión (con la CONTRASEÑA, el primer dueño); el soporte de Nasus no escribe por el negocio. No se guarda la conversación: vive en `sessionStorage` del navegador (60 líneas) y en el servidor solo queda el contexto corto de 30 min que ya usa el agente. Lo asíncrono (borrador de artículo, recordatorios) sigue llegando por WhatsApp.

**Nasus Assistant · app instalable (PWA, `lib/asistente/app.ts`):** el tablero se instala como app (ícono en el celular, pantalla completa). Manifiesto por espacio en `/asistente/[token]/manifest.webmanifest` (valida el token, `start_url` y `scope` = el tablero, `no-store`, noindex); íconos en `public/asistente/`. Botón «📲 Instalar app» (`InstalarApp.tsx`): aviso del navegador en Android/Chrome, instrucciones en iPhone; oculto si ya corre instalada. `public/asistente/sw.js` (scope `/asistente/`) **no guarda nada en caché**: solo muestra «Sin conexión». En iPhone la app tiene sus propias cookies: pide la contraseña una vez. **App de Android (dic-2026, `android/`, TWA con androidbrowserhelper):** proyecto de Android Studio, paquete `mx.nasus.asistente`, abre `https://nasus.mx/app` a pantalla completa en Chrome (el contenido viene del sitio; no se republica para cambiar el tablero). `/app` (`app/app/page.tsx`, noindex) es la entrada: lee las cookies `nasus_sesion_*`/`nasus_tablero_*`, busca los espacios por prefijo de token (`espaciosPorPrefijo`) y **revalida cada una con `identificar()`**; una → redirige al tablero, varias → lista, ninguna → «Entrar con WhatsApp» (ENTRAR). Los enlaces `nasus.mx/asistente/…` (incluido el de acceso de un solo uso) abren en la app (`autoVerify`). `/.well-known/assetlinks.json` sale de `ANDROID_APP_SHA256` (huellas SHA-256 del certificado de firma de Play, separadas por coma; pública) y `ANDROID_APP_PACKAGE` (opcional); sin huella devuelve `[]` y la app muestra barra de dirección. La llave de firma (`.jks`) nunca va al repo (`android/.gitignore`); `android/` está en `.vercelignore`. Pasos en `android/README.md`. Sin App Store por ahora (iPhone: «Agregar a inicio»).

**Nasus Assistant · giro, correos y PDF (migraciones 0046–0047, `lib/asistente/giro.ts`, `correo-bienvenida.ts`, `pdf.ts`):** el giro elegido en `/asistente` (inventario, pedidos, citas) viaja al alta (`asistente_altas.giro`) y al WhatsApp con un texto prellenado por giro («demo inventario | pedidos | citas»; también «demo ventas», «demo agenda»). Con giro conocido el bot saluda según el giro y no pregunta qué quiere registrar; la bienvenida trae ejemplos del giro (`EJEMPLOS_GIRO`) y el espacio guarda `giro`. Correos del registro web (ambos transaccionales y **nacen apagados**: activarlos en `/admin/correos`): `asistente_bienvenida` sale al registrarse (una vez por número) con lo que puede pedirle al asistente según su giro y lo que incluye su plan (`bloqueBienvenidaPlan`, desde `planes.ts`; `EnvioInput.bloque`) y botón a WhatsApp (`EnvioInput.boton`); `asistente_activa_prueba` sale una vez si en 1 h no escribió. El correo vive en el alta solo para ese aviso: se borra al escribir o al enviarlo. «¿Qué me falta?» = `consultar_stock` con `faltantes` (se acabó o bajo su mínimo). El tablero descarga Excel y PDF (`/api/asistente/[token]/pdf`, pdf-lib con Helvetica: se quitan emojis; mismo acceso que el Excel). La demo web usa los recordatorios en todos los giros y sus sugerencias muestran lo que puede hacer. El resumen automático de las 8 p.m. se descartó (0047 quita sus columnas). La 0046 corrige el cron del seguimiento posventa (`greatest(cancelado_at, prueba_vence_at)`, igual que el código).

**Nasus Assistant · planes (`lib/asistente/planes.ts`, migración 0043, `/asistente/planes`; productos por plan en `PRODUCTOS_POR_PLAN`: 100 / 300 / 1,000):** única fuente de textos y precios (MXN al mes, IVA incluido): Básica $235 (autoservicio, tarjeta; `ASISTENTE_PRECIO_MXN` = precio normal y activa el paso de tarjeta), Pro $1,500 y Pro Max $2,500 (dic-2026). **Promociones por temporada** (`PROMOCIONES` en `planes.ts`, hora de México: lanzamiento hasta el 14-dic, Navidad 15–25 dic, Año Nuevo 26 dic–6 ene): Básica $140 (`precioBasicaHoy`, también lo que cobra Mercado Pago vía `precioCobro`), precio de lista tachado (`PRECIO_LISTA`: 235 / 2,730 / 5,000) con su % (−40 / −45 / −50: a mayor plan, mayor descuento) y contador (`BarraLanzamiento.tsx`, muestra la promoción vigente); fuera de fechas todo regresa solo (landing y `/asistente/planes` con `revalidate = 3600`). Precio congelado: la suscripción de Mercado Pago conserva el monto con el que se creó. Otra temporada = otra fila en `PROMOCIONES`. Inicio (dic-2026): banda de promoción arriba de todo (`BandaPromo.tsx`, marquesina con descuento y contador hacia `/asistente`; solo con promoción vigente) y hero de producto: Nasus Assistant con el eslogan «Tu negocio, en un mensaje.» como h1, CTAs «Probar gratis» y «Ver planes», precios y un chat de ejemplo (ilustrativo); la agencia («Menos trabajo manual…», contacto, capacidades) va en la sección siguiente. Pro y Pro Max (empresa mediana, soporte 24/7, se configuran con el equipo: sin cobro automático). El registro web empieza con la elección de plan (resumen corto y 5 días de prueba); elegir Pro o Pro Max guarda `plan_interes`, deja el lead en `qualified` con `requiere_humano` y avisa al admin por WhatsApp. `/asistente/planes` es el detalle completo con las reglas (`REGLAS`) y se enlaza desde el registro, el aviso del día 4 y el bloqueo de fin de prueba.

**Excepción documentada — Nasus Assistant · recordatorios (migración 0044, `asistente_recordatorios`):** «recuérdame cobrarle a Don Juan el viernes» (herramientas `recordar`, `consultar_recordatorios`, `cancelar_recordatorio`; solo en WhatsApp, no en la demo web). Se guarda el número de quien lo pidió y el texto corto (≤200). Hasta 20 pendientes por espacio. La IA propone la fecha (hora de México) y el código la valida (`parseFechaRecordatorio`: futura, ≤ 1 año). Lo envía el mismo reloj de avisos (pg_cron 0044): texto si la persona habló hace < 23 h; si no, plantilla `ASISTENTE_RECORDATORIO_TEMPLATE` (default `asistente_recordatorio`, es_MX, 1 variable). Un espacio vencido no recibe recordatorios. Textos de todas las plantillas en `docs/asistente-plantillas-meta.md`. Mismas condiciones: RLS sin políticas, nunca PII en consola.

**Excepción documentada — Nasus Assistant · CRM (migración 0042, `lib/asistente/crm.ts`):** cada registro es un lead de `whatsapp_leads` (`origin_source = assistant_web | assistant_whatsapp`, stage `opportunity`) con el negocio, la página web opcional y la atribución en `datos_estructurados.asistente`. Su ciclo es el `lifecycle`: registrado = `lead`, en prueba = `trial` (valor nuevo), pagó = `client`, canceló o venció = `former_client`; cada cambio queda en `crm_activities` (`assistant_*`). Un cliente de la agencia conserva su lifecycle. El formulario web trae una casilla opcional (sin marcar) de novedades por WhatsApp que se guarda en `crm_consents`. Posventa con plantilla y solo con permiso vigente: +2 días de «cancelado» (`ASISTENTE_SEGUIMIENTO_TEMPLATE`, default `asistente_seguimiento_2d`, es_MX, 1 variable: negocio) y +15 días (`ASISTENTE_REACTIVAR_TEMPLATE`, default `asistente_reactivar_15d`); REACTIVAR devuelve 5 días y 50 movimientos más, una sola vez. «BAJA» sigue el flujo normal de permisos. Mismas condiciones: RLS sin políticas, nunca PII en consola.

**Excepción documentada — Nasus Assistant · cobro y seguimiento (migración 0041, `lib/asistente/suscripcion.ts|avisos.ts`, `/admin/asistente`):** se guarda la atribución del registro web (canal, UTMs y solo el dominio del referrer; sin IP), el id y estado de la suscripción de Mercado Pago (`preapproval`, referencia `asi_…`) y marcas de aviso. El correo del pagador va solo a Mercado Pago, no se guarda. Con `ASISTENTE_PRECIO_MXN` y `MERCADOPAGO_ACCESS_TOKEN` el registro web crea una suscripción con 5 días de prueba y cobro mensual automático; el webhook `subscription_preapproval` (misma firma que los pagos) consulta el estado real; con tarjeta autorizada la prueba no tiene tope de movimientos y al vencer el espacio pasa a activo. «CANCELAR MEMBRESÍA» (solo el dueño) cancela la suscripción. El reloj de avisos (pg_cron 0041) manda el aviso del día 4 (texto o plantilla `ASISTENTE_AVISO_TEMPLATE`, default `asistente_aviso_prueba`, es_MX, 2 variables), activa pruebas con tarjeta terminadas y cancela suscripciones de registros que nunca empezaron (72 h). Mismas condiciones: RLS sin políticas, nunca PII en consola.

**Excepción documentada — Nasus Assistant · Básica (`asistente_*`, migración 0039, `lib/asistente/`):** demo de inventario por WhatsApp. Se guarda el número de cada miembro, el nombre del negocio y lo que dijo que quería registrar, los productos, movimientos (entradas, salidas, cobros) y, solo mientras dura la charla (30 min), las últimas 4 líneas de contexto. La conversación con el asistente (mensajes del miembro y respuestas del asistente, `sender_type = ai`, `admin_actor = asistente`) SÍ queda en `whatsapp_mensajes` (excepción de WhatsApp) para verla en `/admin/whatsapp`: sin bot de ventas ni avisos de prospecto; si una persona toma el hilo (modo `human` o `paused`) el asistente calla, se guarda lo que llegue y se avisa al admin; «Devolver a IA» lo reactiva. Recordatorios, automatizaciones y otros avisos proactivos no se copian al inbox. Cada registro SÍ es un lead del CRM (ver «Nasus Assistant · CRM»). Mismas condiciones: RLS activo sin políticas (solo service role), nunca en consola (solo códigos de error). El tablero y el Excel (`/asistente/[token]`, `/api/asistente/[token]/excel`) se abren con un enlace secreto de 64 hex (demo; con plan de pago llevará login y roles), son noindex y sin referrer.

   **Excepción documentada — Llamadas y reuniones (`crm_interacciones`, migración 0034, `lib/crm/interacciones.ts`):** se guardan las notas o transcripciones que escribe el equipo, el resumen de la IA, acuerdos y siguiente paso. También `crm_transcripciones` (migración 0036): transcripciones de Meet aún sin asignar y los correos de sus invitados; al descartarlas se borran texto y correos. Para resumir se mandan a Claude (Anthropic) con los datos básicos del lead. Mismas condiciones: RLS activo sin políticas (solo service role), nunca en consola (los errores registran solo un código).

   **Excepción documentada — Nasus Assistant · personalización (migración 0049, `lib/asistente/esquema*.ts`, `modulos.ts`, `presupuesto.ts`):** fase 1 de Pro/Pro Max (`docs/nasus-assistant-pro-promax.md`). Cada espacio guarda sus módulos (`asistente_espacios.modulos`, solo apaga lo que el plan incluye), su perfil (`perfil`) y campos y «tablas» propias como **datos**: definiciones en `asistente_campos`/`asistente_objetos`, valores en `extra jsonb` (productos, movimientos) o `asistente_registros.datos`. **La IA nunca escribe SQL**: propone un cambio, `validarCambio` lo valida (tipos, columnas reales, guardas de 50 campos por objeto y 20 objetos), el dueño confirma y `asistente_cambios` lo registra con deshacer (nada se borra: se archiva). Los valores pueden contener datos de personas (p. ej. teléfono o nombre de un cliente del negocio). Mismas condiciones: RLS sin políticas, todo filtrado por `espacio_id`, nunca en consola (solo códigos). Presupuesto de IA: ≤ 20 % del precio del plan y guarda de 100 mensajes al día por espacio (`presupuesto.ts`; al 80 % solo lo esencial, al 100 % responde texto fijo; si la lectura falla no bloquea). **Administrador IA** (`administrador.ts`, solo rol `dueno`; en Básica solo cambios de campos y hasta 5 llamadas por semana, contadas en `ai_usage_log` con `feature = asistente_personalizar`; tablas propias desde Pro): `personalizar` (Opus 5.5 diseña el cambio con salida estructurada, `feature = asistente_personalizar`; el pedido va delimitado como dato), confirmación SÍ/NO (propuesta vigente 30 min), DESHACER CAMBIO, `ver_personalizacion`, `cambiar_modulo` y `solicitar_desarrollo` (crea `whatsapp_requerimientos` con `source = asistente_admin` y avisa al admin: así entra al funnel). Las herramientas de la IA se arman con los módulos activos. El agente llena los campos propios (`extra` en `registrar_movimientos`, `datos_producto`, `registrar_en_tabla`, `consultar_tabla`; las de datos solo se ofrecen si el negocio ya tiene esos campos o tablas) y el tablero y el Excel los muestran como columnas y hojas y el PDF (hasta 4 campos propios por tabla y 6 por tabla propia; el resto, anotado, en el Excel).

   **Excepción documentada — Nasus Assistant · directorio (migración 0050, `lib/asistente/directorio.ts`, tabla `asistente_contactos`):** módulo «directorio» (Pro y Pro Max). Se llena solo: cada contraparte de un movimiento es un contacto (salida = cliente, entrada = proveedor, los dos = ambos). La ficha (qué compra o vende, cuánto, cuánto debe, última vez) se **calcula** de movimientos y pagos por nombre normalizado; no se copia. La tabla guarda solo nombre, teléfono (canónico 52+10), nota corta (≤300) y el tipo si el dueño lo dice (`guardar_contacto`; hasta 500 por espacio). Herramientas `consultar_contacto` (ficha, lista por tipo o «¿a quién le compro el azúcar?») y `guardar_contacto`, solo con el módulo encendido. Sale en tablero, Excel y PDF como «Clientes y proveedores». Mismas condiciones: RLS sin políticas, todo filtrado por `espacio_id`, nunca en consola (solo códigos).

   **Nasus Assistant · inventario avanzado (migración 0051, `lib/asistente/inventario-avanzado.ts`):** módulo «inventario_avanzado» (Pro y Pro Max), sin PII. `asistente_productos` suma `costo`, `precio` (por unidad) y `sku` (`datos_base_producto`, que también fija el mínimo). Todo lo demás se **calcula**: consumo diario (salidas de 30 días, o de los días reales si el producto es nuevo, mínimo 7), mínimo sugerido = consumo × 7 días de surtido (el del dueño manda), «pedir» = lo que cubre 14 días más el mínimo, agrupado por el proveedor que más lo surte (directorio), y margen y ganancia de 30 días (sin monto ni precio no se inventa la ganancia). Herramientas `consultar_reorden` y `consultar_margen`. Sección «Reorden y márgenes» en tablero, Excel y PDF. `costo`, `precio` y `sku` están reservados para campos propios.

   **Nasus Assistant · anuncios (migración 0052, `lib/asistente/anuncios*.ts`):** módulo «anuncios» (Pro Max), sin PII. La agencia guarda en `/admin/asistente` la cuenta de Meta (`meta_ad_account_id`) y el cliente de Google Ads (`google_ads_customer_id`) del negocio; el cliente antes comparte su cuenta con el Business Manager de Nasus (usuario del sistema de `META_ADS_ACCESS_TOKEN`) y vincula su Google Ads a la MCC (`GOOGLE_ADS_LOGIN_CUSTOMER_ID`): mismas credenciales y mismo motor que el dashboard de Nasus (`fetchMetaAdsMetrics({accountId})`, `fetchGoogleAdsMetrics({customerId})`), pero los datos van a `asistente_anuncios_metricas` (por espacio, campaña y día), nunca a `acquisition_campaign_metrics`. Cron diario `45 9 * * *` → `/api/internal/asistente/anuncios` (3 días; al conectar, 30). Un error queda como código en `anuncios_error`. Herramienta `consultar_anuncios` (7 o 30 días) y sección «Anuncios» en tablero, Excel (diario) y PDF (por campaña). Resultados (migración 0053): la sincronización también trae lo que cada plataforma atribuye a la campaña (Meta: `actions` agregadas lead, purchase, contact, complete_registration, submit_application, schedule, sin los `offsite_…` para no contar doble, más chats iniciados y valor de compras; Google: `metrics.conversions` y `conversions_value`) y el reporte muestra resultados y costo por resultado solo si hubo. Sin pixel salen en 0 y el reporte invita a conectarlo. Nasus no maneja los anuncios del cliente: el sitio web y conectar el pixel son trabajo aparte que se cobra.

   **Excepción documentada — Nasus Assistant · artículos (migración 0052, `lib/asistente/articulos*.ts`, tabla `asistente_articulos`):** módulo «seo» (Pro Max, solo el dueño). Se guarda el tema y los detalles que escribió el dueño, el número de quien lo pidió (`solicitado_por`, para mandarle el borrador) y el artículo. `pedir_articulo` (uno a la vez, 8 al mes) crea la fila y dispara `POST /api/internal/asistente/articulos` (HMAC `asistente-articulo-generar:<id>` con `ADMIN_JWT_SECRET`; sin token 404; maxDuration 300). Sonnet 5.5 (`ARTICULOS_MODEL`, `feature = asistente_articulo`) redacta solo con nombre, sector, giro y productos del negocio más el pedido, delimitados como datos; sin precios, contactos ni testimonios inventados; el código quita HTML, enlaces, imágenes y URLs. El dueño recibe la vista previa (`/n/vista/<id>?t=<HMAC vista>`, noindex, sin referrer) y responde PUBLICAR o DESCARTAR; **la IA nunca publica**. Publicado vive en `nasus.mx/n/<slug_publico>/<slug>` (el slug del negocio se fija la primera vez), entra al sitemap y avisa al admin; `/admin/asistente` puede retirarlo. Mismas condiciones: RLS sin políticas, todo filtrado por `espacio_id`, nunca en consola (solo códigos).

   **Nasus Assistant · automatizaciones (migración 0054, `lib/asistente/automatizaciones*.ts`, tabla `asistente_automatizaciones`):** módulo «automatizaciones» (Pro Max, solo el dueño). «Cuando pase esto, haz aquello» por WhatsApp: Opus 5.5 (`feature = asistente_automatizar`, pedido delimitado como dato) lo traduce a una lista cerrada —disparo `horario` (diaria/semanal/mensual, hora de México), `evento` (venta, entrada, pago; filtros de monto, producto, contraparte) o `condicion` (stock bajo, deuda vieja, días sin ventas)— y acción `avisar` (mensaje ≤200) o `reporte` (resumen, stock, faltantes, deudas, reorden, anuncios). El código valida (módulos encendidos, máx. 20 activas), el dueño confirma SÍ/NO (30 min) y puede pausar, reanudar o borrar. **Ejecutar es código, sin IA**, y solo se avisa al equipo del espacio (dueño o todos), nunca a clientes del negocio: texto dentro de la ventana de 23 h, si no la plantilla `asistente_recordatorio` con un texto genérico. Eventos: al registrar movimientos o pagos (`alRegistrar`, nunca lanza). Horarios y condiciones: pg_cron `asistente-automatizaciones` cada 5 min (solo si hay una vencida) → `/api/internal/asistente/automatizaciones` con el token de avisos; las condiciones se revisan cada hora y avisan una vez por producto o deudor hasta que se recupera (`avisadas`). Tope: 10 ejecuciones al día por automatización. Guarda el número de quien la creó; mismas condiciones: RLS sin políticas, todo filtrado por `espacio_id`, nunca en consola (solo códigos).

   **Excepción documentada — Nasus Assistant · tu propio número de WhatsApp (migración 0055, `lib/asistente/whatsapp-propio*.ts`, tablas `asistente_wa_cuentas` y `asistente_wa_mensajes`):** módulo «whatsapp_propio» (Pro). Nasus como **Tech Provider** de Meta: el dueño conecta el número de su negocio desde el tablero con el registro integrado (Embedded Signup v4, `ConectarWhatsapp.tsx`); el servidor cambia el código por el token del negocio, suscribe la app a su cuenta (`/{waba}/subscribed_apps`) y registra el número con un PIN aleatorio. **El token y el PIN viven solo en Supabase Vault** (`asistente_wa_token_guardar/leer/borrar`, secreto `asistente_wa:<phone_number_id>`). El webhook de siempre separa por `metadata.phone_number_id` **antes** de todo (`separarPayload`): lo que no es del 1602 nunca entra al CRM de Nasus; se guarda en `asistente_wa_mensajes` (número y nombre de perfil del cliente del negocio, texto; de fotos, audios y documentos solo el tipo) y avisa al dueño por el 1602 (sin el texto; máx. cada 30 min por contacto, solo dentro de su ventana de 23 h). Bandeja en `/asistente/<token>/whatsapp` (noindex): responder solo dentro de 24 h desde el último mensaje del cliente. Conectar, responder y desconectar (`POST /api/asistente/[token]/whatsapp`) exigen sesión de la persona (o la contraseña del dueño; el soporte de Nasus no responde por el negocio), cookie firmada SameSite=Lax y mismo origen; conectar y desconectar solo dueño o encargado. Apagado hasta que Meta apruebe la revisión: `ASISTENTE_WA_PROPIO=true` + `NEXT_PUBLIC_META_APP_ID` + `NEXT_PUBLIC_META_ES_CONFIG_ID` (configuración de Facebook Login for Business, variante Embedded Signup) + `META_APP_SECRET` (o `WHATSAPP_APP_SECRET`). Cada negocio paga sus mensajes a Meta con su tarjeta. v1 sin respuesta automática de IA ni coexistencia (el número deja de usarse en la app del teléfono). Mismas condiciones: RLS sin políticas, todo filtrado por `espacio_id`, nunca en consola (solo códigos).

   **Excepción documentada — Nasus Assistant · leads de su web y correos (migración 0059, `lib/asistente/leads*.ts`, tablas `asistente_leads` y `asistente_correos`):** módulos «leads» y «correos» (Pro). Cada negocio tiene una clave pública (`asistente_espacios.form_clave`, 24 hex, se cambia si llega spam): enlace directo `/f/<clave>` (noindex, para su bio) y un `<form>` HTML para pegar en su página que publica a `POST /api/f/<clave>` (sin JavaScript; también acepta JSON con CORS `*`, sin cookies). Se guarda nombre, teléfono, correo, mensaje, el **dominio** de la página de origen y un HMAC de IP + día (nunca la IP) para los límites (5 por IP/hora, 200 por negocio/día; el mismo contacto en 10 min no se duplica; honeypot `website`). Solo recibe si el módulo está encendido y el espacio no venció. Cada lead avisa a los dueños por el 1602 sin sus datos (máx. uno cada 15 min, `leads_aviso_at`; fuera de la ventana de 23 h, plantilla `asistente_recordatorio`). Tablero: «Leads de tu web» (estado nuevo/contactado/ganado/perdido, WhatsApp/teléfono, responder por correo; también rol equipo) y «Correos» (correo de respuesta del negocio, campañas, historial; dueño o encargado). Correos por Resend desde la dirección de `EMAIL_FROM` con el nombre del negocio («X vía Nasus») y `reply_to` = correo del negocio (obligatorio). **Respuesta** = a quien escribió; **campaña** = solo con la casilla marcada (nunca viene marcada; texto `textoConsentimiento` guardado con fecha) y sin baja. Todos llevan enlace de baja firmado (`/f/baja`, HMAC del id del lead, `List-Unsubscribe` de un clic); una baja corta también las respuestas. Topes por negocio `ASISTENTE_CORREOS_DIA` (20) y `ASISTENTE_CORREOS_MES` (300): la cuenta de Resend es la de Nasus. `asistente_correos` no guarda correo ni cuerpo (solo lead, tipo, asunto y resultado). La IA tiene `consultar_leads`. Aviso en `/privacidad#formularios-negocio`. Mismas condiciones: RLS sin políticas, todo filtrado por `espacio_id`, nunca en consola (solo códigos).

   **Nasus Assistant · conexiones (migración 0060, `lib/asistente/conexiones*.ts`, tabla `asistente_conexiones`, `/asistente/<token>/conexiones`):** sección del tablero para dueño y encargado (equipo no la ve). Muestra el estado de «Tu WhatsApp» y del formulario de leads, y las cuentas de anuncios (con el módulo «anuncios», Pro Max): Meta Ads, Google Ads, TikTok Ads y anuncios en ChatGPT. **El cliente solo PIDE la conexión** (`POST /api/asistente/[token]/conexiones`; Meta/Google con su ID validado por `limpiarCuentaMeta/Google`, nota opcional ≤300) y se avisa al admin. Nunca se usa directo el ID que escribe: una cuenta ya compartida con el Business Manager o la MCC de Nasus podría ser de otro cliente. La agencia lo verifica en `/admin/asistente` (bloque «Pidió conectar», con el ID ya prellenado en «Guardar y sincronizar», que marca la solicitud `atendida`) o la rechaza con un motivo que el cliente ve. TikTok y ChatGPT aún no se leen solos: «atendida» = el equipo lo trabaja con el cliente. La tarjeta solo marca error si `anuncios_error` empieza con su plataforma (`meta:`, `google:`) o `base:`. Sin PII (ids de cuentas, nota y motivo). RLS sin políticas.

   **Nasus Assistant · importar y exportar Excel (migración 0061, `lib/asistente/importar.ts` puro + `importar-store.ts`, tabla `asistente_importaciones`):** el negocio sube su .xlsx o CSV (hasta 500 filas, 2 MB, 10 al día) desde el tablero («📤 Subir Excel» en Inicio vacío, Inventario, Cobros, Clientes y Ajustes; `POST /api/asistente/[token]/importar`, dueño o encargado, o el soporte de Nasus con `origen = soporte`) o **se lo manda al asistente por WhatsApp** (el webhook pasa `documento` a `manejarAsistente`; se importa sin IA). Tipos: productos (la existencia se ajusta con un movimiento «Ajuste por Excel»), clientes y proveedores (módulo directorio), compras, ventas (con «A deber») y pagos; el tipo y las columnas se reconocen por sinónimos y hay plantillas (`/api/asistente/[token]/excel?plantilla=<tipo>`). Lectura segura: `read-excel-file` desde bytes (nunca ruta) tras revisar con `fflate` que el zip no pase de 30 MB descomprimido; `xlsx` solo escribe. Todo lo creado lleva `importacion_id`: «Deshacer» / DESHACER IMPORTACIÓN anula sus movimientos y pagos (productos y contactos se quedan) y lo importado **no cuenta** para los 50 movimientos de la prueba (`contarMovimientos`). El archivo no se guarda; la tabla solo guarda conteos (sin PII). Los nombres y teléfonos importados caen en las tablas de siempre (excepciones de Básica y directorio). Exportar por sección: `/api/asistente/[token]/excel?hoja=inventario|movimientos|cobros|clientes`. Las secciones vacías muestran «Arranque» (subir Excel, escribirlo en WhatsApp, mandar el archivo) en vez de una tabla en blanco.

   **Nasus Assistant · «Tus cuentas» con un clic y artículos con un clic (dic-2026, `lib/asistente/conexiones.ts` `SERVICIOS_NEGOCIO`/`pedidoNegocio`, `conexiones/Asistido.tsx`):** además de anuncios, «Tus cuentas» trae «Hazlo por mí» en cualquier plan (dueño o encargado; misma tabla `asistente_conexiones`, `servicio` = `whatsapp | correo | pagina_web | llamadas`, avisa al admin y se atiende en `/admin/asistente` igual que las de anuncios). WhatsApp pregunta el tipo: normal o app Business **no se pueden conectar** (se explica y se ofrece un número nuevo con API, `dato = nuevo`); API → «Conéctalo por mí» (`dato = api`) o «Conectarlo yo» (Embedded Signup, si el plan lo trae). Correo: «créame uno» o su correo (`limpiarCorreo`). Página: «házmela» (requerimiento extra) o su URL (`limpiarPagina`, solo https + dominio + ruta) y, con el módulo leads, **una línea para pegar** `<script src="https://nasus.mx/api/f/<clave>/boton" async>` (`app/api/f/[clave]/boton/route.ts`: botón flotante «Contáctanos» que abre `/f/<clave>`; no lee la página, sin cookies; la clave se crea al abrir «Tus cuentas»). Llamadas: solo la solicitud. Sin PII nueva salvo el correo del negocio y su URL en `dato`. Artículos: «✨ Escribe uno por mí» (`POST /api/asistente/[token]/articulos`, solo el dueño, sin soporte) pide sin tema (`temaAutomatico`: la redacción elige con sus datos y sin repetir títulos; tema guardado `TEMA_AUTO`) o con tema escrito; el borrador se publica o descarta desde el tablero además de por WhatsApp.

   **Nasus Assistant · cuentas automáticas (migración 0062, `lib/asistente/correo-dominio.ts`, `plugin-wordpress.ts`):** *Página:* el botón `/api/f/<clave>/boton` anota solo el dominio que lo cargó (Origin/Referer, `anotarBoton` en `after()`; escribe solo si cambió o pasaron 6 h; ignora nasus.* y vercel.app) en `boton_dominio`/`boton_visto_at`, y «Tus cuentas» marca la página «Conectada en <dominio>» si se vio en 30 días (caché `private`, para que el CDN no esconda las visitas). Pasos por plataforma (WordPress, Wix, Shopify, otra) y «Hazlo por mí» invitando a Nasus como colaborador (`ASISTENTE_SOPORTE_CORREO`; sin ella se le dice por WhatsApp). WordPress: «Descargar plugin» (`GET /api/asistente/[token]/plugin-wordpress`, dueño o encargado, módulo leads; .zip con un PHP que solo encola el script con su clave). Apps oficiales de Shopify y Wix: fase siguiente (cuentas de desarrollador y revisión). *Correo con su dominio* (módulo «correos»): `POST /api/asistente/[token]/correo-dominio` (`iniciar` | `verificar` | `quitar`; dueño o encargado, sin soporte, mismo origen) da de alta el dominio en Resend con `RESEND_API_KEY` (necesita permiso completo, no solo de envío), guarda `correo_remitente`, `correo_resend_id`, `correo_estado`, `correo_dns` (registros públicos) y muestra los DNS para copiar; al verificarse, los correos del negocio salen de su dirección con su nombre (`remitenteVerificado`) en vez de «X vía Nasus». Gmail/Hotmail no pueden ser remitente (siguen como respuesta); sin dominio = pedir dominio como trabajo aparte. Un espacio tiene a lo más un dominio (cambiarlo borra el anterior en Resend). Sin PII nueva salvo el correo del negocio. *Privacidad del negocio* (`lib/asistente/privacidad-negocio.ts`, `/f/<clave>/privacidad`, noindex): aviso modelo fijo (no lo escribe la IA) con el negocio como responsable y Nasus como encargado; dice solo lo que el sistema hace (respuesta a quien escribió; promociones solo con la casilla sin marcar; baja en cada correo; derechos ARCO al `correo_respuesta` del negocio o su formulario, y contacto@nasus.mx). Lo enlazan el formulario alojado y el `<form>` para pegar; «Tus cuentas» muestra la tarjeta «Privacidad y permisos» (copiar enlace para el pie de su página). Las páginas que hace Nasus (requerimiento extra) deben incluir aviso y casilla. Las campañas nunca salen a contactos importados de Excel ni a listas compradas.

   **Excepción documentada — Nasus Assistant · llamadas con su número (migración 0063, `lib/asistente/llamadas-negocio.ts`, tabla `asistente_wa_llamadas`):** módulo «whatsapp_propio» (Pro), mismo motor que las del 1602 (`llamadas-core.ts`, WebRTC compartido en `lib/whatsapp/webrtc.ts`) pero con el token del negocio (Vault) y en tablas del espacio. «Activar llamadas» (en «Tus cuentas» o la bandeja; dueño o encargado) hace `POST /{pnid}/settings` `calling.status = ENABLED` y marca `asistente_wa_cuentas.llamadas_activas`. `separarPayload` saca los eventos `calls` de números de negocios (`llamadas`) antes del flujo de Nasus → `procesarLlamadasNegocio`. API `GET/POST /api/asistente/[token]/llamadas` (sesión de la persona, sin soporte, mismo origen, módulo y espacio vigente): llamar (solo a contactos que ya le escribieron), preaceptar/aceptar, terminar, pedir permiso (`call_permission_request`). Las entrantes suenan en todo el tablero (`LlamadasEntrantes` en `Shell`, consulta cada 4 s); perdidas avisan al dueño por el 1602 (ventana de 23 h). Cada llamada cerrada deja una línea `tipo = llamada` en `asistente_wa_mensajes` (no abre la ventana de 24 h). Se guarda el número del cliente, estado y duración; los SDP solo mientras está abierta (lo que queda abierto sin aviso de Meta se cierra solo a los 5 min, o a las 3 h si ya estaba conectada: `cerrarVencidas`, migración 0075 también limita a una saliente abierta por espacio). Topes de abuso: máx. 5 entrantes por contacto por hora y un aviso de llamada perdida cada 30 min por negocio. Sin audio ni transcripción en v1. Meta cobra las salientes al negocio. Mismas condiciones: RLS sin políticas, todo filtrado por `espacio_id`, nunca en consola (solo códigos).

   **Excepción documentada — Nasus Assistant · redes sociales, fase 1: conectar cuentas (migración 0064, `lib/asistente/redes*.ts`, tabla `asistente_redes_cuentas`, plan en `docs/asistente-redes-sociales.md`):** módulo «redes» (desde Pro). En «Tus cuentas» → «Redes sociales» el dueño o un encargado (con su propia sesión o la CONTRASEÑA; nunca el soporte de Nasus) conecta cada red con el inicio de sesión de esa red: Facebook e Instagram (un solo permiso de Meta: páginas y cuentas profesionales ligadas; Pro), Threads (Pro), YouTube, TikTok, X, LinkedIn (perfil) y Pinterest (Pro Max). `GET /api/asistente/[token]/redes/conectar?p=<proveedor>` manda a la red con `state` = nonce + HMAC (no lleva nada del negocio) y una cookie httpOnly firmada (espacio, miembro, verificador PKCE, 10 min, `path=/api/asistente/redes/callback`); el regreso fijo `/api/asistente/redes/callback/<proveedor>` exige ambos (sin ellos no guarda nada) y vuelve a revisar que la persona siga como dueño o encargado y que el espacio no esté vencido. Meta solo se enciende con `META_REDES_CONFIG_ID` (Login for Business): se guardan solo las páginas que la persona eligió. **Los tokens van solo a Vault** (`asistente_redes_token_guardar/leer/borrar`, secreto `asistente_redes:<espacio>:<red>:<cuenta>`); un trigger lo borra al borrar la fila (desconectar o borrar el espacio). La tabla guarda id de la cuenta, nombre visible (página, @usuario o, en LinkedIn, el nombre del perfil), estado, código de error y vencimiento del permiso. Cada red se enciende a propósito con `ASISTENTE_REDES` (p. ej. `meta,google`) además de sus llaves: sin eso la tarjeta dice «Muy pronto» y ofrece «Avísame cuando esté» (`asistente_conexiones.servicio = red_<red>`, aviso al admin). Mismas condiciones: RLS sin políticas, todo filtrado por `espacio_id`, nunca en consola (solo códigos).

   **Excepción documentada — Nasus Assistant · redes sociales, fase 1B: publicador de Meta (migración 0065, `lib/asistente/publicaciones*.ts`, `publicar-meta.ts`, tabla `asistente_publicaciones`, bucket privado `asistente-redes`, `/asistente/<token>/publicaciones`):** sección «Publicaciones» (módulo «redes», Pro 20 al mes y Pro Max 60; dueño o encargado, nunca el soporte). El navegador sube la foto o el video directo al bucket con una URL firmada que emite `POST /api/asistente/[token]/publicaciones` (`subir`; ruta `<espacio>/<id>.<ext>`, imágenes ≤8 MB, videos ≤50 MB, 20 subidas al día, 10 borradores). «✨ Sugerir texto» usa Haiku 5.5 con la imagen reducida (`feature = asistente_redes_texto`, 30 al día, dentro del presupuesto; idea y datos del negocio delimitados como dato; sin precios ni datos inventados). Programar (hora sugerida 1 p.m. o 7 p.m. de México, «ahora» u otra hasta 60 días) es el SÍ de la persona; solo cuentas `conectada` de Facebook o Instagram del mismo espacio. Las imágenes se normalizan con sharp (JPEG, EXIF, 1440 px, recorte 4:5–1.91:1 para Instagram, `limitInputPixels`). pg_cron `asistente-redes-publicar` cada 5 min (solo si hay algo vencido, en proceso, borradores de >3 días o archivos huérfanos) → `/api/internal/asistente/redes/publicar` con el token de avisos: toma cada fila con un UPDATE condicional, guarda cada destino al momento y marca `intento` antes de una llamada que publica: si la corrida muere a medias, ese destino queda como `incierto` y **no se republica**. Instagram: contenedor → espera de proceso (≤45 min) → `media_publish`. El token va en el encabezado `Authorization`, nunca en la URL; errores solo `meta_<código>`; un token vencido marca la cuenta `con_error`. Al terminar se borra el archivo y se avisa a quien la creó por el 1602 (texto en 23 h; si no, `asistente_recordatorio`). **Por WhatsApp (migración 0066, `origen = whatsapp`):** foto con «publícala» (`pidePublicar`) o cualquier video (el webhook ahora pasa `video` y su pie solo al asistente) de un dueño o encargado con el módulo: el webhook solo revisa cuentas y cupo y crea el borrador (`iniciarDesdeWhatsapp`); la descarga (tope duro de bytes), el archivo, el texto de Haiku y la propuesta (cuentas y hora sugerida) van en `POST /api/internal/asistente/redes/proponer` (maxDuration 300, HMAC `asistente-redes-proponer:<id>:<media_id>` con `ADMIN_JWT_SECRET`; sin token 404), que le manda la propuesta a quien la pidió. Respuestas explícitas de esa misma persona en 30 min: PUBLICAR, PUBLICAR YA, DESCARTAR o «TEXTO: …» (nunca «sí», «ok» o «ya»: pueden responder otra pregunta; si también hay un artículo en borrador, gana lo más reciente). Una propuesta abierta por persona. **Threads (migración 0067, `publicar-threads.ts`):** mismo flujo que Instagram (contenedor → estado → `threads_publish`, `intento` solo alrededor de publicar), texto ≤ 500 (`redSinEspacio`, lo revisa `programar`), errores `threads_<código>`. Los tokens duran 60 días: al final de cada corrida del reloj (y el pg_cron despierta si alguno vence en ≤ 7 días) se renuevan hasta 5, tomando cada cuenta con UPDATE condicional (un intento cada 6 h), con tope de tiempo y solo si el espacio sigue activo; `actualizarToken` escribe la fila antes que Vault y borra el secreto si la desconectaron en medio. Se guarda el texto que escribió la persona y, mientras hace falta, el archivo (puede mostrar personas); sin datos del contacto. Mismas condiciones: RLS sin políticas, bucket sin políticas (solo service role y URLs firmadas), todo filtrado por `espacio_id`, nunca en consola (solo códigos).

   **Nasus Assistant · lanzar anuncios en Meta, fase 1: conectar la cuenta publicitaria (migración 0068, `lib/asistente/anuncios-crear.ts` puro + `anuncios-cuentas.ts`, tabla `asistente_anuncios_cuentas`, plan en `docs/asistente-anuncios-meta.md`):** módulo «anuncios» (Pro Max). En «Tus cuentas» → Anuncios, «Lanzar anuncios desde Nasus (Meta)»: el dueño o un encargado (su sesión o la CONTRASEÑA; nunca el soporte) entra con Login for Business (`META_ANUNCIOS_CONFIG_ID`, permisos `ads_management` y `ads_read`) por `GET /api/asistente/[token]/anuncios/conectar`; regresa a `/api/asistente/redes/callback/meta_ads` (misma cookie firmada y `state` que redes, atados al proveedor). Solo se guardan las cuentas que la persona eligió (`granular_scopes` vía `debug_token`), hasta 5 por espacio. **El token vive solo en Vault** (funciones de redes, clave `<espacio>:metaads:<cuenta>`; un trigger lo borra al borrar la fila). La tabla guarda id de la cuenta, nombre, moneda, zona horaria y `account_status`; sin PII. Se usa el permiso del propio negocio y no el usuario del sistema de Nasus para que un ID mal escrito nunca toque la cuenta de otro cliente. Esta fase **no crea ni gasta nada**. Topes de las fases siguientes en código (`TOPES_ANUNCIOS`: Pro Max $500 MXN diarios, $5,000 por campaña, 30 días, 3 activas). Apagado hasta App Review: `ASISTENTE_ANUNCIOS_CREAR=true` + `META_ANUNCIOS_CONFIG_ID` + llaves de la app de Meta. RLS sin políticas, todo filtrado por `espacio_id`, nunca en consola (solo códigos).

   **Nasus Assistant · lanzar anuncios en Meta, fase 2: promocionar desde el tablero (migración 0069, `lib/asistente/anuncios-campanas.ts`, tabla `asistente_campanas`, `Anuncios → Promocionar`, `GET/POST /api/asistente/[token]/anuncios/campanas`):** solo el dueño (nunca el soporte ni el encargado; incluido en Pro Max, sin cobro aparte) prepara un anuncio de tráfico o reconocimiento con imagen (≤4 MB, formato real JPEG/PNG/WEBP revisado con sharp), texto, zona (todo México, ciudad con radio o estado, buscados con el token del negocio), edad y género. `validarCampana` (puro) aplica `TOPES_ANUNCIOS`, solo cuentas MXN activas, y rechaza categorías especiales (vivienda, empleo, crédito, política). Se crea **en pausa** campaña → conjunto (`lifetime_budget` = diario × días, fin fijo) → imagen → creativo (página de Facebook de «Tus cuentas», Instagram si está) → anuncio; cada id se guarda al momento y si algo falla se borra en Meta. Encender exige escribir ANUNCIAR, re-cuenta activas con la fila tomada y fija fechas desde ese momento; si falla a medias solo vuelve a pausa con pausa confirmada. «Pausar» / «Pausar todos» (dueño o encargado) funcionan aunque el módulo esté apagado o el espacio vencido; apagar el módulo y el cron diario de anuncios pausan lo de espacios sin acceso. Token en `Authorization` + `appsecret_proof`. 10 preparaciones al día. Sin PII (ids de Meta, montos, nombre de la zona, conteos, códigos). RLS sin políticas, todo filtrado por `espacio_id`, nunca en consola.

   **Nasus Assistant · lanzar anuncios en Meta, fase 3: por WhatsApp (migración 0070, `lib/asistente/anuncios-whatsapp.ts`):** foto con «anúnciala» del dueño (Pro Max, módulo encendido) → el webhook revisa y dispara `POST /api/internal/asistente/anuncios/proponer` (HMAC de espacio + miembro + media + hora + pie con `ADMIN_JWT_SECRET`, 10 min; sin token 404; maxDuration 300) → Haiku 5.5 escribe texto y título (`feature = asistente_anuncio_texto`); monto, días, página y zona los lee **el código** del pie (`pedidoDesdePie`; por omisión $50 × 7 días en todo México) → se crea EN PAUSA con el motor y topes del tablero (`origen = whatsapp`, `wa_media` única) y se manda el resumen con el máximo. Solo **ANUNCIAR** (palabra exacta) de esa persona en 30 min desde el resumen (`propuesta_at`, migración 0071) enciende, y antes se vuelven a revisar módulo, llaves y vigencia; desde el chat del tablero con la CONTRASEÑA no se enciende; DESCARTAR borra (con publicación o artículo pendiente gana lo más reciente). «PAUSAR ANUNCIOS» (dueño o encargado) pausa todo aunque el módulo esté apagado o el espacio vencido. Sin PII nueva.

   **Nasus Assistant · pagos en línea: Mercado Pago y PayPal (migración 0074, `lib/asistente/suscripcion.ts|paypal.ts`, dic-2026):** los tres planes (Básica, Pro, Pro Max) se pagan con suscripción mensual en MXN y 5 días de prueba, en **Mercado Pago** (preapproval; Pro y Pro Max cobran `PRECIO_PRO`/`PRECIO_PROMAX`, Básica `ASISTENTE_PRECIO_MXN` con promoción) o **PayPal** (Subscriptions API; planes creados una vez con `npm run paypal:planes`, que imprime `PAYPAL_PLAN_BASICA`, `PAYPAL_PLAN_BASICA_PROMO`, `PAYPAL_PLAN_PRO`, `PAYPAL_PLAN_PROMAX`; además `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` (SENSIBLE), `PAYPAL_WEBHOOK_ID` y `PAYPAL_ENV=sandbox` para pruebas; la Básica no se ofrece por PayPal durante una promoción si falta `PAYPAL_PLAN_BASICA_PROMO`, para no cobrar un precio equivocado). `metodosPago(plan)` dice qué hay disponible según las llaves; el registro web (`POST /api/asistente/registro`, campo `proveedor`) y el tablero (**Ajustes → Membresía**, `POST /api/asistente/[token]/pagar`, solo el dueño con sesión o contraseña, nunca el soporte, mismo origen) crean la suscripción y devuelven el enlace de pago. `asistente_espacios|altas.pago_proveedor` (`mercadopago` | `paypal`) decide a qué API cancelar (CANCELAR MEMBRESÍA, `/admin/asistente`); `mp_preapproval_id` guarda el id de la suscripción de cualquiera de los dos (nombre histórico) y `mp_estado` el estado normalizado. Webhook de PayPal: `POST /api/payments/paypal/webhook` (firma comprobada con `verify-webhook-signature`; falla cerrado sin `PAYPAL_WEBHOOK_ID`; el estado real se consulta a la API, el cuerpo no decide nada). Registrar en PayPal el webhook `https://nasus.mx/api/payments/paypal/webhook` con los eventos `BILLING.SUBSCRIPTION.*`. Nasus nunca ve datos de tarjeta ni de cuenta de pago; el correo viaja solo a Mercado Pago (PayPal no lo necesita). Sin PII nueva. Aviso en `/privacidad#pagos`.

   **Nasus Assistant · Caja / punto de venta (dic-2026, `lib/asistente/caja.ts` puro + `caja-store.ts`, `/asistente/<token>/caja`, `POST /api/asistente/[token]/caja`, plan en `docs/punto-de-venta-y-llamadas.md`):** módulo «caja» (todos los planes, cualquier rol; el soporte de Nasus no cobra). Sin catálogo propio ni tablas nuevas: productos más vendidos (60 días) con precio sugerido (el del producto o el último de venta), clientes de ventas y directorio con lo que deben. Cobrar = movimientos de salida con `nota = Caja` (fiado si es Fiado o Dejó abono; el abono es un pago), así que inventario, cobros, Excel y automatizaciones lo ven igual. La venta entra completa o nada (prueba vigente con cupo, tope de productos). Ticket en el navegador para copiar o mandar por WhatsApp (no se guarda). **Fase 2a (migración 0078):** `forma_pago` (efectivo, transferencia, tarjeta) y `venta_id` en movimientos y pagos de caja; «Cobrar deuda» (pago con forma, sin productos); «Corte de hoy» (`GET` de la misma API, `corteDeCaja` puro: entró por forma de pago, vendido, fiado menos abonos; lo registrado fuera de la caja va aparte) y «Cancelar» venta del día (`accion = anular`: anula por `venta_id`; dueño y encargado cualquiera, equipo solo lo suyo). Sin PII nueva. **Fase 2b — pedidos (migración 0079, `lib/asistente/pedidos.ts` puro + `pedidos-store.ts`, tabla `asistente_pedidos`):** «📦 Apartar» (cliente obligatorio, anticipo, fecha de entrega, nota ≤300) y pestaña «Pedidos» (apartado → listo → entregado | cancelado; hasta 200 abiertos). Apartar no mueve inventario ni gasta movimientos de la prueba; entregar toma el pedido con UPDATE condicional y registra la venta de caja con el `venta_id` del pedido (si no entra, el pedido regresa). El anticipo es un pago con ese `venta_id`: con anticipo la venta va a cuenta por el total y el resto es abono, así el saldo cuadra; el corte marca anticipos aparte y no cuenta como deuda lo que se dejó otro día. Cancelar anula el anticipo (se da por devuelto; equipo solo lo que apartó); cancelar en el corte una entrega regresa el pedido a «listo». Por WhatsApp (módulo caja): `apartar_pedido`, `consultar_pedidos`, `cambiar_pedido`. Guarda el nombre del cliente del negocio y la nota (excepción de Básica): RLS sin políticas, todo filtrado por `espacio_id`, nunca en consola (solo códigos).

   **Excepción documentada — Llamadas telefónicas del CRM con Twilio, fase 1 (migración 0077, `lib/telefono/`, tabla `crm_telefono_llamadas`, plan en `docs/punto-de-venta-y-llamadas.md`):** «📞 Llamar por teléfono» en la ficha del lead (solo si están `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` SENSIBLE, `TWILIO_NUMERO` y `TWILIO_MI_TELEFONO`). Puente: Twilio llama primero a tu celular y al contestar marca al lead mostrando el número de Twilio (`POST /api/admin/telefono`, admin + mismo origen; una llamada abierta a la vez). Los estados llegan a `POST /api/twilio/voz/estado` (firma `X-Twilio-Signature` con el Auth Token sobre la URL pública + HMAC del id con `ADMIN_JWT_SECRET` + `AccountSid`; sin eso 404). Al cerrar deja una fila en `crm_interacciones` (`medio = telefono`, `fuente = telefono`, realizada o no contestó, duración); las notas se agregan a mano y la IA resume como siempre. Se guarda el número marcado, estado y duración; sin grabación ni audio. Mismas condiciones: RLS sin políticas, nunca en consola (solo códigos).

   **Excepción documentada — Facturación CFDI (migración 0076, `lib/facturacion/`, `/admin/facturacion`, tablas `fact_*`):** fase 2: Nasus factura a sus clientes desde el admin con Facturama (`FACTURAMA_USER`/`FACTURAMA_PASSWORD`, sandbox salvo `FACTURAMA_ENV=produccion`). Se guarda el RFC, razón social, régimen, CP y correo (opcional) de cada cliente, los datos fiscales del emisor, productos y cada comprobante (conceptos, totales, UUID del SAT). **El CSD (.cer/.key y su contraseña) no pasa por Nasus**: se sube en el panel de Facturama. Impuestos en centavos enteros por concepto; retención de ISR RESICO 1.25 % cuando el emisor es persona física 626 y el cliente persona moral. Timbrar guarda la fila como `timbrando` antes de llamar al PAC (error 4xx → `error`; red o 5xx se queda en `timbrando`, nunca se reintenta a ciegas). XML y PDF se bajan de Facturama al momento (`/api/admin/facturacion/[id]/xml|pdf`, solo admin). API `POST /api/admin/facturacion` (admin + mismo origen). Mismas condiciones: RLS sin políticas (solo service role), nunca en consola (solo códigos). Los datos fiscales personales del dueño nunca van al repo ni a la documentación.

   **Meta · revisión de la app (dic-2026):** paquete completo en `docs/meta-app-review.md` (verificaciones previas, permisos por función, cuenta de prueba, guion de videos y justificaciones). La política de privacidad cubre Meta, anuncios y eliminación de datos (`/privacidad#redes-meta`, `#eliminar-datos`; `/eliminar-datos` redirige ahí y es la URL que pide Meta).

   Al agregar un módulo nuevo que necesite persistir PII, documentar la excepción aquí con las mismas condiciones.

5. **Variables sensibles:** Solo en `.env.local` (local) y panel de Vercel (producción). Nunca en código ni en Git. `.env.local` está en `.gitignore`.

6. **Runtime por ruta:**
   - Rutas que usan `sharp` o `Buffer` → Node.js runtime (sin `export const runtime = "edge"`)
   - Rutas de API de clientes B2B → `export const maxDuration = 30` para evitar timeout en Vercel

6b. **Lecturas de más de 1,000 filas:** Supabase (PostgREST) corta cada consulta en 1,000 filas aunque se pida `.limit(20000)`, sin error. Para contar o resumir tablas grandes usar `leerTodo` (`lib/supabase/paginar.ts`, páginas con `.range()` y orden que termine en `id`).

7. **Construcción local primero:** Toda la lógica se desarrolla y prueba localmente antes de hacer push. No subir código sin TypeScript limpio (`npx tsc --noEmit` sin errores).

8. **Prompt caching:** Usar `cache_control: { type: "ephemeral" }` en los system prompts de Claude para reducir costos, **verificando primero que el prompt rebase el mínimo cacheable del modelo**. Por debajo del mínimo la marca no da error: simplemente no cachea nada, en silencio.

   | Modelo | Mínimo cacheable |
   |---|---|
   | Haiku 5.5 (`claude-haiku-5-5`) | ~512 tokens (verificar en la doc de caching) |
   | Haiku 4.5 (`claude-haiku-4-5-*`) | ~4096 tokens |
   | Sonnet 4.5 / 4.6 | ~1024 tokens |

   Los prompts del webhook de WhatsApp y del asistente de voz miden ~160 tokens: **no cachean nada** y nunca lo hicieron. No asumas ahorro por tener la marca puesta — mídelo con `client.messages.countTokens()` y confírmalo con `usage.cache_read_input_tokens` en la respuesta (si sale 0 de forma consistente, no está cacheando).

   Corolario: no deformes un prompt para que sea idéntico byte a byte a otro "para compartir caché" sin haber comprobado antes que rebasa el mínimo.

---

**Excepción documentada — Registro de accesos del admin (`admin_login_log`, migración 0025, `lib/admin/login-security.ts`):** cada intento de inicio de sesión guarda fecha, resultado, un HMAC estable de la IP (`ADMIN_JWT_SECRET`), país/ciudad (headers de Vercel) y user agent. **No** se guarda la IP, ni el correo ni la contraseña escritos. RLS activo sin políticas (solo service role), nunca en consola. Sirve para (a) el límite de intentos persistente (8 fallos por red en 15 min → 429; respaldo en memoria si la base falla), (b) avisar por correo de un acceso desde un dispositivo nuevo (60 días) y de rachas de 5 fallos. La comparación de correo y contraseña es en tiempo constante.

**Excepción documentada — Consumo de IA (`ai_usage_log`, migración 0027, `lib/consumo/log.ts`):** una fila por llamada a un modelo con proveedor, modelo, función, tokens (entrada, salida, caché) y, solo para voz, los segundos reservados. **Sin contenido de mensajes, nombres ni números.** RLS activo sin políticas (solo service role), nunca en consola, el registro no se espera ni lanza (no afecta la respuesta). Lo lee `/admin/consumo`, que estima el gasto con precios aproximados de `lib/consumo/precios.ts` (verificarlos con cada proveedor). Para registrar una llamada nueva: `registrarConsumo({ provider, model, feature, ...usoAnthropic(response.usage) })`; en `callLLM` basta con pasar `feature`.

### 7. Estructura de Módulos Clave

```
lib/
  admin/
    auth.ts          — JWT sign/verify (Web Crypto, sin dependencias externas)
    data.ts          — Store en memoria: clientes, propuestas (seed: UAG)
  uag/
    engine.ts        — Orquestador de validación UAG
    types.ts         — Tipos e interfaces UAG
    prompts.ts       — Prompts para certificado, constancia, carta
    photo-config.ts  — 11 reglas de fotografía UAG
  documents/
    config/          — Configuración por tipo de documento (INE, CURP, RFC, acta…)
    DocumentEngine.ts
  photos/
    PhotoEngine.ts
    types.ts
  facturas/
    engine.ts
    excel.ts
```

---

### 8. Agentes Disponibles

- **Agente de Seguridad:** `.cloud/agents/security.md` — audita privacidad, OWASP, manejo de PII antes de deploy.
- **Arquitectura extensible:** Para agregar un nuevo tipo de documento, crear `lib/documents/config/[tipo].config.ts` siguiendo el patrón existente. Para nuevo cliente B2B, crear `app/api/[cliente]/validate/route.ts` + `lib/[cliente]/`.

---

### 9. Variables de Entorno Requeridas

#### Core
```
ANTHROPIC_API_KEY          — Claude API
NEXT_PUBLIC_SUPABASE_URL   — Supabase proyecto
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY  — Acceso privilegiado (server-side solo)
```

#### WhatsApp + Groq
```
WHATSAPP_PHONE_ID          — ID del teléfono registrado en Meta
WHATSAPP_BUSINESS_ACCOUNT_ID
WHATSAPP_ACCESS_TOKEN      — Token de acceso a Meta Cloud API
WHATSAPP_APP_SECRET        — Secret para validar firmas de webhook
WHATSAPP_VERIFY_TOKEN      — Token de verificación del webhook
WHATSAPP_AGENT_PROVIDER    — "groq" o "claude" (default: "claude")
WHATSAPP_GROQ_TEST_NUMBERS — CSV de números autorizados para Groq
```

#### Integración externa
```
DIDIT_API_KEY              — Verificación CURP en base oficial
UAG_API_KEY                — API key del cliente UAG
OPENAI_API_KEY             — Asistente de voz en vivo (GPT-Live). Solo servidor. Sin ella, el botón usa el respaldo en texto
LIVE_SESSION_SECONDS / LIVE_IP_DAILY_SESSIONS / LIVE_DAILY_SECONDS / LIVE_MONTHLY_SECONDS — Opcionales: topes de presupuesto de voz (default 90 / 4 / 2400 / 9000). Ver lib/live/config.ts
LIVE_MODEL / LIVE_BACKEND_MODEL / LIVE_VOICE — Opcionales (default gpt-live-1.1 / gpt-5.6-luna / marin)
ELEVENLABS_API_KEY         — Text-to-speech del flujo de respaldo
ELEVENLABS_VOICE_ID        — ID de la voz clonada de Nasus
ELEVENLABS_MODEL_ID        — Opcional (default: eleven_multilingual_v2)
ZOHO_CLIENT_ID             — OAuth Zoho Backstage
ZOHO_CLIENT_SECRET
ZOHO_BACKSTAGE_REFRESH_TOKEN
ZOHO_BACKSTAGE_PORTAL_ID
ZOHO_ACCOUNTS_DOMAIN       — Opcional (default: https://accounts.zoho.com)
ZOHO_API_DOMAIN            — Opcional (default: https://zohoapis.com)
NEXT_PUBLIC_META_PIXEL_ID  — Opcional: ID del Pixel de Meta (solo dígitos). Sin ella no se carga. Eventos: PageView, Lead (formulario enviado), Contact (clic comercial a WhatsApp). Sin advanced matching: nunca se mandan datos personales. Ver lib/meta/pixel.ts
NEXT_PUBLIC_META_DOMAIN_VERIFICATION — Opcional: código de verificación de nasus.lat en el Business Manager (meta tag facebook-domain-verification)
META_ADS_ACCESS_TOKEN      — Token de un usuario del sistema con permiso ads_read (SENSIBLE: solo en Vercel). Con META_ADS_ACCOUNT_ID activa la sincronización diaria de gasto, impresiones y clics por campaña (cron 9:30 UTC → /api/internal/meta-ads/sync) a acquisition_campaign_metrics con platform='meta'. También resuelve el nombre de campaña de los anuncios clic-a-WhatsApp. Ver lib/meta-ads/
META_ADS_ACCOUNT_ID        — ID de la cuenta publicitaria (con o sin prefijo act_)
WHATSAPP_BUSINESS_ACCOUNT_ID — Opcional: ID de la cuenta de WhatsApp Business (si falta, se deduce del token)
NASUS_AGENT_API_KEY        — Opcional, SENSIBLE: llave para que un agente administre plantillas por API. Sin ella solo entra la sesión de admin
EMAIL_FROM / EMAIL_REPLY_TO / EMAIL_DAILY_CAP / EMAIL_UNSUBSCRIBE_SECRET / EMAIL_TEST_TO — Opcionales de los correos del CRM (default: Nasus <news@nasus.online> / sin reply-to / 100 al día / ADMIN_JWT_SECRET / ADMIN_EMAIL)
WHATSAPP_AVISO_TEMPLATE / WHATSAPP_AVISO_TEMPLATE_LANG — Opcionales: plantilla de Meta para avisos al admin fuera de la ventana de 24 h (default aviso_contacto / es_MX)
MERCADOPAGO_INTEGRATOR_ID — Opcional: Integrator ID del Partners Program de Mercado Pago (default: el de Nasus, certificado en Checkout Pro, nov-2026). Se envía como `x-integrator-id` al crear preferencias (lib/payments/mercadopago.ts)
NEXT_PUBLIC_TIKTOK_PIXEL_ID — Opcional: ID del Pixel de TikTok (letras mayúsculas y dígitos). Sin ella no se carga. Eventos: página vista, Contact (clic comercial a WhatsApp), SubmitForm (formulario), CompleteRegistration (registro de Nasus Assistant). Sin datos personales. Ver lib/tiktok/pixel.ts. TikTok es fuente propia (`tiktok`) en el Dashboard; la sincronización de gasto está pendiente (API for Business; su secreto de app irá en `TIKTOK_BUSINESS_APP_SECRET`, no en `TIKTOK_APP_SECRET`)
TIKTOK_EVENTS_ACCESS_TOKEN — Opcional, SENSIBLE: token de la Events API del pixel (Administrador de eventos → pixel → Configuración → Generar token de acceso). Con el pixel activa el envío desde el servidor (`lib/tiktok/events-api.ts`) de Contact (clic comercial a WhatsApp, en `/api/acquisition/events`) y CompleteRegistration (`/api/asistente/registro`), con el mismo `event_id` que el navegador para no contar doble. Solo manda `ttclid` (guardado 7 días desde la URL del anuncio), la cookie `_ttp` y el user agent: nunca correo, teléfono, nombre ni IP. Nunca lanza; errores solo con código
ANDROID_APP_SHA256 / ANDROID_APP_PACKAGE — Opcionales: huellas SHA-256 del certificado de firma de la app de Android (Play Console → Integridad de la app) y paquete (default mx.nasus.asistente). Alimentan /.well-known/assetlinks.json
ASISTENTE_REDES — Opcional: proveedores de redes que ya se pueden conectar desde «Tus cuentas», separados por coma (meta, threads, google, tiktok, x, linkedin, pinterest). Cada uno además necesita sus llaves: META_REDES_APP_ID/SECRET (o META_APP_ID/META_APP_SECRET) y META_REDES_CONFIG_ID obligatoria (configuración de Facebook Login for Business: la persona elige qué páginas comparte); THREADS_APP_ID/SECRET; GOOGLE_REDES_CLIENT_ID/SECRET (o GOOGLE_OAUTH_*; pantalla de consentimiento externa); TIKTOK_CLIENT_KEY/SECRET; X_CLIENT_ID/SECRET; LINKEDIN_CLIENT_ID/SECRET; PINTEREST_APP_ID/SECRET (SENSIBLES: solo en Vercel). URL de regreso a registrar en cada app: https://nasus.mx/api/asistente/redes/callback/<proveedor>
ASISTENTE_ANUNCIOS_CREAR / META_ANUNCIOS_CONFIG_ID — Opcionales: encienden «Lanzar anuncios desde Nasus» (fase 1: conectar la cuenta publicitaria del negocio). La configuración de Facebook Login for Business debe pedir ads_management y ads_read; URL de regreso: https://nasus.mx/api/asistente/redes/callback/meta_ads
TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_NUMERO / TWILIO_MI_TELEFONO — Opcionales: llamadas telefónicas desde la ficha del lead (fase 1, puente). AUTH_TOKEN es SENSIBLE. En Twilio no hay que configurar URLs: cada llamada manda su propio callback
ADMIN_IA_MODEL — Opcional: modelo de Nasus IA en /admin/ia (default claude-haiku-5-5)
META_ADS_CAMPAIGN_MAP / META_GRAPH_VERSION — Opcionales: JSON id→nombre canónico de campaña; versión de la Graph API (default v23.0)
```

#### Admin
```
ADMIN_EMAIL                — Email de acceso al panel admin
ADMIN_PASSWORD             — Contraseña del panel admin
ADMIN_JWT_SECRET           — Secret para firmar tokens JWT httpOnly
```

---

### 10. Nasus Intelligence World

**URL:** `https://mundo.nasus.lat`

**Definición:** Subdominio independiente que funciona como experiencia interactiva / laboratorio digital de Nasus. Demuestra capacidades de IA, automatización, WhatsApp y ecosistemas de datos en una interfaz visual/interactiva única. No es una landing comercial tradicional.

**Repo:** Probablemente separado (no está en este repositorio)

**Integración:** Enlazado desde el footer de nasus.lat como "Nasus Intelligence" → "Entrar al mundo".

---

### 10b. Visibilidad para agentes de IA

- **`/llms.txt`** (`public/llms.txt`): resumen en lenguaje natural para modelos (qué hace Nasus, productos, casos, cómo trabajamos, contacto) y cómo un agente puede enviar la solicitud de su usuario con `POST /api/contact`. Mantenerlo alineado con la landing: **nada que no esté publicado** (sin precios ni plazos inventados).
- **`robots.txt`**: bienvenidos buscadores y asistentes de IA (OAI-SearchBot, ChatGPT-User, GPTBot, Claude-*, Perplexity*, Google-Extended, Applebot-Extended, Bingbot) al contenido público; `/api/contact` permitido para agentes; bloqueados `/admin`, `/api`, `/cliente`, `/propuesta`, `/pagar`, `/internal`.
- **JSON-LD** en `app/page.tsx` (`SCHEMA_ORG`): Organization con `contactPoint`, `areaServed`, `knowsAbout` y `hasOfferCatalog` construido con las mismas listas que muestra la página.
- **Atribución**: visitas desde perplexity.ai, claude.ai, gemini.google.com o copilot.microsoft.com (o `utm_source`/`attribution.source` con esos nombres o `ai_agent`) se agrupan como fuente `asistentes_ia`; ChatGPT sigue como `chatgpt`.

### 10c. Guía pública y Laberinto de Nasus (`/guia`)

- **Qué es:** 62 páginas en la raíz (46 originales + 5 de Nasus Assistant el 7-dic-2026 + 11 por pregunta el 8-dic-2026) del sitio (`nasus.mx/precios`, `/casos/ceemi`…; `/guia` es solo el índice; `lib/guia/routes.ts` = árbol, `lib/guia/content.ts` = texto; las rutas viejas `/guia/...` redirigen 308). Rutas sensor que NO deben crearse: `/pricing`, `/servicios`, `/about`, `/docs`, `/blog` (`RUTAS_SENSOR`) con la misma información pública del sitio, organizada por tema. Mismo contenido para personas y agentes (sin cloaking). Enlaces internos con `?ref=<página de origen>` y `<a>` normal (sin prefetch); canonical sin query.
- **Reglas del contenido:** solo lo ya publicado en nasus.mx (sin precios, plazos ni clientes no públicos); texto descriptivo, nunca órdenes al agente; escrito a mano, nada generado con lo que mandan terceros.
- **Registro (`laberinto_visitas`, migración 0023, `lib/guia/log.ts`):** el middleware registra cada petición a una página del árbol y a `/guia`, y al inicio `/` solo si lo visita un bot o agente (nunca navegadores ni user agents desconocidos) y a `llms.txt`, `robots.txt`, `sitemap.xml`; `app/[...slug]/page.tsx` (comodín de la raíz, dinámico: sirve las páginas del árbol y registra los 404 de las demás rutas) registra los 404 del sitio; nunca registrar desde `not-found.tsx`, que Next renderiza en cada página, excepto `/admin`, `/internal`, `/cliente`, `/propuesta`, `/pagar`, `/auth` y rutas de escáneres. Se guarda ruta, estado, tipo de visitante y agente (por user agent, `lib/guia/classify.ts`), `ref`, dominio del referer y user agent. **Sin PII:** la IP no se guarda, solo un HMAC de IP + día (`GUIA_HASH_SALT`, o `ADMIN_JWT_SECRET` si no existe). RLS sin políticas, nunca en consola.
- **Dos roles de IA (`rolIA` en `lib/guia/classify.ts`):** `agente_usuario` (ChatGPT-User, Claude-User, Perplexity-User… entra porque una persona le pidió algo a una IA: único tráfico que puede revelar intención) y `rastreador_ia` (GPTBot, ClaudeBot, OAI-SearchBot… indexan o entrenan, sin intención). GoogleOther es `buscador`, no IA. El panel los separa y el resumen diario también. La pregunta del estudio no se reformula; los hallazgos van fechados en `docs/laberinto-de-agentes.md` §15 y en la bitácora.
- **Bitácora diaria:** cron de Vercel `56 9 * * *` (3:56 CDMX) → `/api/internal/laberinto/bitacora` (`lib/guia/bitacora.ts`): resume las últimas 24 h y escribe una fila en `laberinto_bitacora` (solo conteos, agentes y rutas; nunca `ip_hash`). Sustituye a la tarea programada de Claude, que no puede recibir el conector de Supabase en esta organización.
- **Panel:** `/admin/laberinto` con dos pestañas: Visitas (404 más pedidos, ramas, agentes, archivos, caminos, últimas peticiones) y Bitácora diaria (`laberinto_bitacora`), todo en texto plano.
- **Búsqueda (fase 2, migración 0056, `lib/guia/busqueda.ts`, `app/buscar/page.tsx`):** `nasus.mx/buscar?q=` busca solo en el texto escrito a mano de la guía (título, ruta, resumen y cuerpo) y devuelve hasta 10 páginas con `?ref=buscar`. Lo más cercano a la pregunta que una persona le hizo a su IA. La consulta se guarda en `laberinto_visitas.consulta` (`origen = busqueda`) **después** de `limpiarConsulta`: tacha correos, teléfonos y números de 7+ dígitos y enlaces, quita caracteres invisibles y recorta a 200. Dato no confiable: solo texto plano en el panel y la bitácora, nunca a un modelo ni a consola. Resultados noindex; el marco de la guía lleva el enlace «Buscar» y JSON-LD `WebSite` + `SearchAction`, y `llms.txt` lo describe. El panel muestra «Búsquedas dentro del sitio» y la bitácora diaria suma búsquedas (y las de IA).
- **Páginas por pregunta (dic-2026):** además de los temas, páginas cuya ruta ya es la pregunta (`/preguntas-frecuentes/cuanto-cuesta-un-agente-de-whatsapp`, `/nasus-assistant/para-tiendas-y-abarrotes`, `…/ia-para-escuelas-y-universidades`…): si un agente entra ahí, el camino dice qué le preguntaron. Mismas reglas de contenido (solo lo publicado).
- Documento de diseño: "Laberinto de Nasus — Documento de contexto" (v0.1, 2026-11-23).

### 11. Experimento Rápido: Zoho Backstage

**Estado:** Integración rápida para captura de origen de marketing (UTM tracking)

**Propósito:** Capturar utm_source, utm_medium, utm_campaign en registros de eventos/ticketing de Zoho Backstage

**Endpoint:** `POST /api/backstage/register`

**Flujo:**
1. Formulario de registro (landing/evento) captura UTMs
2. Request a `/api/backstage/register` con firstName, lastName, email, eventId, ticketClassId, utm_*
3. Backend autentica con OAuth (refresh token) y crea orden en Zoho Backstage
4. UTMs se mapean a campos personalizados en el ticket

**Observación:** Es un experimento/POC. No es parte de la arquitectura productiva central de Nasus. Ruta separada en `app/api/backstage/`.

---

### 12. Roadmap Inmediato

#### A. Admin Nasus Interno — SIGUIENTE
**Objetivo:** Capa visual privada sobre leads, requerimientos y contexto de prospecto.

**MVP esperado:**
- Autenticación (reutilizar JWT admin existente)
- Dashboard inicial (stats, leads recientes, high_intent)
- Lista de leads filtrable por stage
- Detalle de lead: contexto, problema_descrito, mensajes recientes, requerimientos asociados
- Estados básicos de seguimiento (marcado como contactado, en progreso, etc.)

**No es:** CRM completo todavía. Solo un panel operativo sobre los datos de WhatsApp.

#### B. Revisión del Validador — DESPUÉS DEL ADMIN
**Objetivo:** Auditoría completa del flujo de documentos, facturas y fotografías.

**Alcance esperado:**
- UX/UI actual
- Flujo de usuario
- Arquitectura y modularidad
- Procesamiento de IA
- Capacidades (documentos soportados)
- Estado mobile
- Integración/presentación dentro de nasus.lat

**Entregable:** Documento de recomendaciones o trabajo de mejora (sin comprometer en esta tarea).

---
