-- Nasus Assistant:
-- 1. Se descarta el resumen automático de las 8 p.m. (0046): se quitan sus columnas y su condición del cron.
--    El resto del reloj queda igual que en 0046 (incluida la corrección del seguimiento con greatest()).
-- 2. Correo de bienvenida al registrarse en la web (transaccional, nace apagada): el código agrega debajo lo que
--    puede pedirle al asistente según su giro y lo que incluye su plan, más el botón a WhatsApp.

insert into public.email_plantillas (slug, nombre, categoria, asunto, cuerpo, activa) values (
  'asistente_bienvenida',
  'Nasus Assistant · bienvenida con lo que incluye su plan (registro web)',
  'transaccional',
  'Bienvenido a Nasus Assistant: esto puedes hacer',
  E'Hola:\n\nYa quedó tu registro en Nasus Assistant. Tu asistente vive en WhatsApp: le escribes lo que pasa en tu negocio y él lleva las cuentas por ti.',
  false
) on conflict (slug) do nothing;

alter table public.asistente_espacios
  drop column if exists resumen_diario,
  drop column if exists resumen_dia;

select cron.unschedule('whatsapp-avisos-admin') where exists (select 1 from cron.job where jobname = 'whatsapp-avisos-admin');

select cron.schedule(
  'whatsapp-avisos-admin',
  '* * * * *',
  $job$
  select net.http_post(
    url := 'https://nasus.mx/api/internal/whatsapp/avisos',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-avisos-token', (select decrypted_secret from vault.decrypted_secrets where name = 'whatsapp_avisos_cron')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 25000
  )
  where exists (
    select 1 from public.whatsapp_avisos_admin
    where cerrado_en is null and siguiente_aviso_en <= now()
  ) or exists (
    select 1 from public.crm_interacciones
    where siguiente_at <= now() and siguiente_at > now() - interval '1 day' and recordatorio_enviado_at is null
  ) or exists (
    select 1 from public.asistente_espacios
    where estado = 'prueba'
      and ((aviso_dia4_at is null and prueba_vence_at <= now() + interval '24 hours')
        or (mp_estado = 'authorized' and prueba_vence_at <= now())
        or (prueba_vence_at <= now() and coalesce(mp_estado, '') <> 'authorized'))
  ) or exists (
    select 1 from public.asistente_espacios
    where cancelado_at is not null and estado <> 'activo'
      and ((seguimiento_2d_at is null and greatest(cancelado_at, prueba_vence_at) <= now() - interval '2 days')
        or (seguimiento_15d_at is null and reactivado_at is null and greatest(cancelado_at, prueba_vence_at) <= now() - interval '15 days'))
  ) or exists (
    select 1 from public.asistente_altas
    where mp_preapproval_id is not null and updated_at < now() - interval '72 hours'
  ) or exists (
    select 1 from public.asistente_altas
    where correo is not null and updated_at <= now() - interval '1 hour'
  ) or exists (
    select 1 from public.asistente_recordatorios
    where enviado_at is null and cancelado_at is null and vence_at <= now()
  );
  $job$
);
