-- Cotizador nuevo (/admin/cotizaciones, lib/cotizaciones): una cotización con 1 a 3 opciones,
-- redactada por Claude a partir del contexto del lead y validada por una persona.
-- Sustituye al flujo crm_quotes → crm_proposals (0012–0016), que se conserva solo como histórico.
--
-- Guarda PII del cliente (nombre, empresa, contexto de la conversación): excepción documentada
-- en CLAUDE.md. RLS activo sin políticas: solo service role. Nunca en consola.

create table if not exists public.crm_cotizaciones (
  id uuid primary key default gen_random_uuid(),
  -- Enlace público /propuesta/<slug>: aleatorio, no adivinable.
  slug text not null unique check (slug ~ '^c-[A-Za-z0-9_-]{10,40}$'),
  contact_id uuid references public.whatsapp_leads(id) on delete set null,
  cliente text not null check (char_length(cliente) between 1 and 160),
  -- generando → borrador → aprobada → enviada → aceptada | rechazada; error si falló la IA.
  estado text not null default 'generando'
    check (estado in ('generando', 'borrador', 'aprobada', 'enviada', 'aceptada', 'rechazada', 'error')),
  origen text not null default 'manual' check (origen in ('manual', 'whatsapp')),
  -- Lo que la persona le dijo a Claude además de la conversación (notas, llamada, reunión).
  contexto text not null default '' check (char_length(contexto) <= 8000),
  -- Documento completo (opciones, conceptos con precio, recomendación, términos, demos).
  contenido jsonb not null default '{}'::jsonb,
  vigencia_dias integer not null default 15 check (vigencia_dias between 1 and 90),
  iva_pct numeric(5,2) not null default 16 check (iva_pct between 0 and 30),
  version integer not null default 1,
  modelo text,
  error_generacion text,
  aceptada_opcion text,
  aprobada_at timestamptz,
  enviada_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists crm_cotizaciones_contact_idx on public.crm_cotizaciones (contact_id, created_at desc);
create index if not exists crm_cotizaciones_estado_idx on public.crm_cotizaciones (estado, updated_at desc);

alter table public.crm_cotizaciones enable row level security;
revoke all on public.crm_cotizaciones from anon, authenticated;
