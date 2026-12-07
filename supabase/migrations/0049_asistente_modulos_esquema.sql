-- Fase 1 de Pro / Pro Max (docs/nasus-assistant-pro-promax.md §5 y §5b).
--
-- 1. Módulos por negocio: qué partes ve y usa cada espacio (por defecto, las de su plan).
-- 2. Perfil del negocio: lo que el administrador IA sabe del negocio (servicios, horarios, tono).
-- 3. Personalización sin SQL: la IA nunca crea tablas reales. Los campos y «tablas» que pide el dueño
--    se guardan como datos (definiciones + jsonb) y el código los valida antes de aplicarlos.
-- 4. Bitácora de cambios con deshacer.
--
-- Mismas reglas que el resto de asistente_*: RLS activo y sin políticas (solo service role), nada en consola.
-- Los valores de campos personalizados pueden contener datos de personas: excepción en CLAUDE.md §6.4.

alter table public.asistente_espacios
  add column if not exists modulos jsonb not null default '{}'::jsonb,
  add column if not exists perfil jsonb not null default '{}'::jsonb;

alter table public.asistente_productos add column if not exists extra jsonb not null default '{}'::jsonb;
alter table public.asistente_movimientos add column if not exists extra jsonb not null default '{}'::jsonb;

-- «Tablas» propias del negocio (p. ej. «Mascotas», «Citas por mascota»).
create table if not exists public.asistente_objetos (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  clave text not null check (clave ~ '^[a-z][a-z0-9_]{0,39}$'),
  nombre text not null check (char_length(nombre) between 1 and 60),
  archivado_at timestamptz,
  created_at timestamptz not null default now(),
  unique (espacio_id, clave)
);

-- Campos propios: de un objeto base (productos, movimientos) o de un objeto del negocio (o:<clave>).
create table if not exists public.asistente_campos (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  objeto text not null check (objeto ~ '^(productos|movimientos|o:[a-z][a-z0-9_]{0,39})$'),
  clave text not null check (clave ~ '^[a-z][a-z0-9_]{0,39}$'),
  nombre text not null check (char_length(nombre) between 1 and 60),
  tipo text not null check (tipo in ('texto', 'numero', 'dinero', 'fecha', 'si_no', 'opcion', 'telefono')),
  opciones jsonb not null default '[]'::jsonb,
  archivado_at timestamptz,
  created_at timestamptz not null default now(),
  unique (espacio_id, objeto, clave)
);

create table if not exists public.asistente_registros (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  objeto_id uuid not null references public.asistente_objetos(id) on delete cascade,
  datos jsonb not null default '{}'::jsonb,
  registrado_por text check (registrado_por ~ '^\d{10,15}$'),
  anulado_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists asistente_registros_objeto_idx on public.asistente_registros (espacio_id, objeto_id, created_at desc);

-- Bitácora: lo que pidió el dueño, lo que se aplicó y cómo deshacerlo.
create table if not exists public.asistente_cambios (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  solicitado_por text check (solicitado_por ~ '^\d{10,15}$'),
  tipo text not null check (char_length(tipo) <= 40),
  detalle jsonb not null default '{}'::jsonb,
  estado text not null default 'propuesto' check (estado in ('propuesto', 'aplicado', 'deshecho', 'rechazado')),
  created_at timestamptz not null default now(),
  aplicado_at timestamptz,
  deshecho_at timestamptz
);
create index if not exists asistente_cambios_espacio_idx on public.asistente_cambios (espacio_id, created_at desc);

alter table public.asistente_objetos enable row level security;
alter table public.asistente_campos enable row level security;
alter table public.asistente_registros enable row level security;
alter table public.asistente_cambios enable row level security;
revoke all on table public.asistente_objetos, public.asistente_campos, public.asistente_registros, public.asistente_cambios from anon, authenticated;
