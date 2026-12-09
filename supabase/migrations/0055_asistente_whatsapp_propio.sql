-- Nasus Assistant · Tu propio número de WhatsApp (Pro). Nasus como Tech Provider: el negocio conecta su número
-- con el registro integrado de Meta. El token del negocio vive SOLO en Supabase Vault; aquí, ids y estado.
create table if not exists public.asistente_wa_cuentas (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null unique references public.asistente_espacios(id) on delete cascade,
  waba_id text not null check (waba_id ~ '^\d{5,25}$'),
  phone_number_id text not null unique check (phone_number_id ~ '^\d{5,25}$'),
  numero_visible text check (char_length(numero_visible) <= 30),
  nombre_verificado text check (char_length(nombre_verificado) <= 120),
  estado text not null default 'activa' check (estado in ('activa', 'error', 'desconectada')),
  error text check (char_length(error) <= 40),
  conectado_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Conversaciones del negocio con SUS clientes (PII documentada en CLAUDE.md §6.4).
create table if not exists public.asistente_wa_mensajes (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  contacto text not null check (contacto ~ '^\d{8,15}$'),
  nombre text check (char_length(nombre) <= 80),
  direccion text not null check (direccion in ('entrante', 'saliente')),
  tipo text not null default 'texto' check (tipo in ('texto', 'imagen', 'audio', 'documento', 'otro')),
  texto text check (char_length(texto) <= 4096),
  wa_message_id text unique check (char_length(wa_message_id) <= 128),
  enviado_por text check (char_length(enviado_por) <= 20),
  created_at timestamptz not null default now()
);
create index if not exists asistente_wa_mensajes_conv_idx on public.asistente_wa_mensajes (espacio_id, contacto, created_at desc);
create index if not exists asistente_wa_mensajes_espacio_idx on public.asistente_wa_mensajes (espacio_id, created_at desc);

alter table public.asistente_wa_cuentas enable row level security;
alter table public.asistente_wa_mensajes enable row level security;
revoke all on public.asistente_wa_cuentas from anon, authenticated;
revoke all on public.asistente_wa_mensajes from anon, authenticated;

-- Token del negocio en Vault: un secreto por phone_number_id.
create or replace function public.asistente_wa_token_guardar(pnid text, token text)
returns void language plpgsql security definer set search_path = '' as $$
declare existente uuid; nombre text := 'asistente_wa:' || pnid;
begin
  if pnid !~ '^\d{5,25}$' then raise exception 'pnid_invalido'; end if;
  select id into existente from vault.secrets where name = nombre;
  if existente is null then
    perform vault.create_secret(token, nombre, 'Token de negocio de WhatsApp (Nasus Assistant, Tech Provider)');
  else
    perform vault.update_secret(existente, token);
  end if;
end;
$$;

create or replace function public.asistente_wa_token_leer(pnid text)
returns text language sql security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'asistente_wa:' || pnid limit 1;
$$;

create or replace function public.asistente_wa_token_borrar(pnid text)
returns void language sql security definer set search_path = '' as $$
  delete from vault.secrets where name = 'asistente_wa:' || pnid;
$$;

revoke all on function public.asistente_wa_token_guardar(text, text) from public, anon, authenticated;
revoke all on function public.asistente_wa_token_leer(text) from public, anon, authenticated;
revoke all on function public.asistente_wa_token_borrar(text) from public, anon, authenticated;
grant execute on function public.asistente_wa_token_guardar(text, text) to service_role;
grant execute on function public.asistente_wa_token_leer(text) to service_role;
grant execute on function public.asistente_wa_token_borrar(text) to service_role;
