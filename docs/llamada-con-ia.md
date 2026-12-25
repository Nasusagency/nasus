# Llamada con IA: cómo dejarla lista

Desde `/admin/prospectos/llamada` te marca a ti para probar. Desde cada empresa de `/admin/prospectos`, «Que le llame la IA» le marca a ella.

## En Twilio

1. Crea la cuenta y ponle saldo.
2. **Phone Numbers → Buy a number**: compra uno de México con voz. Puede pedir documentos para números mexicanos.
3. **Voice → Settings → Geo permissions**: enciende México.
4. **Elastic SIP Trunking → Trunks → Create**: nómbralo `nasus`.
   - En **General**, enciende **Secure Trunking**. Sin eso OpenAI no se conecta.
   - En **Termination**, escribe un nombre: queda algo como `nasus-voz.pstn.twilio.com`.
   - En **Termination → Authentication → Credential Lists**, crea un usuario y una contraseña larga.
   - En **Numbers**, agrega el número que compraste.

## En Vercel (Production)

| Variable | Qué va |
|---|---|
| `TWILIO_NUMERO` | El número comprado, `+52…` |
| `TWILIO_MI_TELEFONO` | Tu celular |
| `TWILIO_SIP_DOMINIO` | `nasus-voz.pstn.twilio.com` |
| `TWILIO_SIP_USUARIO` | El usuario de la lista de credenciales |
| `TWILIO_SIP_CLAVE` | Su contraseña (Sensitive) |

`OPENAI_API_KEY` ya está. Después, redeploy.

## Si falla

La pantalla muestra un código. Los que empiezan con `provider_` vienen de Twilio: revisa en **Monitor → Logs → Calls**. Lo más común es Secure Trunking apagado, México sin permiso o la contraseña mal copiada.

## Antes de llamar a empresas

Se llama de una en una y siempre porque una persona toca el botón; no hay marcado masivo. El sistema cuida:

- Lunes a viernes de 9 a 18 h en la hora de la empresa, sin feriados de fecha fija.
- 20 llamadas al día (`LLAMADA_IA_DIA` lo cambia; `0` lo apaga).
- Dos intentos por número en días distintos. Si ya hablaron, no se repite.
- Quien pide que no le llamen queda en `crm_no_llamar` y no se le vuelve a marcar.
- No se llama a quien ya está en el CRM.

## WhatsApp al terminar

En `/admin/prospectos/llamada`, toca «Pedir la plantilla a Meta» una vez y espera a que la apruebe. Desde entonces, quien acepte la información por WhatsApp la recibe del 1602 al colgar. Un teléfono fijo sin WhatsApp no la recibe: en su chat sale en rojo.

## Número mexicano

- **Rápido:** en Twilio, **Phone Numbers → Manage → Verified Caller IDs**, verifica un número tuyo y ponlo en `TWILIO_NUMERO`. Quien devuelva la llamada llega a ese teléfono.
- **Propio:** compra un número fijo (Local) de Guadalajara. Twilio pide identificación y comprobante de domicilio de la zona. No uses uno móvil: Twilio no permite mensajes automáticos en ellos y piden CURP.

## Pendiente, fuera del sistema

- Consultar el REPEP de Profeco.
- Vigilar la reforma a la Ley Federal de Protección al Consumidor (llamadas comerciales sin autorización, multas de hasta $2.3 millones): el Senado la aprobó el 7-oct-2026 y al 25-dic-2026 no se encontró publicada en el DOF. Si entra en vigor, poner `LLAMADA_IA_DIA=0` y revisarla con un abogado.
