-- Nasus Assistant · Básica (demo de inventario por WhatsApp).
-- Un "espacio" por negocio en prueba. Los empleados escriben entradas, salidas y cobros al bot;
-- Haiku los convierte en movimientos. Todo aislado de whatsapp_leads: no crea leads.
-- PII: número del miembro, nombre del negocio y (mientras dura la charla) las últimas líneas de
-- contexto. RLS activo sin políticas (solo service role), nunca en consola.

create table if not exists public.asistente_espacios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 1 and 120),
  sector text check (char_length(sector) <= 200),
  que_registrar text check (char_length(que_registrar) <= 500),
  estado text not null default 'prueba' check (estado in ('prueba', 'activo', 'vencido')),
  -- Plan contratado (en prueba rige el de la Básica). Define cuántas personas pueden usarlo.
  plan text not null default 'basica' check (plan in ('basica', 'pro', 'promax')),
  prueba_vence_at timestamptz not null default (now() + interval '5 days'),
  limite_movimientos integer not null default 50 check (limite_movimientos between 1 and 100000),
  -- Enlace secreto del tablero (demo): 64 hex, sin extensiones.
  token text not null unique default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  created_at timestamptz not null default now()
);

create table if not exists public.asistente_miembros (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  numero text not null unique check (numero ~ '^\d{10,15}$'),
  nombre text check (char_length(nombre) <= 80),
  rol text not null default 'equipo' check (rol in ('dueno', 'equipo')),
  contexto jsonb not null default '[]'::jsonb,
  contexto_at timestamptz,
  dia date,
  llamadas_dia integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists asistente_miembros_espacio_idx on public.asistente_miembros (espacio_id);

-- Alta conversacional en curso (paso 1: negocio y giro; paso 2: qué quiere registrar).
create table if not exists public.asistente_altas (
  numero text primary key check (numero ~ '^\d{10,15}$'),
  paso integer not null default 1 check (paso between 1 and 2),
  nombre text check (char_length(nombre) <= 120),
  sector text check (char_length(sector) <= 200),
  updated_at timestamptz not null default now()
);

create table if not exists public.asistente_productos (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 80),
  nombre_norm text not null,
  unidad text not null default 'pza' check (char_length(unidad) <= 20),
  stock_minimo numeric(14, 3) check (stock_minimo >= 0),
  created_at timestamptz not null default now(),
  unique (espacio_id, nombre_norm)
);

create table if not exists public.asistente_movimientos (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  producto_id uuid not null references public.asistente_productos(id) on delete cascade,
  tipo text not null check (tipo in ('entrada', 'salida')),
  cantidad numeric(14, 3) not null check (cantidad > 0),
  contraparte text check (char_length(contraparte) <= 80),
  monto numeric(14, 2) check (monto >= 0),
  fiado boolean not null default false,
  nota text check (char_length(nota) <= 200),
  registrado_por text check (registrado_por ~ '^\d{10,15}$'),
  anulado_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists asistente_movimientos_espacio_idx on public.asistente_movimientos (espacio_id, created_at desc);

create table if not exists public.asistente_pagos (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  contraparte text not null check (char_length(contraparte) between 1 and 80),
  monto numeric(14, 2) not null check (monto > 0),
  registrado_por text check (registrado_por ~ '^\d{10,15}$'),
  anulado_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists asistente_pagos_espacio_idx on public.asistente_pagos (espacio_id, created_at desc);

-- Consumo de IA por cliente: el id del espacio (un uuid, sin datos personales) para saber cuánto cuesta cada uno.
alter table public.ai_usage_log add column if not exists cliente uuid;
create index if not exists ai_usage_log_cliente_ts_idx on public.ai_usage_log (cliente, ts desc) where cliente is not null;

alter table public.asistente_espacios enable row level security;
alter table public.asistente_miembros enable row level security;
alter table public.asistente_altas enable row level security;
alter table public.asistente_productos enable row level security;
alter table public.asistente_movimientos enable row level security;
alter table public.asistente_pagos enable row level security;

revoke all on public.asistente_espacios from anon, authenticated;
revoke all on public.asistente_miembros from anon, authenticated;
revoke all on public.asistente_altas from anon, authenticated;
revoke all on public.asistente_productos from anon, authenticated;
revoke all on public.asistente_movimientos from anon, authenticated;
revoke all on public.asistente_pagos from anon, authenticated;
