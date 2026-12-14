-- Nasus Assistant · Tu WhatsApp, fase 2: el asistente (Haiku) contesta a los clientes del negocio en su propio número.
-- Apagado por defecto: el dueño o un encargado lo enciende y escribe lo que el asistente debe saber (horario, entregas…).
alter table public.asistente_wa_cuentas
  add column if not exists ia_activa boolean not null default false,
  add column if not exists ia_instrucciones text check (char_length(ia_instrucciones) <= 1500),
  add column if not exists ia_precios boolean not null default true;

-- Estado por contacto: cuándo calla la IA (una persona tomó la conversación o la IA pidió ayuda).
-- Sin texto: solo el número del cliente del negocio (ya está en asistente_wa_mensajes) y fechas.
create table if not exists public.asistente_wa_contactos (
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  contacto text not null check (contacto ~ '^\d{8,15}$'),
  ia_pausada_hasta timestamptz,
  motivo text check (motivo in ('persona', 'ayuda', 'manual')),
  updated_at timestamptz not null default now(),
  primary key (espacio_id, contacto)
);

alter table public.asistente_wa_contactos enable row level security;
revoke all on public.asistente_wa_contactos from anon, authenticated;
