-- Nasus Assistant · importar Excel y «Tus cuentas» con un clic.
--
-- 1) Importaciones: cada Excel o CSV que sube el negocio (tablero o WhatsApp) deja una fila aquí, sin PII
--    (tipo, origen, conteos). Los movimientos y pagos que crea llevan `importacion_id`: así se puede
--    deshacer una carga completa (se anulan, no se borran) y no cuentan contra los 50 movimientos de la prueba.
-- 2) Tus cuentas: además de anuncios, el negocio puede pedir con un clic que Nasus le conecte su WhatsApp,
--    le dé un correo, le conecte o le haga su página, o le active llamadas. Siguen siendo solicitudes
--    que atiende la agencia.

create table if not exists public.asistente_importaciones (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  tipo text not null check (tipo in ('productos', 'contactos', 'compras', 'ventas', 'pagos')),
  origen text not null check (origen in ('tablero', 'whatsapp', 'soporte')),
  filas integer not null default 0 check (filas >= 0),
  creados integer not null default 0 check (creados >= 0),
  actualizados integer not null default 0 check (actualizados >= 0),
  movimientos integer not null default 0 check (movimientos >= 0),
  errores integer not null default 0 check (errores >= 0),
  deshecha_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists asistente_importaciones_espacio_idx on public.asistente_importaciones (espacio_id, created_at desc);
alter table public.asistente_importaciones enable row level security;
revoke all on public.asistente_importaciones from anon, authenticated;

alter table public.asistente_movimientos add column if not exists importacion_id uuid references public.asistente_importaciones(id) on delete set null;
alter table public.asistente_pagos add column if not exists importacion_id uuid references public.asistente_importaciones(id) on delete set null;
create index if not exists asistente_movimientos_importacion_idx on public.asistente_movimientos (importacion_id) where importacion_id is not null;
create index if not exists asistente_pagos_importacion_idx on public.asistente_pagos (importacion_id) where importacion_id is not null;

alter table public.asistente_conexiones drop constraint if exists asistente_conexiones_servicio_check;
alter table public.asistente_conexiones add constraint asistente_conexiones_servicio_check
  check (servicio in ('meta_ads', 'google_ads', 'tiktok_ads', 'chatgpt_ads', 'whatsapp', 'correo', 'pagina_web', 'llamadas'));
