-- Pasos dentro de /asistente (giro, demo, plan, registro, WhatsApp) para ver dónde se va la gente.
-- Mismo registro sin datos personales que page_view: solo sesión anónima, UTMs y el paso en metadata.
alter table public.acquisition_events drop constraint if exists acquisition_events_event_type_check;
alter table public.acquisition_events add constraint acquisition_events_event_type_check
  check (event_type in ('page_view', 'whatsapp_click', 'assistant_demo_click', 'asistente_paso'));
