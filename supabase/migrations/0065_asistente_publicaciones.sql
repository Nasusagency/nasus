-- Nasus Assistant · redes sociales, fase 1B: publicador de Meta (Facebook e Instagram).
-- El dueño o un encargado sube una foto o video desde el tablero, escribe (o pide a Haiku) el texto,
-- elige cuentas conectadas (0064) y la hora. Programar = su SÍ. pg_cron publica a su hora.
-- El archivo vive en un bucket privado solo mientras hace falta: se borra al publicar, cancelar o abandonar.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('asistente-redes', 'asistente-redes', false, 52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
-- Sin políticas en storage.objects para este bucket: solo service role (y URLs firmadas que emite el servidor).

create table if not exists public.asistente_publicaciones (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  creada_por uuid references public.asistente_miembros(id) on delete set null,
  archivo text check (char_length(archivo) <= 200),
  tipo text not null check (tipo in ('imagen', 'video')),
  texto text check (char_length(texto) <= 2200),
  destinos jsonb not null default '[]'::jsonb,
  programada_at timestamptz,
  estado text not null default 'borrador' check (estado in ('borrador', 'programada', 'publicando', 'publicada', 'parcial', 'error', 'cancelada')),
  procesando_at timestamptz,
  publicada_at timestamptz,
  error text check (char_length(error) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists asistente_publicaciones_espacio on public.asistente_publicaciones (espacio_id, created_at desc);
create index if not exists asistente_publicaciones_pendientes on public.asistente_publicaciones (programada_at) where estado in ('programada', 'publicando');
alter table public.asistente_publicaciones enable row level security;
revoke all on public.asistente_publicaciones from anon, authenticated;

-- Reloj: cada 5 min, solo si hay algo que publicar, en proceso, un borrador abandonado (> 3 días) o un archivo huérfano.
select cron.unschedule('asistente-redes-publicar')
where exists (select 1 from cron.job where jobname = 'asistente-redes-publicar');

select cron.schedule(
  'asistente-redes-publicar',
  '*/5 * * * *',
  $job$
  select net.http_post(
    url := 'https://nasus.mx/api/internal/asistente/redes/publicar',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-avisos-token', (select decrypted_secret from vault.decrypted_secrets where name = 'whatsapp_avisos_cron')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 25000
  )
  where exists (
    select 1 from public.asistente_publicaciones
    where (estado = 'programada' and programada_at <= now())
       or estado = 'publicando'
       or (estado = 'borrador' and created_at < now() - interval '3 days')
  ) or exists (
    -- Archivos huérfanos (> 3 h) que ninguna publicación viva usa: el endpoint los barre.
    select 1 from storage.objects o
    where o.bucket_id = 'asistente-redes' and o.created_at < now() - interval '3 hours'
      and not exists (select 1 from public.asistente_publicaciones p
                      where p.archivo = o.name and p.estado in ('borrador', 'programada', 'publicando'))
  );
  $job$
);
