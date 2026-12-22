-- Nasus Assistant: llamadas por teléfono de cada negocio con SU cuenta de Twilio (módulo directorio, desde Pro).
-- Salientes: primero suena el celular de quien llama y luego se marca al cliente con el número del negocio.
-- Entrantes (opcional): el número de Twilio suena en el celular que elija el dueño. Sin grabación ni audio.
-- El Auth Token vive solo en Vault (funciones de redes, clave <espacio>:twilio:cuenta); un trigger lo borra al desconectar.
create table if not exists public.asistente_tel_cuentas (
  espacio_id uuid primary key references public.asistente_espacios(id) on delete cascade,
  account_sid text not null check (account_sid ~ '^AC[0-9a-f]{32}$'),
  numero text not null check (numero ~ '^\+[0-9]{10,15}$'),
  numero_sid text not null check (numero_sid ~ '^PN[0-9a-f]{32}$'),
  desvio text check (desvio ~ '^\+[0-9]{10,15}$'), -- celular donde suenan las entrantes; nulo = no se reciben
  conectado_por uuid,
  estado text not null default 'conectada' check (estado in ('conectada', 'con_error')),
  error text check (char_length(error) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.asistente_tel_cuentas enable row level security;
revoke all on public.asistente_tel_cuentas from anon, authenticated;

create or replace function public.asistente_tel_cuentas_borrar_clave()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from vault.secrets where name = 'asistente_redes:' || old.espacio_id || ':twilio:cuenta';
  return old;
end;
$$;
revoke all on function public.asistente_tel_cuentas_borrar_clave() from public, anon, authenticated;
drop trigger if exists asistente_tel_cuentas_borrar_clave on public.asistente_tel_cuentas;
create trigger asistente_tel_cuentas_borrar_clave after delete on public.asistente_tel_cuentas
  for each row execute function public.asistente_tel_cuentas_borrar_clave();

-- Historial: número y nombre del cliente del negocio (PII; excepción documentada en CLAUDE.md), estado, duración y nota.
create table if not exists public.asistente_tel_llamadas (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  direccion text not null default 'saliente' check (direccion in ('saliente', 'entrante')),
  numero text not null check (numero ~ '^\+[0-9]{10,15}$' or numero = 'oculto'),
  nombre text check (char_length(nombre) <= 120),
  miembro_id uuid,
  call_sid text unique check (call_sid ~ '^CA[0-9a-f]{32}$'),
  estado text not null default 'iniciando'
    check (estado in ('iniciando', 'llamando_a_ti', 'conectando', 'en_curso', 'terminada', 'no_contesto', 'ocupado', 'fallida', 'cancelada')),
  duracion_seg integer check (duracion_seg >= 0),
  nota text check (char_length(nota) <= 500),
  error text check (char_length(error) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists asistente_tel_llamadas_espacio_idx on public.asistente_tel_llamadas (espacio_id, created_at desc);
alter table public.asistente_tel_llamadas enable row level security;
revoke all on public.asistente_tel_llamadas from anon, authenticated;
