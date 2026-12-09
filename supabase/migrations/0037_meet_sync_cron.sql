-- Revisión de reuniones de Google Meet cada 15 minutos (lib/google/meet.ts).
-- Solo llama al sitio si ya hay token de Google en Vault (se conecta en /admin/transcripciones).
-- Usa el mismo token de Vault que los avisos (0029). Sin Google conectado la ruta responde
-- {"omitido":"sin_conectar"} sin llamar a Google.
select cron.unschedule('meet-sync')
where exists (select 1 from cron.job where jobname = 'meet-sync');

select cron.schedule(
  'meet-sync',
  '*/15 * * * *',
  $job$
  select net.http_post(
    url := 'https://nasus.mx/api/internal/meet/sync',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-avisos-token', (select decrypted_secret from vault.decrypted_secrets where name = 'whatsapp_avisos_cron')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 25000
  )
  where exists (select 1 from vault.secrets where name = 'google_meet_refresh_token');
  $job$
);
