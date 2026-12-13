# Nasus Assistant · Lanzar anuncios en Meta (plan)

Estado: dic-2026. **Construido: fase 1, conectar la cuenta publicitaria** (migración 0068) y **fase 2, promocionar desde el tablero** (migración 0069; por ahora solo el dueño prepara y enciende). Topes decididos: Pro Max hasta $500 MXN diarios y $5,000 por campaña. Pendiente decidir: si el encargado puede encender y si la gestión se cobra aparte. Hoy el módulo `anuncios` (Pro Max) solo **lee** gasto y resultados (`lib/asistente/anuncios*.ts`, migraciones 0052–0053). Este plan agrega **crear y lanzar** campañas en la cuenta publicitaria del propio negocio.

## Idea en una línea

El dueño dice «quiero anunciar esta foto, $100 diarios, 7 días, a gente de Guadalajara». Nasus arma la campaña **en pausa**, le muestra el resumen con el **monto total exacto** y solo la enciende con un «ANUNCIAR» explícito. El cobro lo hace Meta a la tarjeta del negocio. Nasus nunca paga ni adelanta dinero.

## Reglas que no se negocian

1. **La IA nunca gasta.** Propone; el código valida; el dueño confirma con la palabra exacta ANUNCIAR (nunca «sí», «ok» o «ya»), dentro de 30 min y siendo la misma persona que lo pidió. Solo rol `dueno` (encargado: opcional, que el dueño lo permita en Ajustes).
2. **Todo nace en pausa** (`status = PAUSED`). Encender es un paso aparte, con su confirmación.
3. **Topes en código**, no en el prompt:
   - presupuesto diario máximo por campaña y gasto total máximo por campaña (los fija el plan y el dueño puede bajarlos, nunca subirlos);
   - duración de 1 a 30 días, siempre con fecha de fin (`end_time`), nunca abierta;
   - hasta 3 campañas activas por espacio.
4. **Botón de pánico:** «PAUSAR ANUNCIOS» por WhatsApp o en el tablero pausa todo en Meta al momento. El dueño o un encargado pueden pausar; solo el dueño prepara y enciende.
5. **Categorías especiales bloqueadas:** vivienda, empleo, crédito y temas sociales o políticos requieren declaración y reglas aparte en Meta. En v1 se rechazan y se ofrece hacerlo con el equipo.
6. **Sin PII:** las segmentaciones son por zona, edad y género; nada de listas de clientes ni audiencias personalizadas en v1. Las campañas nunca usan contactos importados.

## Cómo se conecta la cuenta del negocio

Recomendado: **el propio negocio conecta su cuenta publicitaria** con el mismo inicio de sesión de Meta de «Tus cuentas» (Login for Business, `META_REDES_CONFIG_ID`), agregando los permisos `ads_management` y `ads_read`. El token queda **solo en Vault** por espacio, igual que redes (`asistente_redes_token_*`), y la persona elige qué cuenta publicitaria comparte.

Por qué así y no con el usuario del sistema de Nasus (el que hoy lee métricas): con el token de Nasus, un ID mal escrito podría lanzar anuncios en la cuenta de otro cliente que también la compartió con nuestro Business Manager. Con el token del negocio, solo puede tocar lo que él mismo autorizó.

La lectura de métricas actual puede seguir igual o migrar a este token después.

## Flujo

```
Dueño: foto/video + «anúnciala» (WhatsApp o tablero «Promocionar»)
        ▼
Haiku propone: objetivo, texto, zona, edad, presupuesto y días (salida estructurada)
        ▼
Código valida topes y categorías ──► rechaza o ajusta con explicación
        ▼
Se crea en Meta EN PAUSA: campaña → conjunto → creativo → anuncio
        ▼
Resumen al dueño: «$100 diarios × 7 días = $700 máx. ANUNCIAR / CAMBIA / DESCARTAR»
        ▼
ANUNCIAR ──► status ACTIVE (campaña, conjunto y anuncio)
        ▼
Meta revisa el anuncio (puede rechazarlo) ──► aviso al dueño con el resultado
        ▼
Reporte diario con el motor de lectura que ya existe; aviso al terminar
```

## Qué se crea en la Marketing API

| Pieza | Campos clave |
|---|---|
| Campaña | `objective` (ver tabla abajo), `special_ad_categories: []`, `status: PAUSED` |
| Conjunto | `daily_budget` o `lifetime_budget` (en centavos de la moneda de la cuenta), `start_time`, `end_time`, `optimization_goal`, `billing_event`, `targeting` (zona, edad, género), `promoted_object` (página) |
| Creativo | `object_story_spec` con `page_id` (+ `instagram_user_id` si aplica), imagen o video subidos a la cuenta, texto, enlace o destino |
| Anuncio | une creativo y conjunto, `status: PAUSED` |

Objetivos de v1 (pocos y entendibles para el dueño):

| Lo que el dueño quiere | Objetivo en Meta | Requisito |
|---|---|---|
| Que le escriban por WhatsApp | `OUTCOME_ENGAGEMENT` con destino WhatsApp | Número de WhatsApp Business **vinculado a su página** (lo hace el dueño con su verificación; Nasus solo guía) |
| Que visiten su página o tienda | `OUTCOME_TRAFFIC` | URL https del negocio |
| Que más gente lo conozca | `OUTCOME_AWARENESS` | Ninguno extra |

Formularios de leads de Meta (`OUTCOME_LEADS`) quedan para después: guardan datos de personas y piden su propia excepción.

