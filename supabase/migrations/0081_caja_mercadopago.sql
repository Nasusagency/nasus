-- Caja, fase 3b: cobrar con un enlace de Mercado Pago de la cuenta DEL NEGOCIO (Nasus no cobra por terceros).
-- El token del negocio vive solo en Vault (funciones de redes, clave <espacio>:mpago:<user_id>).

-- Forma de pago nueva: lo cobrado con el enlace.
alter table public.asistente_movimientos drop constraint if exists asistente_movimientos_forma_pago_check;
alter table public.asistente_movimientos add constraint asistente_movimientos_forma_pago_check check (forma_pago in ('efectivo', 'transferencia', 'tarjeta', 'mercadopago'));
alter table public.asistente_pagos drop constraint if exists asistente_pagos_forma_pago_check;
alter table public.asistente_pagos add constraint asistente_pagos_forma_pago_check check (forma_pago in ('efectivo', 'transferencia', 'tarjeta', 'mercadopago'));

-- Cuenta de Mercado Pago conectada (una por negocio). Sin PII: id de usuario de Mercado Pago y su apodo.
create table if not exists public.asistente_mp_cuentas (
  espacio_id uuid primary key references public.asistente_espacios(id) on delete cascade,
  mp_user_id text not null check (mp_user_id ~ '^[0-9]{1,20}$'),
  nombre text check (char_length(nombre) <= 80),
  conectado_por uuid,
  estado text not null default 'conectada' check (estado in ('conectada', 'con_error')),
  error text check (char_length(error) <= 60),
  expira_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.asistente_mp_cuentas enable row level security;
revoke all on public.asistente_mp_cuentas from anon, authenticated;

create or replace function public.asistente_mp_cuentas_borrar_token()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from vault.secrets where name = 'asistente_redes:' || old.espacio_id || ':mpago:' || old.mp_user_id;
  return old;
end;
$$;
revoke all on function public.asistente_mp_cuentas_borrar_token() from public, anon, authenticated;
drop trigger if exists asistente_mp_cuentas_borrar_token on public.asistente_mp_cuentas;
create trigger asistente_mp_cuentas_borrar_token after delete on public.asistente_mp_cuentas
  for each row execute function public.asistente_mp_cuentas_borrar_token();

-- Cobro con enlace: la venta se guarda aquí hasta que Mercado Pago confirma el pago; entonces se registra
-- como venta de caja (con este venta_id) y baja el inventario. Guarda el nombre del cliente si lo escribieron.
create table if not exists public.asistente_cobros_mp (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  venta_id uuid not null unique default gen_random_uuid(),
  venta jsonb not null,
  monto numeric(12,2) not null check (monto > 0),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'registrando', 'pagado', 'cancelado', 'error')),
  error text check (char_length(error) <= 60),
  mp_preference_id text check (char_length(mp_preference_id) <= 80),
  mp_payment_id text check (mp_payment_id ~ '^[0-9]{1,20}$'),
  enlace text check (enlace ~ '^https://[a-z0-9.-]*mercadopago\.com(\.mx)?/'),
  creado_por text not null check (creado_por ~ '^[0-9]{10,15}$'),
  folio integer,
  revisado_at timestamptz,
  pagado_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists asistente_cobros_mp_espacio_idx on public.asistente_cobros_mp (espacio_id, estado, created_at desc);
alter table public.asistente_cobros_mp enable row level security;
revoke all on public.asistente_cobros_mp from anon, authenticated;
