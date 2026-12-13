-- Anuncios fase 3: la ventana de 30 min para responder ANUNCIAR cuenta desde que se mandó el resumen
-- (propuesta_at), no desde updated_at, que otras escrituras (pausar, revisar) también tocan. Sin PII.
alter table public.asistente_campanas add column if not exists propuesta_at timestamptz;

drop index if exists public.asistente_campanas_propuesta;
create index if not exists asistente_campanas_propuesta
  on public.asistente_campanas (espacio_id, pedida_por, propuesta_at desc) where origen = 'whatsapp' and estado = 'en_pausa';
