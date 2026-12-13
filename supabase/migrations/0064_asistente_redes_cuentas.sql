-- Nasus Assistant · redes sociales, fase 1: conectar cuentas (docs/asistente-redes-sociales.md).
-- El dueño o un encargado conecta cada red con el inicio de sesión de esa red (OAuth). Aquí solo queda
-- qué cuenta se conectó (id y nombre visible de la página/perfil), su estado y cuándo vence el permiso.
-- Los tokens viven SOLO en Supabase Vault (secreto 'asistente_redes:<espacio>:<red>:<cuenta>').
-- Al borrar la fila (desconectar o borrar el espacio) un trigger borra su secreto.

create table if not exists public.asistente_redes_cuentas (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  red text not null check (red in ('facebook', 'instagram', 'threads', 'youtube', 'tiktok', 'x', 'linkedin', 'pinterest')),
  cuenta_id text not null check (cuenta_id ~ '^[A-Za-z0-9_.-]{1,80}$'),
  nombre text check (char_length(nombre) <= 120),
  estado text not null default 'conectada' check (estado in ('conectada', 'con_error')),
  error text check (char_length(error) <= 60),
  token_expira_at timestamptz,
  conectada_por uuid references public.asistente_miembros(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (espacio_id, red, cuenta_id)
);
create index if not exists asistente_redes_cuentas_espacio on public.asistente_redes_cuentas (espacio_id);
alter table public.asistente_redes_cuentas enable row level security;
revoke all on public.asistente_redes_cuentas from anon, authenticated;

-- Vault: clave = '<espacio uuid>:<red>:<cuenta_id>'.
create or replace function public.asistente_redes_token_guardar(clave text, token text)
returns void language plpgsql security definer set search_path = '' as $$
declare existente uuid; nombre text := 'asistente_redes:' || clave;
begin
  if clave !~ '^[0-9a-f-]{36}:[a-z]{1,12}:[A-Za-z0-9_.-]{1,80}$' then raise exception 'clave_invalida'; end if;
  select id into existente from vault.secrets where name = nombre;
  if existente is null then
    perform vault.create_secret(token, nombre, 'Token de red social de un negocio (Nasus Assistant)');
  else
    perform vault.update_secret(existente, token);
  end if;
end;
$$;

create or replace function public.asistente_redes_token_leer(clave text)
returns text language sql security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets
  where clave ~ '^[0-9a-f-]{36}:[a-z]{1,12}:[A-Za-z0-9_.-]{1,80}$' and name = 'asistente_redes:' || clave limit 1;
$$;

create or replace function public.asistente_redes_token_borrar(clave text)
returns void language sql security definer set search_path = '' as $$
  delete from vault.secrets where clave ~ '^[0-9a-f-]{36}:[a-z]{1,12}:[A-Za-z0-9_.-]{1,80}$' and name = 'asistente_redes:' || clave;
$$;

revoke all on function public.asistente_redes_token_guardar(text, text) from public, anon, authenticated;
revoke all on function public.asistente_redes_token_leer(text) from public, anon, authenticated;
revoke all on function public.asistente_redes_token_borrar(text) from public, anon, authenticated;
grant execute on function public.asistente_redes_token_guardar(text, text) to service_role;
grant execute on function public.asistente_redes_token_leer(text) to service_role;
grant execute on function public.asistente_redes_token_borrar(text) to service_role;

create or replace function public.asistente_redes_cuentas_borrar_token()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from vault.secrets where name = 'asistente_redes:' || old.espacio_id || ':' || old.red || ':' || old.cuenta_id;
  return old;
end;
$$;
revoke all on function public.asistente_redes_cuentas_borrar_token() from public, anon, authenticated;
drop trigger if exists asistente_redes_cuentas_borrar_token on public.asistente_redes_cuentas;
create trigger asistente_redes_cuentas_borrar_token after delete on public.asistente_redes_cuentas
  for each row execute function public.asistente_redes_cuentas_borrar_token();

-- «Avísame cuando esté»: redes cuya app aún no está aprobada se piden como cualquier conexión.
alter table public.asistente_conexiones drop constraint if exists asistente_conexiones_servicio_check;
alter table public.asistente_conexiones add constraint asistente_conexiones_servicio_check
  check (servicio in ('meta_ads', 'google_ads', 'tiktok_ads', 'chatgpt_ads', 'whatsapp', 'correo', 'pagina_web', 'llamadas',
    'red_facebook', 'red_instagram', 'red_threads', 'red_youtube', 'red_tiktok', 'red_x', 'red_linkedin', 'red_pinterest'));
