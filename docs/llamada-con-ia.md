# Llamada con IA: cómo dejarla lista

Prueba que solo marca a tu celular, desde `/admin/prospectos/llamada`.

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

Esta versión no puede. Falta revisar las reglas de publicidad telefónica (REPEP, IFT/CRT y datos personales), guardar a quién no se le vuelve a llamar y poner horario y tope de gasto.
