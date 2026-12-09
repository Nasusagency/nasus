-- Nasus Assistant · fase 4: conexiones desde el tablero (Configuración → Conexiones).
-- El dueño o un encargado PIDE conectar sus cuentas de anuncios (Meta, Google Ads, TikTok, ChatGPT).
-- Nunca se conecta solo: la agencia revisa que la cuenta sea de ese negocio (una cuenta ya compartida con
-- Nasus podría ser de otro cliente) y la da de alta en /admin/asistente. Sin PII: ids de cuentas y una nota.
create table if not exists public.asistente_conexiones (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  servicio text not null check (servicio in ('meta_ads', 'google_ads', 'tiktok_ads', 'chatgpt_ads')),
  estado text not null default 'solicitada' check (estado in ('solicitada', 'rechazada', 'atendida')),
  dato text check (char_length(dato) <= 40),
  nota text check (char_length(nota) <= 300),
  motivo text check (char_length(motivo) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (espacio_id, servicio)
);
alter table public.asistente_conexiones enable row level security;
revoke all on public.asistente_conexiones from anon, authenticated;
