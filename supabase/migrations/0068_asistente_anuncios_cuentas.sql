-- Nasus Assistant · lanzar anuncios en Meta, fase 1: conectar la cuenta publicitaria del negocio
-- (docs/asistente-anuncios-meta.md). El dueño o un encargado entra con el inicio de sesión de Meta
-- (Login for Business con ads_management/ads_read) y elige qué cuentas publicitarias comparte.
-- Aquí solo queda id, nombre visible, moneda, zona horaria y estado de la cuenta. Sin PII.
-- El token vive SOLO en Vault (mismas funciones que redes: 'asistente_redes:<espacio>:metaads:<cuenta>');
-- al borrar la fila (desconectar o borrar el espacio) un trigger borra su secreto.
-- Esta fase no crea campañas: solo conecta y muestra.

create table if not exists public.asistente_anuncios_cuentas (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  cuenta_id text not null check (cuenta_id ~ '^[0-9]{5,20}$'),
  nombre text check (char_length(nombre) <= 120),
  moneda text check (moneda ~ '^[A-Z]{3}$'),
  zona_horaria text check (char_length(zona_horaria) <= 60),
  estado_meta smallint,
  estado text not null default 'conectada' check (estado in ('conectada', 'con_error')),
  error text check (char_length(error) <= 60),
  token_expira_at timestamptz,
  conectada_por uuid references public.asistente_miembros(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (espacio_id, cuenta_id)
);
create index if not exists asistente_anuncios_cuentas_espacio on public.asistente_anuncios_cuentas (espacio_id);
alter table public.asistente_anuncios_cuentas enable row level security;
revoke all on public.asistente_anuncios_cuentas from anon, authenticated;

create or replace function public.asistente_anuncios_cuentas_borrar_token()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from vault.secrets where name = 'asistente_redes:' || old.espacio_id || ':metaads:' || old.cuenta_id;
  return old;
end;
$$;
revoke all on function public.asistente_anuncios_cuentas_borrar_token() from public, anon, authenticated;
drop trigger if exists asistente_anuncios_cuentas_borrar_token on public.asistente_anuncios_cuentas;
create trigger asistente_anuncios_cuentas_borrar_token after delete on public.asistente_anuncios_cuentas
  for each row execute function public.asistente_anuncios_cuentas_borrar_token();
