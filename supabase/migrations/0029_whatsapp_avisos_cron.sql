-- Recordatorios de avisos al admin cada minuto. Vercel Hobby solo permite
-- crons diarios, así que el reloj vive en Supabase (pg_cron) y llama al sitio
-- con pg_net SOLO cuando hay un recordatorio vencido.
--
-- El token se genera aquí y vive en Vault: nunca pasa por el código, Git ni
-- el panel de Vercel. El endpoint lo valida con avisos_cron_token_valido().

create extension if not exists pg_net;
create extension if not exists pg_cron;

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'whatsapp_avisos_cron') then
    perform vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'whatsapp_avisos_cron',
      'Token del cron de recordatorios de WhatsApp al admin'
    );
  end if;
end $$;

create or replace function public.avisos_cron_token_valido(token text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select coalesce(length(token) = 64, false) and exists (
    select 1 from vault.decrypted_secrets
    where name = 'whatsapp_avisos_cron' and decrypted_secret = token
  );
$$;

revoke all on function public.avisos_cron_token_valido(text) from public, anon, authenticated;
grant execute on function public.avisos_cron_token_valido(text) to service_role;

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
  );
  $job$
);
