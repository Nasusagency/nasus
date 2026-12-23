-- Simulador de ideas y su prueba de acierto.
-- Sin datos de personas: las "personas" son simuladas a partir de una encuesta pública. El texto de la idea lo escribe
-- quien simula. RLS activo y sin políticas: solo la service role.

create table if not exists public.simulaciones (
  id uuid primary key default gen_random_uuid(),
  -- Para seguir en Nasus Assistant desde la página pública.
  codigo text not null unique check (codigo ~ '^[A-Z2-9]{8}$'),
  origen text not null check (origen in ('publico', 'tablero')),
  espacio_id uuid references public.asistente_espacios(id) on delete cascade,
  entrada jsonb not null,
  resultado jsonb not null,
  -- Lo que pasó en la vida real, para medir si el simulador le atina.
  real text check (real in ('a', 'b', 'parecido', 'bien', 'regular', 'mal')),
  real_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists simulaciones_espacio_idx on public.simulaciones (espacio_id, created_at desc) where espacio_id is not null;
create index if not exists simulaciones_sueltas_idx on public.simulaciones (created_at) where espacio_id is null;
alter table public.simulaciones enable row level security;
revoke all on public.simulaciones from anon, authenticated;

-- Prueba de acierto (/admin/simulador): una corrida y una fila por experimento. Se puede pausar y retomar.
create table if not exists public.simulador_pruebas (
  id uuid primary key default gen_random_uuid(),
  estado text not null default 'corriendo' check (estado in ('corriendo', 'terminada')),
  resultado jsonb,
  usd numeric(10, 4) not null default 0,
  ocupada_hasta timestamptz,
  created_at timestamptz not null default now(),
  terminada_at timestamptz
);
alter table public.simulador_pruebas enable row level security;
revoke all on public.simulador_pruebas from anon, authenticated;

create table if not exists public.simulador_prueba_filas (
  prueba_id uuid not null references public.simulador_pruebas(id) on delete cascade,
  par text not null check (char_length(par) <= 60),
  simple real, fuerte real, panel real,
  created_at timestamptz not null default now(),
  primary key (prueba_id, par)
);
alter table public.simulador_prueba_filas enable row level security;
revoke all on public.simulador_prueba_filas from anon, authenticated;
