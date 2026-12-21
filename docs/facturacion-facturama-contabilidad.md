# Facturación y contabilidad automática (Facturama + «contpaq» propio)

Estado: **fases 1 a 3 construidas**; falta la cuenta de Facturama y el visto bueno del contador. Primero para Nasus; el diseño ya es multi-cliente (toda fila cuelga de `fact_cuentas`; un negocio del Assistant sería otra cuenta con `espacio_id`). Versión «ultra» / plan Business del Assistant al final.

> Lo que dice este documento sobre las APIs de Facturama y del SAT está escrito de memoria y **hay que verificarlo contra el sandbox y con un contador antes de timbrar o declarar de verdad**. Nada de esto toca producción hasta decidirlo.

## Qué es realista y qué no

| Quieres | Cómo se hace | Realidad |
|---|---|---|
| Facturar y timbrar | API de Facturama (PAC) | Sí, completo: CFDI 4.0 de ingreso, egreso, pago, cancelación, PDF/XML. |
| Facturar solo cuando se cobra | Webhooks de Mercado Pago/PayPal ya existentes → crear CFDI (idempotente por `origen_ref`) | Sí. Se necesita el RFC del cliente: sin él, se factura al público en general (XAXX010101000) o se pide el dato. |
| Contabilidad (pólizas, balanza) | Cálculo propio sobre los CFDI emitidos y recibidos | Sí. Los **recibidos** salen de la descarga masiva del SAT. |
| Descarga masiva de CFDI recibidos | Servicio web oficial del SAT, firmado con e.firma | Sí, existe y es oficial. La e.firma va solo a Vault. |
| IVA / ISR provisional, DIOT | Cálculo propio | Sí. Reglas por régimen: **las fija un contador**, no yo. |
| **Presentar la declaración** | — | **No conozco una API pública del SAT para presentarla.** El portal exige e.firma o contraseña + CAPTCHA. Opciones: (A) Nasus calcula y deja todo listo y tú presentas en 10 min al mes; (B) un tercero autorizado con servicio de declaraciones; (C) automatizar el portal: frágil y riesgoso, **no lo recomiendo**. Empezar con (A). |

Facturama **timbra**; no declara ni lleva contabilidad. Eso lo hacemos nosotros encima de los CFDI.

## Fases

**Fase 1 — Facturar (esta rama).** Esquema (`0076`), validaciones, cálculo en centavos, cuerpo de Facturama, cliente del PAC contra sandbox. *Sin rutas públicas ni pantallas todavía* (cuando existan: sesión de admin, mismo origen y revisión del agente de seguridad). Listo cuando: una factura de prueba se timbra en el sandbox y se cancela.

**Fase 2 — Emitir de verdad.** ✅ Hecho (dic-2026): pantalla `/admin/facturacion` (emisor, clientes, productos, nueva factura con retención RESICO, lista con XML/PDF y cancelación con motivos 01–04). El CSD se sube en el panel de Facturama (no en Nasus).

**Fase 3 — Automatizar.** ✅ Construida (dic-2026, migración 0091), **apagada y sin haber timbrado nada todavía**. Reglas en `lib/facturacion/reglas.ts`, motor en `motor.ts`; descripción completa en `CLAUDE.md`.

| Circunstancia | Qué pasa |
|---|---|
| Pagan y ya dieron sus datos | Factura al momento y por correo |
| Pagan y no dieron datos | Se les pide una vez por WhatsApp; si no, entra a la factura global el día 1 |
| Dan los datos después, mismo mes | Se factura al guardarlos |
| Dan los datos con el mes cerrado | Tú decides: cancelar la global (motivo 04), facturar aparte y repetir la global |
| Persona moral y tú en RESICO | Te pregunta si lleva retención de ISR (o fijas «sin retención») |
| Extranjero, dólares, devolución parcial antes de facturar | Te espera en «Cobros» |
| Devuelven el dinero antes de facturar | No se factura |
| Devuelven el dinero ya facturado | Aviso: cancelar o nota de crédito |
| Contracargo | Igual que una devolución completa |
| Cancelación que el cliente debe aceptar | «cancelando» hasta que responda; sigue vigente |
| Se corta la conexión al timbrar | Se busca en Facturama por número de orden antes de repetir |
| Error de datos (SAT rechaza) | Te espera; si el cliente corrige sus datos, se reintenta |
| Llaves mal o sin timbres | Se detiene y se reintenta en la siguiente revisión |
| Ya la habías hecho a mano | Pregunta antes de facturar otra vez |
| Venta en parcialidades (PPD) | «Registrar pago» timbra el complemento |
| Transferencia o efectivo | «+ Pago recibido» |
| Fin de mes con pendientes | Aviso extra en los últimos 3 días |

