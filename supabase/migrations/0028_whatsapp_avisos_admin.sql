-- Avisos por WhatsApp al número de administrador (lib/whatsapp/avisos-admin.ts).
-- Una fila por "alguien espera respuesta" en una conversación. Sin PII: solo el
-- conversation_id (el número y el nombre se leen de las tablas de WhatsApp al
-- enviar el aviso). RLS activo sin políticas: solo service role.

create table if not exists public.whatsapp_avisos_admin (
  id uuid primary key default gen_random_uuid(),
  conversation_id text not null,
  motivo text not null check (motivo in ('nuevo_contacto', 'sin_respuesta', 'pidio_asesor', 'alta_intencion')),
  creado_en timestamptz not null default now(),
  -- Desde cuándo se espera respuesta humana: un mensaje humano posterior la cierra.
  desde timestamptz not null default now(),
  avisos_enviados integer not null default 0,
  -- null = sin recordatorios pendientes.
  siguiente_aviso_en timestamptz,
  cerrado_en timestamptz,
  cerrado_motivo text check (cerrado_motivo in ('respondido', 'tope')),
  constraint whatsapp_avisos_admin_cierre check ((cerrado_en is null) = (cerrado_motivo is null))
);

-- Un solo aviso abierto por conversación.
create unique index if not exists whatsapp_avisos_admin_abierto_uidx
  on public.whatsapp_avisos_admin (conversation_id) where cerrado_en is null;

create index if not exists whatsapp_avisos_admin_pendientes_idx
  on public.whatsapp_avisos_admin (siguiente_aviso_en) where cerrado_en is null;

alter table public.whatsapp_avisos_admin enable row level security;
revoke all on public.whatsapp_avisos_admin from anon, authenticated;
