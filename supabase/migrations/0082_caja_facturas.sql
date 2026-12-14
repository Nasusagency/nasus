-- Caja, fase 3c: factura (CFDI) de una venta, timbrada con la cuenta de Facturama DEL NEGOCIO.
-- El CSD lo sube el negocio en el panel de Facturama: nunca pasa por Nasus. Usuario y contraseña de su API
-- viven solo en Vault (funciones de redes, clave <espacio>:factura:cuenta); un trigger los borra al desconectar.

-- Cuenta de Facturama conectada (una por negocio): datos fiscales del EMISOR tal como los tiene Facturama.
create table if not exists public.asistente_facturama_cuentas (
  espacio_id uuid primary key references public.asistente_espacios(id) on delete cascade,
  rfc text not null check (rfc ~ '^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$'),
  razon_social text not null check (char_length(razon_social) between 1 and 250),
  regimen_fiscal text not null check (regimen_fiscal ~ '^[0-9]{3}$'),
  codigo_postal text not null check (codigo_postal ~ '^[0-9]{5}$'),
  serie text check (serie ~ '^[A-Z0-9]{1,10}$'),
  iva numeric(4,2) not null default 0.16 check (iva in (0.16, 0.08, 0)),
  produccion boolean not null default false,
  conectado_por uuid,
  estado text not null default 'conectada' check (estado in ('conectada', 'con_error')),
  error text check (char_length(error) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.asistente_facturama_cuentas enable row level security;
revoke all on public.asistente_facturama_cuentas from anon, authenticated;

create or replace function public.asistente_facturama_cuentas_borrar_clave()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from vault.secrets where name = 'asistente_redes:' || old.espacio_id || ':factura:cuenta';
  return old;
end;
$$;
revoke all on function public.asistente_facturama_cuentas_borrar_clave() from public, anon, authenticated;
drop trigger if exists asistente_facturama_cuentas_borrar_clave on public.asistente_facturama_cuentas;
create trigger asistente_facturama_cuentas_borrar_clave after delete on public.asistente_facturama_cuentas
  for each row execute function public.asistente_facturama_cuentas_borrar_clave();

-- Facturas de ventas de caja. Guarda los datos fiscales del cliente del negocio (RFC, razón social, régimen, CP, uso).
-- El correo no se guarda: se le pasa a Facturama para que mande el CFDI.
create table if not exists public.asistente_facturas (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  venta_id uuid not null,
  folio_venta integer,
  rfc text not null check (rfc ~ '^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$'),
  razon_social text not null check (char_length(razon_social) between 1 and 250),
  regimen_fiscal text not null check (regimen_fiscal ~ '^[0-9]{3}$'),
  codigo_postal text not null check (codigo_postal ~ '^[0-9]{5}$'),
  uso_cfdi text not null check (uso_cfdi ~ '^[A-Z0-9]{3,4}$'),
  total numeric(12,2),
  produccion boolean not null default false,
  estado text not null default 'timbrando' check (estado in ('timbrando', 'timbrada', 'error', 'cancelada')),
  error text check (char_length(error) <= 80),
  facturama_id text check (facturama_id ~ '^[A-Za-z0-9_-]{6,64}$'),
  uuid text check (uuid ~ '^[0-9A-Fa-f-]{36}$'),
  creado_por text not null check (creado_por ~ '^[0-9]{10,15}$'),
  cancelada_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Una venta, una factura viva: lo que está timbrando o timbrado no se duplica.
create unique index if not exists asistente_facturas_venta_viva on public.asistente_facturas (espacio_id, venta_id) where estado in ('timbrando', 'timbrada');
create index if not exists asistente_facturas_espacio_idx on public.asistente_facturas (espacio_id, created_at desc);
alter table public.asistente_facturas enable row level security;
revoke all on public.asistente_facturas from anon, authenticated;
