-- Entrega 3 del cotizador: envío por correo / WhatsApp y seguimiento.
-- Mismas condiciones que 0032: RLS activo sin políticas (solo service role).
alter table public.crm_cotizaciones
  add column if not exists canales_envio text[] not null default '{}',
  add column if not exists envio_correo_ref text,          -- id del proveedor (Gmail threadId o Resend id); nunca el correo
  add column if not exists envio_correo_proveedor text check (envio_correo_proveedor in ('gmail','resend')),
  add column if not exists vista_at timestamptz,
  add column if not exists vistas int not null default 0,
  add column if not exists respondio_at timestamptz,
  add column if not exists aviso_respuesta_at timestamptz,
  add column if not exists cerrada_at timestamptz;

create index if not exists crm_cotizaciones_enviadas_idx
  on public.crm_cotizaciones (contact_id, enviada_at desc) where estado = 'enviada';
