-- Registro desde la web de Nasus Assistant: el número queda pre-registrado y con el aviso de privacidad aceptado.
-- PII: el número (ya existía en asistente_altas). RLS sin políticas, nunca en consola.
alter table public.asistente_altas add column if not exists acepto_privacidad_at timestamptz;
alter table public.asistente_altas add column if not exists origen text check (origen in ('whatsapp', 'web'));
