-- Resultados que Meta y Google atribuyen a cada campaña (pixel, formularios, conversaciones).
-- Sin pixel quedan en 0; sin PII.
alter table public.asistente_anuncios_metricas
  add column if not exists conversiones numeric(14,2) not null default 0 check (conversiones >= 0),
  add column if not exists conversaciones integer not null default 0 check (conversaciones >= 0),
  add column if not exists valor numeric(14,2) not null default 0 check (valor >= 0);
