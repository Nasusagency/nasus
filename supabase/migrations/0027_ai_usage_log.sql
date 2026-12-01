-- Consumo de IA: una fila por llamada a un modelo (o por sesión de voz), sin contenido de mensajes.
-- Solo conteos: proveedor, modelo, función, tokens y, para voz, los segundos RESERVADOS (tope, no consumo real).
-- RLS activo y sin políticas: solo la service role (servidor) lee y escribe.

create table if not exists public.ai_usage_log (
  id bigint generated always as identity primary key,
  ts timestamptz not null default now(),
  provider text not null check (char_length(provider) <= 32),
  model text not null check (char_length(model) <= 80),
  feature text not null check (char_length(feature) <= 48),
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  cache_read_tokens integer not null default 0 check (cache_read_tokens >= 0),
  cache_write_tokens integer not null default 0 check (cache_write_tokens >= 0),
  seconds integer check (seconds is null or seconds >= 0)
);

create index if not exists ai_usage_log_ts_idx on public.ai_usage_log (ts desc);
create index if not exists ai_usage_log_feature_ts_idx on public.ai_usage_log (feature, ts desc);

alter table public.ai_usage_log enable row level security;
revoke all on table public.ai_usage_log from anon, authenticated;