### Para encenderla

1. **Prueba:** cuenta sandbox de Facturama con el sello de prueba; `FACTURAMA_USER` y `FACTURAMA_PASSWORD` en Vercel (sin `FACTURAMA_ENV`). En `/admin/facturacion`: emisor, una factura, su PDF/XML, cancelarla, una PPD con su pago y una nota de crédito. Ahí se confirma lo que no se pudo probar sin cuenta: la búsqueda por `OrderNumber`, la nota de crédito, el complemento y la global.
2. **Contador:** clave del SAT de la membresía y de los servicios, unidad, IVA, qué hacer con la retención de personas morales y si la global mensual va con periodicidad 04.
3. **Real:** cuenta de producción con el CSD cargado en el panel de Facturama; cambiar las dos llaves y poner `FACTURAMA_ENV=produccion`; redeploy.
4. Opcional, para que la factura salga al minuto y no en la revisión diaria: Mercado Pago → Webhooks → «Planes y suscripciones»; PayPal → evento `PAYMENT.SALE.*`; Stripe → `invoice.paid`. Las devoluciones se detectan en la revisión diaria.
5. «Encender» en `/admin/facturacion`.

**Pendiente:** contabilidad (fase 4).

**Fase 4 — Contabilidad.** Descarga masiva de recibidos (e.firma en Vault), catálogo de cuentas, pólizas automáticas, balanza, reportes; IVA acreditable.

**Fase 5 — Declarar.** Cálculo de pagos provisionales y DIOT con el criterio del contador; paquete listo para presentar (opción A). Revisar con él cada trimestre fiscal antes de confiar.

**Fase 6 — Multi-cliente / Business.** `fact_cuentas` por negocio del Assistant, API multiemisor de Facturama (CSD por emisor), módulo «facturación» en el plan Business, cobro aparte por timbres.

## Seguridad y datos

- RFC, razón social y domicilio fiscal son datos personales: RLS sin políticas, sin acceso para `anon`/`authenticated`, todo por `cuenta_id`, nada en consola (solo códigos). Al llegar la fase 2 se documenta la excepción en `CLAUDE.md` como los demás módulos.
- **CSD y e.firma (certificado, llave y contraseña): solo Vault.** Nunca en tablas, logs ni chat. Se suben desde una pantalla de admin directo al servidor.
- `FACTURAMA_USER` / `FACTURAMA_PASSWORD` (SENSIBLES, solo Vercel). `FACTURAMA_ENV=produccion` para timbrar de verdad; por omisión es sandbox.
- Idempotencia: índice único `(cuenta_id, origen, origen_ref)`: un pago nunca genera dos facturas. Estado `timbrando` antes de llamar al PAC; si la llamada muere a medias, la fila queda en `timbrando`/`error` y **no se reintenta a ciegas** (se consulta primero a Facturama).
- La IA nunca decide montos, RFC ni claves SAT; propone, el código valida y una persona confirma lo no rutinario.

## Lo que necesito de ti

1. **Régimen fiscal de Nasus** (RESICO persona física, persona moral, etc.): cambia ISR, contabilidad electrónica y qué declaraciones aplican.
2. **Cuenta sandbox de Facturama** y, cuando toque, la de producción (plan con API).
3. **Un contador** que valide fase 4 y 5 antes de depender de ellas.
4. El **CSD de Nasus** (más adelante, y solo por la pantalla segura, nunca por chat).
