-- Llamadas telefónicas desde el CRM con Twilio (fase 1: puente). Twilio llama primero al celular del admin y,
-- al contestar, conecta con el lead. Se guarda el número marcado (PII), estado y duración; la llamada cerrada
-- deja su fila en crm_interacciones (fuente = telefono). Sin grabación ni audio. RLS sin políticas.
create table if not exists public.crm_telefono_llamadas (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.whatsapp_leads(id) on delete cascade,
  numero text not null check (numero ~ '^\+\d{10,15}$'),
  call_sid text unique check (call_sid ~ '^CA[0-9a-f]{32}$'),
  estado text not null default 'iniciando'
    check (estado in ('iniciando', 'llamando_a_ti', 'conectando', 'en_curso', 'terminada', 'no_contesto', 'ocupado', 'fallida', 'cancelada')),
  duracion_seg integer check (duracion_seg >= 0),
  interaccion_id uuid,
  error_codigo text check (char_length(error_codigo) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists crm_telefono_llamadas_contacto_idx on public.crm_telefono_llamadas (contact_id, created_at desc);
alter table public.crm_telefono_llamadas enable row level security;
revoke all on public.crm_telefono_llamadas from anon, authenticated;

alter table public.crm_interacciones drop constraint if exists crm_interacciones_fuente_check;
alter table public.crm_interacciones add constraint crm_interacciones_fuente_check
  check (fuente in ('manual', 'archivo', 'google_meet', 'whatsapp_llamada', 'telefono'));
