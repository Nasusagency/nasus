-- Recordatorio del siguiente paso de una llamada/reunión (crm_interacciones.siguiente_at).
-- El mismo cron de avisos (0029) ahora también despierta al sitio cuando vence un seguimiento.
alter table public.crm_interacciones add column if not exists recordatorio_enviado_at timestamptz;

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
  );
  $job$
);
