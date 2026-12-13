-- Nasus Assistant · lanzar anuncios en Meta, fase 2: campañas creadas desde el tablero (docs/asistente-anuncios-meta.md).
-- Todo nace en pausa en la cuenta del propio negocio; solo el dueño la enciende escribiendo ANUNCIAR.
-- Sin PII: ids de Meta, objetivo, presupuesto, fechas, zona (nombre de ciudad o estado), conteos y códigos de error.
create table if not exists public.asistente_campanas (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  cuenta_id text not null check (cuenta_id ~ '^[0-9]{5,20}$'),
  pedida_por uuid references public.asistente_miembros(id) on delete set null,
  nombre text not null check (char_length(nombre) between 1 and 80),
  objetivo text not null check (objetivo in ('trafico', 'reconocimiento')),
  diario_mxn integer not null check (diario_mxn between 1 and 100000),
  dias smallint not null check (dias between 1 and 30),
  zona text check (char_length(zona) <= 120),
  meta_campana_id text check (meta_campana_id ~ '^[0-9]{1,30}$'),
  meta_conjunto_id text check (meta_conjunto_id ~ '^[0-9]{1,30}$'),
  meta_creativo_id text check (meta_creativo_id ~ '^[0-9]{1,30}$'),
  meta_anuncio_id text check (meta_anuncio_id ~ '^[0-9]{1,30}$'),
  estado text not null default 'creando' check (estado in ('creando', 'en_pausa', 'activando', 'activa', 'pausada', 'rechazada', 'terminada', 'descartada', 'error')),
  estado_meta text check (char_length(estado_meta) <= 40),
  error text check (char_length(error) <= 60),
  confirmada_por uuid references public.asistente_miembros(id) on delete set null,
  confirmada_at timestamptz,
  inicio_at timestamptz,
  fin_at timestamptz,
  gasto numeric(12, 2),
  impresiones bigint,
  clics bigint,
  revisada_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists asistente_campanas_espacio on public.asistente_campanas (espacio_id, created_at desc);
-- Una creación a la vez por espacio (evita doble clic y corridas paralelas).
create unique index if not exists asistente_campanas_una_creando on public.asistente_campanas (espacio_id) where estado in ('creando', 'activando');
alter table public.asistente_campanas enable row level security;
revoke all on public.asistente_campanas from anon, authenticated;
