-- Llamadas por WhatsApp (Calling API de Meta) desde el 1602.
-- Una fila por llamada: el navegador del admin pone el audio (WebRTC) y el servidor
-- solo hace la señalización con Meta. La transcripción la hace Meta y llega por webhook;
-- se guarda en crm_interacciones (fuente = whatsapp_llamada), no aquí.
-- PII: número del contacto. RLS activo sin políticas (solo service role), nunca en consola.
-- Los SDP (llevan IPs de red) se borran al terminar la llamada.

create table if not exists public.whatsapp_llamadas (
  id uuid primary key default gen_random_uuid(),
  call_id text unique,
  contact_id uuid references public.whatsapp_leads(id) on delete set null,
  numero text not null check (numero ~ '^\d{8,15}$'),
  direccion text not null check (direccion in ('saliente', 'entrante')),
  estado text not null default 'marcando'
    check (estado in ('marcando', 'timbrando', 'conectada', 'terminada', 'rechazada', 'perdida', 'fallida')),
  sdp_oferta text check (char_length(sdp_oferta) <= 20000),
  sdp_respuesta text check (char_length(sdp_respuesta) <= 20000),
  transcribir boolean not null default true,
  error text check (char_length(error) <= 120),
  conectada_at timestamptz,
  terminada_at timestamptz,
  duracion_seg integer check (duracion_seg between 0 and 86400),
  interaccion_id uuid references public.crm_interacciones(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists whatsapp_llamadas_estado_idx on public.whatsapp_llamadas (estado, created_at desc);
create index if not exists whatsapp_llamadas_contact_idx on public.whatsapp_llamadas (contact_id, created_at desc);

alter table public.whatsapp_llamadas enable row level security;
revoke all on public.whatsapp_llamadas from anon, authenticated;
