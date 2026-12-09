-- Visitas a los artículos (/articulos/[slug]): cuántas personas, buscadores y agentes de IA leen cada uno
-- y de dónde llegan. Tabla aparte de laberinto_visitas para no mezclar el blog con el experimento.
--
-- Sin datos personales: la IP no se guarda, solo un HMAC de IP + día (igual que el Laberinto). Las visitas
-- con sesión de admin no se cuentan. RLS activo y sin políticas: solo la service role lee y escribe.

create table if not exists public.articulo_visitas (
  id bigint generated always as identity primary key,
  ts timestamptz not null default now(),
  slug text not null check (char_length(slug) <= 120),
  tipo_visitante text not null,
  agente text check (agente is null or char_length(agente) <= 60),
  referer_host text check (referer_host is null or char_length(referer_host) <= 120),
  ip_hash text
);

create index if not exists articulo_visitas_ts_idx on public.articulo_visitas (ts desc);
create index if not exists articulo_visitas_slug_ts_idx on public.articulo_visitas (slug, ts desc);

alter table public.articulo_visitas enable row level security;
revoke all on table public.articulo_visitas from anon, authenticated;
