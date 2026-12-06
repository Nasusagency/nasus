-- Nasus Assistant ↔ CRM: cada registro es un lead (whatsapp_leads) con su ciclo: lead → trial → client | former_client.
-- Seguimiento posventa (con permiso): +2 días «qué más puedes hacer» y +15 días «reactiva tu prueba».
alter type public.crm_contact_lifecycle add value if not exists 'trial';

alter table public.asistente_espacios
  add column if not exists cancelado_at timestamptz,
  add column if not exists seguimiento_2d_at timestamptz,
  add column if not exists seguimiento_15d_at timestamptz,
  add column if not exists reactivado_at timestamptz;

select cron.unschedule('whatsapp-avisos-admin')
where exists (select 1 from cron.job where jobname = 'whatsapp-avisos-admin');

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
      and ((seguimiento_2d_at is null and cancelado_at <= now() - interval '2 days')
        or (seguimiento_15d_at is null and reactivado_at is null and cancelado_at <= now() - interval '15 days'))
  ) or exists (
    select 1 from public.asistente_altas
    where mp_preapproval_id is not null and updated_at < now() - interval '72 hours'
  );
  $job$
);
