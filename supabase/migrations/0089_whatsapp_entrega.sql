-- Estado de entrega de cada mensaje que sale del 1602: enviado, entregado, leído o el motivo del fallo.
-- Meta lo avisa en el mismo webhook (`statuses`) con el id del mensaje. Sin PII nueva: id, fechas y código.
-- Misma tabla y mismas condiciones: RLS activo sin políticas (solo service role).
alter type public.whatsapp_delivery_status add value if not exists 'delivered';
alter type public.whatsapp_delivery_status add value if not exists 'read';

alter table public.whatsapp_mensajes
  add column if not exists wa_message_id text check (char_length(wa_message_id) <= 256),
  add column if not exists entregado_at timestamptz,
  add column if not exists leido_at timestamptz,
  add column if not exists entrega_error text check (char_length(entrega_error) <= 40),
  add column if not exists entrega_detalle text check (char_length(entrega_detalle) <= 200);

create index if not exists whatsapp_mensajes_wa_message_id_idx
  on public.whatsapp_mensajes (wa_message_id) where wa_message_id is not null;
