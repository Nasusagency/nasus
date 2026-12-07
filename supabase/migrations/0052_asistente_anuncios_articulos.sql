-- Pro Max (docs/nasus-assistant-pro-promax.md §8): anuncios y artículos para buscadores.
--
-- 1. Anuncios: cada espacio guarda su cuenta publicitaria de Meta y su cuenta de Google Ads (las da de
--    alta la agencia). La sincronización diaria escribe gasto, impresiones y clics por campaña y día.
--    Aparte de acquisition_campaign_metrics (que son las campañas de Nasus).
-- 2. Artículos: el dueño pide un tema por WhatsApp, Claude redacta con los datos del negocio, el dueño
--    responde PUBLICAR y se ve en nasus.mx/n/<slug_publico>/<slug>.
--
-- Sin datos de personas: ids de cuentas, métricas y textos del negocio. Mismas reglas que asistente_*:
-- RLS activo y sin políticas (solo service role), nada en consola.

alter table public.asistente_espacios
  add column if not exists meta_ad_account_id text check (meta_ad_account_id ~ '^\d{5,20}$'),
  add column if not exists google_ads_customer_id text check (google_ads_customer_id ~ '^\d{10}$'),
  add column if not exists anuncios_sync_at timestamptz,
  add column if not exists anuncios_error text check (char_length(anuncios_error) <= 40),
  add column if not exists slug_publico text unique check (slug_publico ~ '^[a-z0-9][a-z0-9-]{2,60}$');

create table if not exists public.asistente_anuncios_metricas (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  plataforma text not null check (plataforma in ('meta', 'google')),
  campana_id text not null check (char_length(campana_id) between 1 and 40),
  campana text not null check (char_length(campana) between 1 and 200),
  fecha date not null,
  impresiones integer not null default 0 check (impresiones >= 0),
  clics integer not null default 0 check (clics >= 0),
  gasto numeric(14, 2) not null default 0 check (gasto >= 0),
  moneda text not null check (moneda ~ '^[A-Z]{3}$'),
  synced_at timestamptz not null default now(),
  unique (espacio_id, plataforma, campana_id, fecha)
);
create index if not exists asistente_anuncios_metricas_idx on public.asistente_anuncios_metricas (espacio_id, fecha desc);

create table if not exists public.asistente_articulos (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  slug text check (slug ~ '^[a-z0-9][a-z0-9-]{2,80}$'),
  tema text not null check (char_length(tema) between 3 and 300),
  detalles text check (char_length(detalles) <= 1500),
  titulo text check (char_length(titulo) <= 120),
  descripcion text check (char_length(descripcion) <= 220),
  cuerpo text check (char_length(cuerpo) <= 20000),
  estado text not null default 'generando' check (estado in ('generando', 'borrador', 'publicado', 'descartado', 'error')),
  solicitado_por text check (solicitado_por ~ '^\d{10,15}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  publicado_at timestamptz,
  unique (espacio_id, slug)
);
create index if not exists asistente_articulos_idx on public.asistente_articulos (espacio_id, created_at desc);

alter table public.asistente_anuncios_metricas enable row level security;
alter table public.asistente_articulos enable row level security;
revoke all on table public.asistente_anuncios_metricas, public.asistente_articulos from anon, authenticated;
