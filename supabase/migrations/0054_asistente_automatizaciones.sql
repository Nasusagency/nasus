-- Automatizaciones del negocio (Nasus Assistant · Pro Max). Definiciones como datos (disparo + acción de una
-- lista cerrada que valida el código); la IA nunca ejecuta. Sin PII salvo el número de quien la creó.
create table if not exists public.asistente_automatizaciones (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 60),
  disparo jsonb not null,
  accion jsonb not null,
  estado text not null default 'propuesta' check (estado in ('propuesta', 'activa', 'pausada', 'borrada', 'rechazada')),
  creada_por text check (creada_por ~ '^\d{10,15}$'),
  proxima_at timestamptz,
  ultima_at timestamptz,
  avisadas jsonb not null default '[]'::jsonb,
  dia date,
  ejecuciones_dia integer not null default 0 check (ejecuciones_dia >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists asistente_automatizaciones_espacio_idx on public.asistente_automatizaciones (espacio_id, estado);
create index if not exists asistente_automatizaciones_proxima_idx on public.asistente_automatizaciones (proxima_at) where estado = 'activa';
alter table public.asistente_automatizaciones enable row level security;
revoke all on public.asistente_automatizaciones from anon, authenticated;

-- Reloj: cada 5 minutos, y solo si hay una automatización vencida, llama al endpoint con el token de avisos.
select cron.unschedule('asistente-automatizaciones')
where exists (select 1 from cron.job where jobname = 'asistente-automatizaciones');

select cron.schedule(
  'asistente-automatizaciones',
  '*/5 * * * *',
  $job$
  select net.http_post(
    url := 'https://nasus.mx/api/internal/asistente/automatizaciones',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-avisos-token', (select decrypted_secret from vault.decrypted_secrets where name = 'whatsapp_avisos_cron')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 25000
  )
  where exists (
    select 1 from public.asistente_automatizaciones where estado = 'activa' and proxima_at <= now()
  );
  $job$
);
