-- Llamadas y reuniones con un contacto: lo que se habló, en qué quedaron y el siguiente paso.
-- Guarda notas escritas por el equipo (pueden traer PII): RLS activo sin políticas (solo service role).
create table if not exists public.crm_interacciones (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.whatsapp_leads(id) on delete cascade,
  tipo text not null check (tipo in ('llamada', 'reunion')),
  -- llamada: contestó / no contestó / buzón / reprogramar. reunión: siempre 'realizada'.
  resultado text not null default 'realizada'
    check (resultado in ('realizada', 'no_contesto', 'buzon', 'reprogramar')),
  medio text check (medio in ('telefono', 'whatsapp', 'meet', 'zoom', 'presencial', 'otro')),
  ocurrio_at timestamptz not null default now(),
  duracion_min integer check (duracion_min between 0 and 600),
  notas text not null default '' check (char_length(notas) <= 20000),
  resumen text check (char_length(resumen) <= 2000),
  acuerdos text[] not null default '{}',
  siguiente_paso text check (char_length(siguiente_paso) <= 500),
  siguiente_at timestamptz,
  resumen_modelo text,
  created_by text not null default 'admin',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists crm_interacciones_contact_idx on public.crm_interacciones (contact_id, ocurrio_at desc);
create index if not exists crm_interacciones_siguiente_idx on public.crm_interacciones (siguiente_at) where siguiente_at is not null;
alter table public.crm_interacciones enable row level security;
revoke all on public.crm_interacciones from anon, authenticated;
