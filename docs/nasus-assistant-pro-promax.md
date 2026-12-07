# Nasus Assistant: Básica, Pro y Pro Max (documento de diseño)

Estado: **borrador para revisión** (7-dic-2026). No hay código ni migraciones de esto todavía.
Los precios y textos públicos siguen en `lib/asistente/planes.ts` hasta que este documento se apruebe.

## 1. A quién le vendemos

Negocios pequeños y medianos que no quieren (ni pueden pagar) un CRM tipo Zoho o HubSpot: abarroteras,
refaccionarias, clínicas, veterinarias, distribuidoras, talleres. Sin especialista en CRM ni programador.
La promesa: **se mueve solo**. Escribes o hablas como hablas y el sistema registra, avisa y da seguimiento.

Principios:
- Mucho más simple que Zoho: cada negocio ve **solo los módulos que usa** (§5).
- La IA va **incluida** en el precio, con tope de uso justo por plan (§6). Se gasta solo en lo que se usa.
- Lo que Meta cobra por mensajes comerciales lo cobra Meta directo al cliente, en su propia cuenta.

## 2. Escalera de planes

| Plan | Idea | Qué incluye |
|---|---|---|
| **Básica** ($280) | Llevar el negocio | Hoy: registrar y consultar por el WhatsApp de Nasus (1602): inventario, quién me debe, recordatorios, Excel/PDF. Se autoatiende con tarjeta (Mercado Pago). |
| **Pro** ($1,500) | Operar | Todo lo de Básica + **su propio WhatsApp con la API** (bandeja, el asistente atiende y califica, una persona toma el chat) + **directorio de clientes y proveedores** + **gestión de inventario** (§4). Se configura con el equipo. |
| **Pro Max** ($2,500) | Crecer | Todo lo de Pro + **reportes de anuncios de Google y Meta** (Pixel y cuentas conectadas) + **artículos de SEO automáticos** (con aprobación). Se configura con el equipo. |

Notas:
- Un cliente de Pro que prefiera el WhatsApp normal (sin API) queda **sin bandeja ni automatización**. Se dice
  claro en `/asistente/planes` y en el alta. Conserva inventario, directorio y mensajes asistidos.
- El 1602 sigue siendo interno: canal comercial de Nasus y asistente de Básica. **Nunca** manda mensajes
  comerciales a los clientes de nuestros clientes (riesgo de bloqueo del único canal comercial).
- «Pro Max con prospección masiva por WhatsApp» **no existe**: fuera de la ventana de 24 h solo hay
  plantillas aprobadas y con permiso. El CRM se llena con tráfico que **entra** (anuncios que abren
  WhatsApp, formularios, QR, sitio).

## 3. Arquitectura: un solo Vercel y un solo Supabase (multi-negocio)

No se crea infraestructura por cliente. Cada negocio es un **espacio** (`asistente_espacios`, ya existe)
y todo dato cuelga de `espacio_id`.

Trabajo grande y oculto: hoy casi todo es de **un solo dueño (Nasus)**:
`whatsapp_leads`, `whatsapp_mensajes`, `whatsapp_conversations`, `crm_*`, `email_*`, `crm_cotizaciones`,
`crm_interacciones`, `acquisition_*` y el panel `/admin` (una sola sesión JWT). Para Pro y Pro Max hay que:

1. Agregar `espacio_id` a las tablas que el cliente usará y filtrar **siempre** por él (RLS sigue sin
   políticas; el filtro vive en el código del servidor, así que se cubre con pruebas de aislamiento:
   «el espacio A nunca ve datos del espacio B»).
2. Login y roles por negocio (dueño, equipo). Hoy el tablero usa un enlace secreto y el admin un JWT propio.
3. Perfil del negocio editable (servicios, horarios, tono, preguntas frecuentes) que alimenta el prompt del
   agente; hoy el prompt de WhatsApp es de Nasus.
