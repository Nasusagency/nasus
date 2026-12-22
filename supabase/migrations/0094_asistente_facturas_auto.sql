-- Nasus Assistant: facturación automática de cada negocio con SU cuenta de Facturama.
-- (1) El cliente final pide su factura desde el enlace de su ticket, (2) a los clientes frecuentes se les factura sola
-- cada venta y (3) la factura global del mes sale sola con lo que nadie pidió. Todo apagado hasta que el dueño lo enciende.

-- 1. Preferencias de la cuenta.
alter table public.asistente_facturama_cuentas
  add column if not exists enlace boolean not null default true,        -- enlace «¿Necesitas factura?» en el ticket
  add column if not exists auto_clientes boolean not null default false, -- facturar solo a clientes frecuentes
  add column if not exists auto_global boolean not null default false,   -- global del mes anterior, el día 1
  add column if not exists auto_desde timestamptz;                       -- la global automática no toca ventas anteriores

-- 2. IVA y clave del SAT por producto (nulo = los de la cuenta).
alter table public.asistente_productos
  add column if not exists iva numeric(4,2) check (iva in (0.16, 0.08, 0)),
  add column if not exists clave_sat text check (clave_sat ~ '^[0-9]{8}$');

-- 3. Datos fiscales de los clientes del negocio (excepción de PII documentada en CLAUDE.md).
create table if not exists public.asistente_fiscales (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  cliente_clave text not null check (char_length(cliente_clave) between 1 and 120), -- nombre normalizado, el de sus ventas
  cliente text not null check (char_length(cliente) between 1 and 120),
  rfc text not null check (rfc ~ '^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$'),
  razon_social text not null check (char_length(razon_social) between 1 and 250),
  regimen_fiscal text not null check (regimen_fiscal ~ '^[0-9]{3}$'),
  codigo_postal text not null check (codigo_postal ~ '^[0-9]{5}$'),
  uso_cfdi text not null check (uso_cfdi ~ '^[A-Z0-9]{3,4}$'),
  correo text check (char_length(correo) <= 200),
  tarjeta text not null default 'debito' check (tarjeta in ('debito', 'credito')),
  siempre boolean not null default false, -- facturarle sola cada venta (solo lo enciende el negocio)
  origen text not null default 'negocio' check (origen in ('negocio', 'cliente')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (espacio_id, cliente_clave)
);
alter table public.asistente_fiscales enable row level security;
revoke all on public.asistente_fiscales from anon, authenticated;

-- 4. Facturas: también globales; quién la pidió puede ser el cliente o el reloj.
alter table public.asistente_facturas
  add column if not exists tipo text not null default 'venta' check (tipo in ('venta', 'global')),
  add column if not exists mes text check (mes ~ '^20[0-9]{2}-(0[1-9]|1[0-2])$'),
  add column if not exists ventas integer,
  alter column venta_id drop not null;
alter table public.asistente_facturas drop constraint if exists asistente_facturas_tipo_ck;
alter table public.asistente_facturas add constraint asistente_facturas_tipo_ck check ((tipo = 'venta' and venta_id is not null) or (tipo = 'global' and mes is not null and venta_id is null));
alter table public.asistente_facturas drop constraint if exists asistente_facturas_creado_por_check;
alter table public.asistente_facturas add constraint asistente_facturas_creado_por_check check (creado_por ~ '^([0-9]{10,15}|cliente|auto)$');
-- Una venta, una factura viva por ambiente: las de prueba no estorban a las reales.
drop index if exists public.asistente_facturas_venta_viva;
create unique index if not exists asistente_facturas_venta_viva on public.asistente_facturas (espacio_id, venta_id, produccion) where estado in ('timbrando', 'timbrada', 'cancelando');
create index if not exists asistente_facturas_vivas_idx on public.asistente_facturas (estado, updated_at) where estado in ('timbrando', 'cancelando');

-- 5. Qué ventas lleva cada global. Se sueltan si la global se cancela o falla.
create table if not exists public.asistente_facturas_ventas (
  factura_id uuid not null references public.asistente_facturas(id) on delete cascade,
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  venta_id uuid not null,
  produccion boolean not null default false,
  primary key (factura_id, venta_id),
  unique (espacio_id, venta_id, produccion)
);
alter table public.asistente_facturas_ventas enable row level security;
revoke all on public.asistente_facturas_ventas from anon, authenticated;
-- El enlace del ticket llega solo con el id de la venta.
create index if not exists asistente_movimientos_solo_venta_idx on public.asistente_movimientos (venta_id) where venta_id is not null;
