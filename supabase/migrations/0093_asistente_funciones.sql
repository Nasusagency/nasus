-- Nasus Assistant: funciones que dependen de una cuenta o aprobación externa (lib/asistente/disponibilidad.ts).
-- Una fila = el equipo la probó: los planes dejan de decir «Pronto». Sin datos personales. RLS activo sin políticas.
create table if not exists public.asistente_funciones (
  id text primary key check (id in ('cobro_mp', 'factura', 'wa_propio', 'redes', 'telefono', 'anuncios_crear', 'redes_mas', 'clientes_anuncio', 'voz_sitio')),
  probada_at timestamptz not null default now()
);
alter table public.asistente_funciones enable row level security;
revoke all on public.asistente_funciones from anon, authenticated;

-- «Hazlo por mí» también para la facturación y las llamadas por teléfono.
alter table public.asistente_conexiones drop constraint if exists asistente_conexiones_servicio_check;
alter table public.asistente_conexiones add constraint asistente_conexiones_servicio_check
  check (servicio in ('meta_ads', 'google_ads', 'tiktok_ads', 'chatgpt_ads', 'whatsapp', 'correo', 'pagina_web', 'llamadas', 'facturacion', 'telefono',
    'red_facebook', 'red_instagram', 'red_threads', 'red_youtube', 'red_tiktok', 'red_x', 'red_linkedin', 'red_pinterest'));
