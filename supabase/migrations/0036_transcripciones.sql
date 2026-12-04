-- Transcripciones de llamadas y reuniones (archivo subido, Google Meet y, después, llamadas
-- de WhatsApp). Haiku las convierte en registro + actualización del lead + borrador de cotización.
-- Todo con RLS activo sin políticas (solo service role); nunca en consola.

-- Transcripciones completas: una hora de reunión rebasa 20 000 caracteres.
alter table public.crm_interacciones drop constraint if exists crm_interacciones_notas_check;
alter table public.crm_interacciones add constraint crm_interacciones_notas_check check (char_length(notas) <= 150000);
alter table public.crm_interacciones
  add column if not exists fuente text not null default 'manual'
    check (fuente in ('manual', 'archivo', 'google_meet', 'whatsapp_llamada')),
  add column if not exists ref_externa text unique,
  add column if not exists lead_actualizado jsonb,
  add column if not exists cotizacion_id uuid references public.crm_cotizaciones(id) on delete set null;

-- Cotizaciones que nacen de una llamada o reunión.
alter table public.crm_cotizaciones drop constraint if exists crm_cotizaciones_origen_check;
alter table public.crm_cotizaciones add constraint crm_cotizaciones_origen_check
  check (origen in ('manual', 'whatsapp', 'llamada', 'reunion'));

-- Bandeja: transcripciones que llegaron solas y aún no se ligan a un lead.
create table if not exists public.crm_transcripciones (
  id uuid primary key default gen_random_uuid(),
  fuente text not null check (fuente in ('google_meet', 'whatsapp_llamada')),
  ref_externa text not null unique,
  titulo text check (char_length(titulo) <= 300),
  ocurrio_at timestamptz not null,
  duracion_min integer check (duracion_min between 0 and 600),
  -- Correos de los invitados (para ligar con el lead). PII: solo service role.
  correos text[] not null default '{}',
  texto text not null check (char_length(texto) <= 150000),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'asignada', 'descartada')),
  interaccion_id uuid references public.crm_interacciones(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists crm_transcripciones_estado_idx on public.crm_transcripciones (estado, ocurrio_at desc);
alter table public.crm_transcripciones enable row level security;
revoke all on public.crm_transcripciones from anon, authenticated;

-- Token de Google (Meet + Calendar) en Vault: nunca en tablas, código ni Vercel.
create or replace function public.google_meet_token_guardar(token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare existente uuid;
begin
  select id into existente from vault.secrets where name = 'google_meet_refresh_token';
  if existente is null then
    perform vault.create_secret(token, 'google_meet_refresh_token', 'Refresh token de Google Meet/Calendar (cuenta de Nasus)');
  else
    perform vault.update_secret(existente, token);
  end if;
end;
$$;

create or replace function public.google_meet_token_leer()
returns text
language sql
security definer
set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'google_meet_refresh_token' limit 1;
$$;

revoke all on function public.google_meet_token_guardar(text) from public, anon, authenticated;
revoke all on function public.google_meet_token_leer() from public, anon, authenticated;
grant execute on function public.google_meet_token_guardar(text) to service_role;
grant execute on function public.google_meet_token_leer() to service_role;