## Datos (migración nueva, sin PII)

`asistente_campanas`: espacio, quién la pidió (id de miembro), cuenta publicitaria, ids de Meta (campaña, conjunto, creativo, anuncio), objetivo, presupuesto diario y total, fechas, estado (`borrador | en_pausa | activa | rechazada | terminada | pausada | error`), código de error, `confirmada_por` y `confirmada_at`, `intento` (para no duplicar si una corrida muere a medias, igual que el publicador). RLS sin políticas, todo filtrado por `espacio_id`, nunca en consola.

El archivo del creativo sale del bucket `asistente-redes` (mismo flujo de subida que Publicaciones) y se borra cuando Meta ya lo tiene.

## Lo que tiene que hacer Nasus en Meta (una sola vez)

1. Verificación del negocio de Nasus en el Business Manager (si no está completa).
2. En la app de Meta: agregar el caso de uso de Marketing API y pedir **acceso avanzado** a `ads_management` y `ads_read` en App Review, con video de la pantalla «Promocionar» y del flujo de confirmación.
3. Crear una **configuración aparte** de Login for Business solo para anuncios (`ads_management`, `ads_read`) y ponerla en `META_ANUNCIOS_CONFIG_ID`; registrar la URL de regreso `https://nasus.mx/api/asistente/redes/callback/meta_ads`.
4. Encender con `ASISTENTE_ANUNCIOS_CREAR=true`; sin ella la tarjeta no aparece y todo queda en solo lectura.

## Lo que tiene que hacer cada negocio

1. Tener cuenta publicitaria con **método de pago** (Meta le cobra directo).
2. Conectarla en «Tus cuentas» → Anuncios → «Conectar mi cuenta».
3. Para anuncios a WhatsApp: vincular su WhatsApp Business a su página de Facebook (Nasus lo explica paso a paso; si no está, ese objetivo sale bloqueado con la explicación).

## Fases

1. ✅ **Conectar la cuenta publicitaria** con el token del negocio (Vault) y mostrar sus cuentas, moneda y estado. Sin crear nada. Solo las cuentas que eligió (`granular_scopes`), hasta 5.
2. ✅ **Promocionar desde el tablero** (`lib/asistente/anuncios-campanas.ts`, `Anuncios → Promocionar`, `POST /api/asistente/[token]/anuncios/campanas`): tráfico y reconocimiento con imagen, creación en pausa, confirmación ANUNCIAR (solo el dueño), pausar y «Pausar todos» (dueño o encargado, aunque el módulo se apague), estado y gasto leídos de Meta al abrir la pantalla. Detalles:
   - presupuesto **total** (`lifetime_budget` = diario × días) con fecha de fin fija: el «máximo» que ve el dueño es el tope real;
   - solo cuentas en MXN y activas; la página de Facebook sale de «Tus cuentas» → Redes (Instagram si está conectado);
   - una creación o encendido a la vez por espacio (índice único), el tope de activas se vuelve a contar con la fila tomada;
   - si algo falla al encender, la fila solo regresa a pausa si Meta confirma la pausa; si no, queda «activa» con el error (cuenta para el tope y la alcanza el botón de pausa);
   - apagar el módulo pausa todo; el cron diario de anuncios pausa lo de espacios vencidos o sin módulo;
   - la configuración de Login for Business también debe pedir `pages_show_list` y `pages_manage_ads` para usar la página en el anuncio (confirmar en App Review).
3. ✅ **Por WhatsApp** (migración 0070, `lib/asistente/anuncios-whatsapp.ts`): foto con «anúnciala» / «promociónala» (solo el dueño, Pro Max con el módulo). El webhook revisa módulo, llaves, cuenta MXN activa, página de Facebook y el tope de 10 al día, y dispara `POST /api/internal/asistente/anuncios/proponer` (HMAC de espacio, miembro, media, hora y pie con `ADMIN_JWT_SECRET`; 10 min de vigencia; sin token 404; maxDuration 300). Ahí: foto ≤8 MB normalizada, Haiku 5.5 escribe texto y título (`feature = asistente_anuncio_texto`, dentro del presupuesto, idea delimitada como dato), **el código** lee monto, días, página y zona del pie (`pedidoDesdePie`; por omisión $50 × 7 días, todo México, reconocimiento; con página → visitas) y crea EN PAUSA con el mismo motor y topes del tablero (`origen = whatsapp`, `wa_media` única para no duplicar). Manda el resumen con el máximo; solo **ANUNCIAR** de esa persona en 30 min enciende y **DESCARTAR** borra (si también hay publicación o artículo pendiente, gana lo más reciente). «PAUSAR ANUNCIOS» (dueño o encargado) pausa todo aunque el módulo esté apagado o el espacio vencido. Videos: siguen en el tablero (fase siguiente).
4. **Anuncios a WhatsApp** (cuando la página tenga el número vinculado).
5. Después: Google Ads (API con escritura y developer token con acceso estándar), formularios de leads y audiencias.

Cada fase pasa por el agente de seguridad antes de entrar a main.

## Preguntas abiertas

- ~~¿El encargado puede encender anuncios?~~ Decidido (dic-2026): **solo el dueño** prepara y enciende; el encargado solo pausa.
- ~~¿Cobramos aparte la gestión?~~ Decidido: **va incluida en Pro Max** (el gasto en Meta lo paga el negocio con su tarjeta).
