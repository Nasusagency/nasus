-- Personas de verdad en el sitio. `page_view` cuenta cada vez que se carga una página (también robots que
-- se hacen pasar por navegador); `lectura` solo se manda si alguien estuvo unos segundos con la página
-- visible y movió, tocó o bajó. `noticiero_click` = tocó «Recíbela por WhatsApp» en un artículo.
-- Mismo registro sin datos personales: sin IP (solo HMAC de IP + día en metadata), nombre ni teléfono.
alter table public.acquisition_events drop constraint if exists acquisition_events_event_type_check;
alter table public.acquisition_events add constraint acquisition_events_event_type_check
  check (event_type in ('page_view', 'whatsapp_click', 'assistant_demo_click', 'asistente_paso', 'lectura', 'noticiero_click'));

create index if not exists acquisition_events_audiencia_idx on public.acquisition_events (created_at)
  where event_type in ('lectura', 'noticiero_click');
