-- Nasus Assistant: atribución del registro web, suscripción de Mercado Pago (5 días de prueba + cobro automático)
-- y aviso del día 4. PII: la atribución es fuente/campaña/referrer (sin IP ni correo); el correo del pagador
-- solo viaja a Mercado Pago, no se guarda. RLS ya activo sin políticas (0039).
alter table public.asistente_altas
  add column if not exists atribucion jsonb,
  add column if not exists pago_ref text,
  add column if not exists mp_preapproval_id text,
  add column if not exists mp_estado text check (mp_estado in ('pending', 'authorized', 'paused', 'cancelled'));

alter table public.asistente_espacios
  add column if not exists atribucion jsonb,
  add column if not exists registro_origen text not null default 'whatsapp' check (registro_origen in ('whatsapp', 'web')),
  add column if not exists pago_ref text,
  add column if not exists mp_preapproval_id text,
  add column if not exists mp_estado text check (mp_estado in ('pending', 'authorized', 'paused', 'cancelled')),
  add column if not exists aviso_dia4_at timestamptz,
  add column if not exists activado_at timestamptz;

create index if not exists asistente_espacios_pago_ref_idx on public.asistente_espacios (pago_ref) where pago_ref is not null;
create index if not exists asistente_altas_pago_ref_idx on public.asistente_altas (pago_ref) where pago_ref is not null;

-- Mismo reloj de avisos (0035) y ahora también despierta cuando hay aviso del día 4, una prueba con tarjeta
-- que ya terminó, o una alta con tarjeta que nunca empezó (hay que cancelar su suscripción).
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
        or (mp_estado = 'authorized' and prueba_vence_at <= now()))
  ) or exists (
    select 1 from public.asistente_altas
    where mp_preapproval_id is not null and updated_at < now() - interval '72 hours'
  );
  $job$
);
