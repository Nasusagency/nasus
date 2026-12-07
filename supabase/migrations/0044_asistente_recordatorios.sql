-- Recordatorios de Nasus Assistant (plan Básica): «recuérdame cobrarle a Don Juan el viernes».
-- PII: número de quien lo pidió y el texto corto del recordatorio (≤200). RLS sin políticas, nunca en consola.
create table if not exists public.asistente_recordatorios (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  numero text not null check (numero ~ '^\d{10,15}$'),
  texto text not null check (char_length(texto) between 1 and 200),
  vence_at timestamptz not null,
  enviado_at timestamptz,
  cancelado_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists asistente_recordatorios_pendientes_idx on public.asistente_recordatorios (vence_at) where enviado_at is null and cancelado_at is null;
create index if not exists asistente_recordatorios_espacio_idx on public.asistente_recordatorios (espacio_id, vence_at);
alter table public.asistente_recordatorios enable row level security;
revoke all on public.asistente_recordatorios from anon, authenticated;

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
  ) or exists (
    select 1 from public.asistente_recordatorios
    where enviado_at is null and cancelado_at is null and vence_at <= now()
  );
  $job$
);
