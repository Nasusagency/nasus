-- Nasus Assistant · fase 3: leads del sitio del negocio y correos a sus clientes (módulos «leads» y «correos», Pro).
-- El negocio pega un formulario (o comparte /f/<clave>) y cada envío cae en asistente_leads. Desde el tablero
-- puede responder por correo (Resend, reply-to = correo del negocio) y mandar campañas SOLO a quien marcó la casilla.
-- PII: nombre, teléfono, correo y mensaje de personas que escribieron al negocio. RLS sin políticas (solo service role).

alter table public.asistente_espacios add column if not exists form_clave text unique check (form_clave ~ '^[a-f0-9]{24}$');
alter table public.asistente_espacios add column if not exists correo_respuesta text check (char_length(correo_respuesta) <= 254);
alter table public.asistente_espacios add column if not exists leads_aviso_at timestamptz;

create table if not exists public.asistente_leads (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  nombre text check (char_length(nombre) <= 120),
  telefono text check (char_length(telefono) <= 20),
  correo text check (char_length(correo) <= 254),
  mensaje text check (char_length(mensaje) <= 1000),
  origen text not null default 'formulario' check (origen in ('formulario', 'enlace')),
  pagina text check (char_length(pagina) <= 120),          -- solo el dominio de donde vino
  estado text not null default 'nuevo' check (estado in ('nuevo', 'contactado', 'ganado', 'perdido')),
  acepta_correos boolean not null default false,
  consentimiento_texto text check (char_length(consentimiento_texto) <= 400),
  consentimiento_at timestamptz,
  baja_at timestamptz,
  ip_hash text check (char_length(ip_hash) <= 64),          -- HMAC de IP + día, solo para el límite de envíos
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists asistente_leads_espacio_idx on public.asistente_leads (espacio_id, created_at desc, id);
create index if not exists asistente_leads_ip_idx on public.asistente_leads (espacio_id, ip_hash, created_at desc);
alter table public.asistente_leads enable row level security;
revoke all on public.asistente_leads from anon, authenticated;

-- Envíos: sin correo ni cuerpo; solo a qué lead, asunto, tipo y resultado.
create table if not exists public.asistente_correos (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  lead_id uuid references public.asistente_leads(id) on delete set null,
  tipo text not null check (tipo in ('respuesta', 'campana')),
  campana_id uuid,
  asunto text check (char_length(asunto) <= 150),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'enviado', 'omitido', 'fallido')),
  motivo text check (char_length(motivo) <= 40),
  resend_id text,
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  unique (espacio_id, idempotency_key)
);
create index if not exists asistente_correos_espacio_idx on public.asistente_correos (espacio_id, created_at desc);
alter table public.asistente_correos enable row level security;
revoke all on public.asistente_correos from anon, authenticated;
