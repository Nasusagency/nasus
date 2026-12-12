-- Nasus Assistant · publicar por WhatsApp: la persona manda la foto o el video al asistente, recibe la
-- propuesta (texto, cuentas y hora) en el borrador y responde SÍ / AHORA / NO / «TEXTO: …».
alter table public.asistente_publicaciones
  add column if not exists origen text not null default 'tablero' check (origen in ('tablero', 'whatsapp'));
create index if not exists asistente_publicaciones_propuesta on public.asistente_publicaciones (espacio_id, creada_por, updated_at desc)
  where estado = 'borrador' and origen = 'whatsapp';
