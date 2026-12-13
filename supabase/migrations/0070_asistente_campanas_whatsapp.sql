-- Lanzar anuncios en Meta, fase 3: «anúnciala» por WhatsApp (docs/asistente-anuncios-meta.md).
-- origen distingue lo preparado por WhatsApp (ANUNCIAR / DESCARTAR en 30 min) de lo del tablero.
-- wa_media evita que la misma foto arme dos campañas si la ruta interna se llama dos veces. Sin PII.
alter table public.asistente_campanas
  add column if not exists origen text not null default 'tablero' check (origen in ('tablero', 'whatsapp')),
  add column if not exists wa_media text check (wa_media is null or wa_media ~ '^[A-Za-z0-9_-]{1,64}$');

create unique index if not exists asistente_campanas_wa_media
  on public.asistente_campanas (espacio_id, wa_media) where wa_media is not null;

create index if not exists asistente_campanas_propuesta
  on public.asistente_campanas (espacio_id, pedida_por, updated_at desc) where origen = 'whatsapp' and estado = 'en_pausa';
