-- Noticiero de IA por WhatsApp: quien pide una noticia queda en la lista hasta que escriba SALIR.

create table if not exists public.noticiero_suscriptores (
  id uuid primary key default gen_random_uuid(),
  -- Canónico (52 + 10 dígitos); `wa_id` es como lo manda Meta y con el que se guardan sus mensajes.
  numero text not null unique check (numero ~ '^\d{8,15}$'),
  wa_id text not null check (wa_id ~ '^\d{8,15}$'),
  estado text not null default 'activo' check (estado in ('activo', 'baja')),
  -- Prueba del permiso: qué escribió y cuándo.
  texto_alta text not null check (char_length(texto_alta) <= 300),
  alta_at timestamptz not null default now(),
  baja_at timestamptz,
  nota_origen text check (char_length(nota_origen) <= 120),
  ultima_nota text check (char_length(ultima_nota) <= 120),
  giro text check (char_length(giro) <= 120),
  -- Hasta cuándo lo que escriba sigue en el noticiero.
  sesion_hasta timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists noticiero_suscriptores_activos_idx on public.noticiero_suscriptores (id) where estado = 'activo';
alter table public.noticiero_suscriptores enable row level security;
revoke all on public.noticiero_suscriptores from anon, authenticated;

-- Qué nota recibió cada quien: nunca dos veces la misma. Sin texto ni número.
create table if not exists public.noticiero_envios (
  id uuid primary key default gen_random_uuid(),
  suscriptor_id uuid not null references public.noticiero_suscriptores(id) on delete cascade,
  nota text not null check (char_length(nota) <= 120),
  canal text not null check (canal in ('respuesta', 'texto', 'plantilla')),
  error text check (char_length(error) <= 60),
  created_at timestamptz not null default now(),
  unique (suscriptor_id, nota)
);
create index if not exists noticiero_envios_fecha_idx on public.noticiero_envios (created_at desc);
alter table public.noticiero_envios enable row level security;
revoke all on public.noticiero_envios from anon, authenticated;

-- Interruptores (una sola fila). El envío diario nace apagado.
create table if not exists public.noticiero_ajustes (
  id boolean primary key default true check (id),
  activo boolean not null default true,
  diario boolean not null default false,
  plantilla boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.noticiero_ajustes (id) values (true) on conflict (id) do nothing;
alter table public.noticiero_ajustes enable row level security;
revoke all on public.noticiero_ajustes from anon, authenticated;
