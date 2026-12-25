-- Después de una llamada con IA: el WhatsApp que la persona aceptó recibir. Un mensaje por llamada.
alter table public.crm_prospecto_llamadas
  add column if not exists nombre text check (char_length(nombre) <= 60),
  add column if not exists acepto_whatsapp boolean not null default false,
  add column if not exists whatsapp_at timestamptz,
  add column if not exists whatsapp_error text check (char_length(whatsapp_error) <= 40);
