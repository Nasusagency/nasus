# Facturación y contabilidad automática (Facturama + «contpaq» propio)

Estado: **fase 1 en construcción** (rama `claude/facturacion-base`). Primero para Nasus; el diseño ya es multi-cliente (toda fila cuelga de `fact_cuentas`; un negocio del Assistant sería otra cuenta con `espacio_id`). Versión «ultra» / plan Business del Assistant al final.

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

**Fase 2 — Emitir de verdad.** Pantalla admin (emisor, clientes, productos, nueva factura, lista), carga del CSD a Vault, XML/PDF por correo y WhatsApp, cancelación (motivos 01–04), complemento de pago (PPD) y notas de crédito.

**Fase 3 — Automatizar.** Factura al cobrar (Mercado Pago/PayPal), recurrentes, auto-factura del cliente (formulario con su RFC), conciliación de cobros contra CFDI.

**Fase 4 — Contabilidad.** Descarga masiva de recibidos (e.firma en Vault), catálogo de cuentas, pólizas automáticas, balanza, reportes; IVA acreditable.

**Fase 5 — Declarar.** Cálculo de pagos provisionales y DIOT con el criterio del contador; paquete listo para presentar (opción A). Revisar con él cada trimestre fiscal antes de confiar.

**Fase 6 — Multi-cliente / Business.** `fact_cuentas` por negocio del Assistant, API multiemisor de Facturama (CSD por emisor), módulo «facturación» en el plan Business, cobro aparte por timbres.

## Seguridad y datos

- RFC, razón social y domicilio fiscal son datos personales: RLS sin políticas, sin acceso para `anon`/`authenticated`, todo por `cuenta_id`, nada en consola (solo códigos). Al llegar la fase 2 se documenta la excepción en `CLAUDE.md` como los demás módulos.
- **CSD y e.firma (certificado, llave y contraseña): solo Vault.** Nunca en tablas, logs ni chat. Se suben desde una pantalla de admin directo al servidor.
- `FACTURAMA_USER` / `FACTURAMA_PASSWORD` (SENSIBLES, solo Vercel). `FACTURAMA_ENV=produccion` para timbrar de verdad; por omisión es sandbox.
- Idempotencia: índice único `(cuenta_id, origen, origen_ref)`: un pago nunca genera dos facturas. Estado `timbrando` antes de llamar al PAC; si la llamada muere a medias, la fila queda en `timbrando`/`error` y **no se reintenta a ciegas** (se consulta primero a Facturama).
- La IA nunca decide montos, RFC ni claves SAT; propone, el código valida y una persona confirma lo no rutinario.

## Régimen de Nasus (de la constancia de situación fiscal, nov-2026)

Persona física. Dos regímenes vigentes a la vez: **Sueldos y Salarios (605)** desde 2018 y **RESICO (626)** desde el 01-ago-2026 para la actividad de procesamiento electrónico de información y hospedaje de páginas web. (RFC, CURP y domicilio **no** van a este repositorio: se capturan en la pantalla de emisor de la fase 2.)

Obligaciones del RESICO según la constancia: pago provisional mensual de ISR y pago definitivo mensual de IVA, ambos a más tardar el **día 17** del mes siguiente, y declaración anual de ISR a más tardar el **30 de abril**. Consecuencias para el diseño (a confirmar con el contador):
- **Cálculo mensual** de ISR (sobre ingresos *efectivamente cobrados*, no facturados) y de IVA (trasladado − acreditable). Por eso el cobro y el CFDI deben quedar ligados (`origen_ref`) y la fase 4 necesita los CFDI recibidos para el IVA acreditable.
- **Retención de ISR del 1.25 %** cuando el cliente es persona moral: el cálculo y el cuerpo del CFDI ya soportan retenciones; falta decidir en qué conceptos se aplican.
- Los ingresos por sueldos van aparte y se integran en la anual; no se mezclan en la contabilidad de Nasus.
- Confirmar con el contador: tope de ingresos del RESICO, si aplica contabilidad electrónica (hasta donde sé, el RESICO de persona física no la lleva) y la clave de producto/servicio SAT correcta para el SaaS (la de las pruebas es de ejemplo).

## Lo que necesito de ti

1. ~~Régimen fiscal de Nasus~~ (hecho: RESICO persona física + sueldos).
2. **Cuenta sandbox de Facturama** y, cuando toque, la de producción (plan con API).
3. **Un contador** que valide fase 4 y 5 antes de depender de ellas.
4. El **CSD de Nasus** (más adelante, y solo por la pantalla segura, nunca por chat).
