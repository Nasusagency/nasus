-- Correos automáticos del CRM (lib/email/*): plantillas editables y registro de envíos.
--
-- email_envios NO guarda el correo del destinatario ni el contenido: solo qué plantilla,
-- a qué contacto del CRM, el resultado y el ID de Resend. El permiso de marketing vive
-- en crm_consents (migración 0021). RLS activo sin políticas: solo service role.

create table if not exists public.email_plantillas (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9_]{2,60}$'),
  nombre text not null check (char_length(nombre) between 2 and 120),
  -- transaccional: respuesta a algo que la persona pidió (no requiere permiso de marketing).
  -- marketing: novedades, seguimiento y reactivación (solo con permiso 'granted').
  categoria text not null check (categoria in ('transaccional', 'marketing')),
  asunto text not null check (char_length(asunto) between 1 and 200),
  cuerpo text not null check (char_length(cuerpo) between 1 and 8000),
  activa boolean not null default false,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.email_envios (
  id uuid primary key default gen_random_uuid(),
  plantilla_slug text not null,
  contact_id uuid references public.whatsapp_leads(id) on delete set null,
  estado text not null check (estado in ('pendiente', 'enviado', 'fallido', 'omitido')),
  -- Por qué no se envió: sin_permiso, baja, plantilla_inactiva, tope_diario, sin_correo, duplicado, error.
  motivo text,
  resend_id text,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists email_envios_created_idx on public.email_envios (created_at desc);
create index if not exists email_envios_contact_idx on public.email_envios (contact_id, created_at desc);

alter table public.email_plantillas enable row level security;
alter table public.email_envios enable row level security;
revoke all on public.email_plantillas from anon, authenticated;
revoke all on public.email_envios from anon, authenticated;

-- Plantilla inicial: confirmación al llenar el formulario del sitio (transaccional).
insert into public.email_plantillas (slug, nombre, categoria, asunto, cuerpo, activa) values (
  'bienvenida',
  'Bienvenida al llenar el formulario',
  'transaccional',
  'Recibimos tu mensaje, {{nombre}}',
  E'Hola {{nombre}},\n\nGracias por escribirnos. Recibimos lo que nos contaste de {{empresa}} y una persona de Nasus te contactará.\n\nSi quieres adelantar algo, responde a este correo con más detalles (cuántos casos o mensajes manejan, qué sistemas usan o para cuándo lo necesitan) y lo revisamos juntos.\n\nEquipo Nasus\nnasus.mx',
  false
) on conflict (slug) do nothing;