4. Un solo webhook de Meta para todos los números: el `phone_number_id` decide a qué espacio pertenece el
   mensaje. El token de cada cliente se guarda en Supabase Vault (como el de Google Meet).
5. Medición por cliente: `ai_usage_log` ya tiene la columna `cliente`; se llena con el id del espacio.

## 4. Pro: lo que lleva

### 4.1 Directorio de clientes y proveedores (automático)
Semilla: `asistente_movimientos.contraparte` y `asistente_pagos.contraparte` son texto libre.
- Tabla `asistente_contactos` por espacio: tipo (cliente, proveedor, ambos), nombre normalizado, teléfono, notas.
- `contraparte` pasa a `contacto_id`. Se rellena con lo existente; el asistente resuelve nombres parecidos
  («Don Juan» y «Juan Pérez») y pregunta si hay duda.
- Ficha: cuánto compró o vendió, saldo (fiado), última compra, qué lleva siempre, avisos («hace 3 semanas que
  no compra Don Juan», «toca resurtir con tu proveedor X»).
- Mensajes asistidos: el asistente arma el texto y un enlace `wa.me`; la persona lo envía desde su WhatsApp.
- **Privacidad:** son datos de terceros (clientes de nuestros clientes). Requiere excepción nueva en
  `CLAUDE.md` §6.4 y cambio en `/privacidad#asistente`. RLS sin políticas, nada en consola.

### 4.2 Inventario tipo Zoho Inventory, movido por IA
Base: `asistente_productos` y `asistente_movimientos`. Mínimo a sumar:
- SKU, costo y precio de venta, unidad, stock mínimo (ya existe) y valor del inventario.
- **Órdenes de compra** a proveedores y **pedidos de venta** de clientes.
- Todo se alimenta por conversación (texto, audio, foto), como hoy.
- **Gancho:** el cliente escribe al WhatsApp del negocio → queda el pedido → baja del inventario → queda el
  saldo. Sin captura manual.
- Fuera del mínimo (después): almacenes múltiples, lotes, series.

### 4.3 WhatsApp propio con la API
- Nasus se vuelve **Tech Provider** de Meta (§7). El cliente trae su número; la cuenta de WhatsApp Business
  queda a su nombre y Nasus la opera con permiso.
- El mismo flujo que ya existe en `/admin/whatsapp`: prospecto o cliente entra, el asistente califica,
  una persona toma el hilo cuando hay intención real (el bot se pausa en ese hilo).

## 5. Módulos por negocio (sin choricero)

- Cada espacio tiene módulos activos (inventario, directorio, chat de WhatsApp, anuncios, SEO), con valores
  por defecto según el plan, guardados junto al plan.
- El menú muestra **solo lo activo**. Una entrada discreta «Explorar módulos» muestra lo que se puede activar.
- Las herramientas que recibe la IA se arman con los módulos activos: no ofrece lo que no tiene y manda menos
  texto por llamada (menos tokens).
- Lo que el plan incluye siempre es visible en la cuenta y en `/asistente/planes`, aunque no esté activado.
- Un módulo apagado no cuesta IA. Comunicación: «pagas el plan y solo gastas IA en lo que usas».

## 6. Costos y topes

Medición real (30 días, muestra mínima: 3 llamadas, casi todas pruebas): una llamada del asistente de
inventario ≈ 190 tokens de entrada, 115 de salida y 1,275 de caché en Haiku 5.5. Con los precios de
`lib/consumo/precios.ts` (a verificar con Anthropic) son **centavos de dólar por cada cientos de mensajes**.
Aun multiplicando por 10 por conversaciones con herramientas, 5,000 mensajes al mes ≈ 5 USD.

Lo que sí hay que medir aparte: audios (transcripción), fotos (visión), Opus (cotizador y artículos de SEO),
voz en vivo (GPT-Live; no se incluye o se topa).

