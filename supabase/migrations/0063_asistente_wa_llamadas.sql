-- Nasus Assistant · llamadas por WhatsApp con el número del propio negocio (módulo «whatsapp_propio»).
-- Mismo motor que las llamadas del 1602 (Calling API de Meta, señalización por Graph + webhook `calls`),
-- pero con el token del negocio (Vault) y en tablas del espacio. El audio va por WebRTC entre el navegador
-- de quien contesta y Meta: aquí solo pasan los SDP, que se borran al cerrar. Sin transcripción en v1.
-- PII: el número del cliente del negocio. RLS sin políticas (solo service role).

alter table public.asistente_wa_cuentas
  add column if not exists llamadas_activas boolean not null default false;

create table if not exists public.asistente_wa_llamadas (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  phone_number_id text not null check (phone_number_id ~ '^\d{5,25}$'),
  call_id text unique check (char_length(call_id) <= 200),
  contacto text not null check (contacto ~ '^\d{8,15}$'),
  direccion text not null check (direccion in ('entrante', 'saliente')),
  estado text not null check (estado in ('marcando', 'timbrando', 'conectada', 'terminada', 'rechazada', 'perdida', 'fallida')),
  sdp_oferta text check (char_length(sdp_oferta) <= 20000),
  sdp_respuesta text check (char_length(sdp_respuesta) <= 20000),
  error text check (char_length(error) <= 40),
  iniciada_por uuid,
  conectada_at timestamptz,
  terminada_at timestamptz,
  duracion_seg integer check (duracion_seg >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists asistente_wa_llamadas_espacio_idx on public.asistente_wa_llamadas (espacio_id, created_at desc);
create index if not exists asistente_wa_llamadas_abiertas_idx on public.asistente_wa_llamadas (espacio_id, estado) where estado in ('marcando', 'timbrando', 'conectada');
alter table public.asistente_wa_llamadas enable row level security;

-- La bandeja muestra cada llamada como una línea del hilo.
alter table public.asistente_wa_mensajes drop constraint if exists asistente_wa_mensajes_tipo_check;
alter table public.asistente_wa_mensajes add constraint asistente_wa_mensajes_tipo_check
  check (tipo in ('texto', 'imagen', 'audio', 'documento', 'otro', 'llamada'));
