# Punto de venta (Caja) y llamadas telefónicas — plan por fases (dic-2026)

## A. Caja: punto de venta de Nasus Assistant

Idea: no se arma un catálogo aparte. La caja se alimenta de lo que el negocio ya registra (productos, ventas por WhatsApp, directorio) y cada venta queda como movimientos normales, así inventario, cobros, Excel, PDF y automatizaciones la ven igual.

| Fase | Qué | Estado |
|---|---|---|
| 1 | Pantalla «Caja» en el tablero (todos los planes, módulo `caja`, cualquier rol): productos más vendidos con precio sugerido (el del producto o el último de venta), producto nuevo desde el buscador, cliente con sugerencias y lo que debe, Pagó / Fiado / Dejó abono, ticket para copiar o mandar por WhatsApp. Respeta la prueba (la venta entra completa o no entra) y el tope de productos. | ✅ |
| 2a | Forma de pago (efectivo, transferencia, tarjeta; cambio en efectivo), «Cobrar deuda» sin vender nada y «Corte de hoy»: lo que entró por forma de pago, lo vendido, lo que quedó a deber, cada venta con «Cancelar» (anula sus movimientos y pagos; el equipo solo lo que cobró) y el corte para copiar o mandar por WhatsApp. Migración 0078 (`forma_pago`, `venta_id`). | ✅ |
| 2b | Pedidos (migración 0079, `asistente_pedidos`): «📦 Apartar» en Cobrar (cliente obligatorio, anticipo, fecha, nota) y pestaña «Pedidos» (apartado → listo → entregado o cancelado, avisar al cliente por WhatsApp, entregar con «pagó el resto» o «queda a deber»). El inventario se mueve al entregar: la venta usa el `venta_id` del pedido; el anticipo es un pago con ese id. Por WhatsApp: `apartar_pedido`, `consultar_pedidos`, `cambiar_pedido`. | ✅ |
| 3a | Folio consecutivo por negocio (migración 0080: `asistente_espacios.caja_folio` + función atómica `asistente_caja_siguiente_folio`; `folio` en movimientos y pagos de caja, también en cobros de deuda y entregas de pedidos), descuento a toda la venta en pesos o % (se reparte entre las líneas con precio; la última absorbe el redondeo, así la suma cuadra) y lector de código de barras: USB/Bluetooth escribe en el buscador + Enter, cámara con `BarcodeDetector` donde exista (Chrome en Android; la imagen no sale del teléfono). Código nuevo → el dueño o encargado lo liga a un producto (`sku`, único por negocio). | ✅ |
| 3b | Cobro con enlace o QR de Mercado Pago **del negocio** (migración 0081): el dueño conecta su cuenta con OAuth (token en Vault), la venta espera en `asistente_cobros_mp` y se registra sola al confirmarse el pago (aviso firmado + consulta a Mercado Pago, o búsqueda cada 8 s desde la caja). Nasus no cobra comisión ni toca el dinero. | ✅ código (falta crear la app de Mercado Pago y `ASISTENTE_MP_COBROS`) |
| 3c | Factura desde la venta (migración 0082): cada negocio conecta **su propia cuenta de Facturama** (usuario y contraseña de su API en Vault; su CSD y datos fiscales se suben en el panel de Facturama, nunca pasan por Nasus). En «Corte de hoy» → «Facturar» (o «Facturar venta anterior» por folio, mes en curso): CFDI 4.0 de ingreso, PUE, clave 01010101, precios con IVA incluido, retención RESICO cuando aplica. PDF/XML desde Facturama; cancelar (motivos 02 y 03). | ✅ código (falta `ASISTENTE_FACTURAS=true` y probar con una cuenta sandbox de Facturama) |
| 3d | Factura global a público en general (cierre del mes), complemento de pago para lo fiado, «pide tu factura» en línea para el cliente. | Pendiente |

## B. Llamadas telefónicas desde el CRM (Twilio)

Distinto de las llamadas por WhatsApp (que ya existen): aquí se marca a cualquier teléfono, fijo o celular.

| Fase | Qué | Requisitos |
|---|---|---|
| 1 ✅ código y migración 0077 (falta cuenta de Twilio) | «Llamar por teléfono» en la ficha del lead: Twilio llama primero a tu celular y, al contestar, conecta con el lead mostrando el número de Twilio. Estado y duración quedan en la ficha como llamada (`crm_interacciones`, medio teléfono). Sin grabación. | Cuenta de Twilio, un número de Twilio (en México pide documentos y puede tardar; uno de EE. UU. sale el mismo día), saldo. Variables: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` (sensible), `TWILIO_NUMERO`, `TWILIO_MI_TELEFONO`. |
| 2 | Llamar y contestar desde el navegador (Twilio Voice JS SDK) y entrantes al número de Twilio sonando en el panel, como las de WhatsApp. | Fase 1 + TwiML App y API Key de Twilio. |
| 3 | Grabación con aviso al inicio y transcripción → resumen de la IA, acuerdos y cotización (`procesarInteraccion`), igual que Meet y WhatsApp. | Aviso de privacidad actualizado. |
| 4 | Llamadas para negocios de Nasus Assistant (Pro). | Por definir cobro. |

Costos: Twilio cobra el número al mes y cada minuto (más caro a celular que a fijo). Verificar tarifas vigentes en su página antes de activar.
