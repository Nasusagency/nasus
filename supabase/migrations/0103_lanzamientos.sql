-- Nasus Assistant · estudio de lanzamiento (Pro Max, módulo «opinion»).
-- `pide` = lo que el cliente pidió y el negocio no tiene («chocolate con avellana»), sin datos de la persona. De ahí sale
-- «Lo que te piden y no tienes». Los estudios se guardan en `simulaciones` con origen «lanzamiento». Sin PII nueva.
alter table public.asistente_opiniones
  add column if not exists pide text check (char_length(pide) <= 60);

alter table public.simulaciones drop constraint if exists simulaciones_origen_check;
alter table public.simulaciones add constraint simulaciones_origen_check check (origen in ('publico', 'tablero', 'clientes', 'lanzamiento'));
