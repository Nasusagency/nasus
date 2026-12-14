-- Nasus Assistant · Tu WhatsApp, fase 3: fotos y audios de los clientes del negocio.
-- Solo la referencia de Meta (no el archivo): la bandeja lo baja al momento con el token del negocio (Meta lo guarda ~30 días).
alter table public.asistente_wa_mensajes
  add column if not exists media_id text check (media_id ~ '^[\w-]{1,64}$'),
  add column if not exists media_mime text check (char_length(media_mime) <= 80),
  add column if not exists transcripcion text check (char_length(transcripcion) <= 1500);
