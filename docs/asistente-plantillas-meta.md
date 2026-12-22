# Plantillas de WhatsApp de Nasus Assistant

Crear en Meta (Administrador de WhatsApp → Plantillas, o `/admin/whatsapp/plantillas`). Idioma **Español (México) `es_MX`**.
Los nombres deben coincidir con los del código (o cambia la variable de entorno indicada). Los textos van sin saltos de línea dobles.
Meta puede reclasificar una plantilla «Utilidad» como «Marketing» si suena promocional: por eso los avisos de cuenta y los
recordatorios no llevan ofertas.

| Nombre | Categoría | Variable de entorno | Cuándo sale |
|---|---|---|---|
| `asistente_aviso_prueba` | Utilidad | `ASISTENTE_AVISO_TEMPLATE` | Día 4: la prueba termina en menos de 24 h (si no habló en las últimas 23 h) |
| `asistente_recordatorio` | Utilidad | `ASISTENTE_RECORDATORIO_TEMPLATE` | Un recordatorio programado vence fuera de la ventana de 24 h |
| `asistente_seguimiento_2d` | Marketing | `ASISTENTE_SEGUIMIENTO_TEMPLATE` | 2 días después de cancelar, solo con permiso |
| `asistente_reactivar_15d` | Marketing | `ASISTENTE_REACTIVAR_TEMPLATE` | 15 días después de cancelar, solo con permiso |
| `noticiero_diario` | Marketing | — (fija en `lib/noticiero/core.ts`) | Resumen diario del noticiero a quien no ha escrito en 24 h. Se pide desde `/admin/noticiero` |

## 1. `asistente_aviso_prueba` (Utilidad)
**Cuerpo:**
```
Hola, te escribimos de Nasus Assistant. La prueba de {{1}} termina mañana. Para seguir usándolo revisa tus opciones en https://nasus.mx/asistente/planes. Si no quieres continuar, escribe CANCELAR MEMBRESÍA y no se cobra nada.
```
Ejemplo de {{1}}: `Distribuidora López`

## 2. `asistente_recordatorio` (Utilidad)
**Cuerpo:**
```
Recordatorio de tu asistente Nasus: {{1}}. Escríbeme cuando quieras para seguir registrando.
```
Ejemplo de {{1}}: `Cobrarle a Don Juan $450`

## 3. `asistente_seguimiento_2d` (Marketing)
**Cuerpo:**
```
Hola, gracias por probar Nasus Assistant con {{1}}. Con los planes Básica, Pro y Pro Max puedes llevar inventario, cobros, pedidos y más. Mira lo que incluye cada uno: https://nasus.mx/asistente/planes. Si ya no quieres mensajes, responde BAJA.
```
Ejemplo de {{1}}: `Distribuidora López`

## 4. `asistente_reactivar_15d` (Marketing)
**Cuerpo:**
```
Hola, ¿cómo va {{1}}? Si quieres volver a probar Nasus Assistant, te damos otros 5 días con todo tal como lo dejaste. Responde REACTIVAR y listo. Si ya no quieres mensajes, responde BAJA.
```
Ejemplo de {{1}}: `Distribuidora López`

Notas:
- Las dos de marketing solo se envían a quien marcó la casilla de novedades por WhatsApp y no ha respondido BAJA.
- Enviar plantillas se cobra por mensaje (marketing cuesta más que utilidad); Meta exige método de pago.
- Si Meta rechaza una por «variable al inicio/fin» o «demasiado parecida a marketing», conserva el sentido y reformula; el código solo manda la(s) variable(s) indicadas.