Decisión: **IA incluida en el precio, tope de uso justo por plan, medido por cliente.** Al llegar al tope
se avisa y se ofrece subir de plan; nunca se corta en silencio. Los mensajes comerciales de Meta se cobran
directo al cliente en su cuenta (verificar con la tabla vigente de Meta qué conversaciones son gratis).

## 7. Meta: Tech Provider

Pasos y dependencias (según la documentación de Meta; verificar tiempos vigentes):
1. **Verificar el negocio de Nasus** (en curso; la solicitud con la constancia fiscal sigue en revisión).
2. **Revisión de la app** con acceso avanzado a `whatsapp_business_management` (video de envío de mensajes y
   manejo de plantillas; Meta indica ~24 h).
3. **Registro integrado (Embedded Signup) versión 4** dentro de `/asistente`. La v2 ya no funciona.
4. Registrar cada número dentro de los 14 días posteriores al alta del cliente.
5. Facturación: Meta cobra a la cuenta del cliente (tarjeta propia o línea de crédito que Nasus abra).
- Alternativa: plataforma intermedia (Twilio, 360dialog). Más rápido, con costo por mensaje o número y
  dependencia; **no se ha cotizado**. Recomendación: directo con Meta, porque el webhook y el agente ya existen.
- Meta no regala números: el cliente trae el suyo. Usar el número a la vez en la app de WhatsApp Business y
  en la API (coexistencia) debe verificarse antes de prometerlo.

## 8. Pro Max: lo que lleva

### 8.1 Reportes de anuncios de Google y Meta
- Hoy se usa el token propio de Nasus (`META_ADS_ACCESS_TOKEN`) y la cuenta propia de Google Ads.
- Para clientes: acceso por socio en Business Manager (Pixel y cuenta publicitaria) y vínculo con la cuenta
  de administrador de Google Ads; probablemente otra revisión de Meta para `ads_read` de terceros.
- Alta **manual al inicio** (la hace la agencia). Reportes sobre `acquisition_*`, ya multi-negocio.

### 8.2 Artículos de SEO automáticos
- Base: el generador actual (`npm run articulo:generar`, abre un PR; merge publica).
- Falta decidir dónde se publican: **ideal el dominio del cliente**; si no tiene sitio, un subdominio de Nasus
  por cliente (nunca `/blog`, que es ruta sensor del Laberinto en nasus.mx).
- Una persona aprueba antes de publicar. Los artículos no inventan datos del negocio: salen de su perfil.
- Medición de visitas por artículo: se reutiliza el modelo de `articulo_visitas` con `espacio_id`.

## 9. Fases

1. **Base multi-negocio**: `espacio_id` en tablas del CRM y WhatsApp, login por negocio, pruebas de aislamiento,
   módulos por espacio, perfil del negocio.
2. **Directorio e inventario de Pro** (no depende de Meta; se puede vender mientras Meta resuelve).
3. **WhatsApp propio**: Tech Provider, Embedded Signup, webhook multi-número, piloto con 1 cliente de confianza.
4. **Pro Max**: reportes de anuncios (alta manual) y artículos de SEO.
5. Después: correo y Meet del cliente (los permisos de Gmail y Meet para terceros probablemente exigen verificar
   la app con Google y una auditoría de seguridad), almacenes múltiples, app Android.

## 10. Pendientes de decisión

- Tope de uso justo exacto por plan (mensajes/mes) y qué pasa al rebasarlo.
- Definir bien el mínimo de inventario de Pro (§4.2).
- Dónde se publican los artículos de clientes sin sitio web (§8.2).
- Si Pro y Pro Max mantienen los precios actuales una vez medido el costo real con clientes.
- Reescribir `lib/asistente/planes.ts` y `/asistente/planes` con esta escalera **después** de aprobar el documento.
- Excepciones nuevas en `CLAUDE.md` §6.4 (contactos de terceros, tokens de WhatsApp por negocio).
