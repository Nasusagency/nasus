-- Facturación (CFDI 4.0 con Facturama como PAC): base de datos. Fase 1 para Nasus; multi-cliente desde el diseño:
-- toda fila cuelga de una `fact_cuentas` (la de Nasus es la primera; un negocio del Assistant sería otra con espacio_id).
-- Datos fiscales = datos personales (RFC, razón social, domicilio fiscal): RLS activo sin políticas, sin acceso para
-- anon/authenticated, todo filtrado por cuenta_id, nunca en consola. Los CSD (certificado, llave y contraseña) NO viven
-- aquí: irán solo a Supabase Vault y la tabla guarda únicamente su estado y vencimiento.

create table if not exists public.fact_cuentas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 1 and 120),
  espacio_id uuid references public.asistente_espacios(id) on delete cascade,
  created_at timestamptz not null default now()
);
create unique index if not exists fact_cuentas_espacio_uq on public.fact_cuentas (espacio_id) where espacio_id is not null;

create table if not exists public.fact_emisores (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid not null references public.fact_cuentas(id) on delete cascade,
  rfc text not null check (rfc ~ '^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$'),
  razon_social text not null check (char_length(razon_social) between 1 and 250),
  regimen_fiscal text not null check (regimen_fiscal ~ '^\d{3}$'),
  codigo_postal text not null check (codigo_postal ~ '^\d{5}$'),
  serie text check (serie ~ '^[A-Z0-9]{1,10}$'),
  csd_estado text not null default 'sin_cargar' check (csd_estado in ('sin_cargar', 'cargado', 'vencido', 'error')),
  csd_vence_at timestamptz,
  created_at timestamptz not null default now(),
  unique (cuenta_id, rfc)
);

create table if not exists public.fact_clientes (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid not null references public.fact_cuentas(id) on delete cascade,
  rfc text not null check (rfc ~ '^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$'),
  razon_social text not null check (char_length(razon_social) between 1 and 250),
  regimen_fiscal text not null check (regimen_fiscal ~ '^\d{3}$'),
  codigo_postal text not null check (codigo_postal ~ '^\d{5}$'),
  uso_cfdi text not null check (char_length(uso_cfdi) between 3 and 4),
  correo text check (char_length(correo) <= 200),
  lead_id uuid, -- opcional: el lead del CRM del que salió
  created_at timestamptz not null default now(),
  unique (cuenta_id, rfc)
);

create table if not exists public.fact_productos (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid not null references public.fact_cuentas(id) on delete cascade,
  descripcion text not null check (char_length(descripcion) between 1 and 1000),
  clave_prod_serv text not null check (clave_prod_serv ~ '^\d{8}$'),
  clave_unidad text not null check (clave_unidad ~ '^[A-Z0-9]{2,3}$'),
  precio_sin_iva numeric(14, 6) not null check (precio_sin_iva >= 0),
  objeto_imp text not null default '02' check (objeto_imp in ('01', '02', '03', '04')),
  iva_tasa numeric(5, 4) check (iva_tasa between 0 and 1),
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.fact_comprobantes (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid not null references public.fact_cuentas(id) on delete cascade,
  emisor_id uuid not null references public.fact_emisores(id),
  cliente_id uuid not null references public.fact_clientes(id),
  tipo text not null default 'I' check (tipo in ('I', 'E', 'P')), -- ingreso, egreso (nota de crédito), pago
  estado text not null default 'borrador' check (estado in ('borrador', 'timbrando', 'timbrada', 'cancelada', 'error')),
  serie text, folio text,
  uuid_sat text unique check (uuid_sat ~ '^[0-9A-Fa-f-]{36}$'),
  facturama_id text,
  moneda text not null default 'MXN' check (moneda ~ '^[A-Z]{3}$'),
  forma_pago text not null check (forma_pago ~ '^\d{2}$'),
  metodo_pago text not null check (metodo_pago in ('PUE', 'PPD')),
  subtotal numeric(14, 2) not null check (subtotal >= 0),
  descuento numeric(14, 2) not null default 0,
  iva_trasladado numeric(14, 2) not null default 0,
  retenciones numeric(14, 2) not null default 0,
  total numeric(14, 2) not null check (total >= 0),
  conceptos jsonb not null check (jsonb_typeof(conceptos) = 'array'), -- lo timbrado, tal cual (evidencia)
  -- Idempotencia: un mismo origen (p. ej. un pago de Mercado Pago) nunca genera dos facturas.
  origen text not null default 'manual' check (origen in ('manual', 'pago_asistente', 'cotizacion', 'recurrente')),
  origen_ref text check (char_length(origen_ref) <= 120),
  error_codigo text check (char_length(error_codigo) <= 60),
  cancelacion_motivo text check (cancelacion_motivo in ('01', '02', '03', '04')),
  timbrada_at timestamptz,
  cancelada_at timestamptz,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists fact_comprobantes_origen_uq on public.fact_comprobantes (cuenta_id, origen, origen_ref) where origen_ref is not null;
create index if not exists fact_comprobantes_cuenta_idx on public.fact_comprobantes (cuenta_id, created_at desc);
create index if not exists fact_comprobantes_estado_idx on public.fact_comprobantes (cuenta_id, estado);

alter table public.fact_cuentas enable row level security;
alter table public.fact_emisores enable row level security;
alter table public.fact_clientes enable row level security;
alter table public.fact_productos enable row level security;
alter table public.fact_comprobantes enable row level security;
revoke all on public.fact_cuentas, public.fact_emisores, public.fact_clientes, public.fact_productos, public.fact_comprobantes from anon, authenticated;
