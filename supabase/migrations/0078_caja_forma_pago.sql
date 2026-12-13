-- Caja (punto de venta), fase 2: forma de pago y agrupación por venta para el corte de caja.
-- Sin PII nueva: solo la forma (efectivo, transferencia, tarjeta) y un id que agrupa las líneas de una venta.
alter table public.asistente_movimientos
  add column if not exists forma_pago text check (forma_pago in ('efectivo', 'transferencia', 'tarjeta')),
  add column if not exists venta_id uuid;
alter table public.asistente_pagos
  add column if not exists forma_pago text check (forma_pago in ('efectivo', 'transferencia', 'tarjeta')),
  add column if not exists venta_id uuid;
create index if not exists asistente_movimientos_venta_idx on public.asistente_movimientos (espacio_id, venta_id) where venta_id is not null;
create index if not exists asistente_pagos_venta_idx on public.asistente_pagos (espacio_id, venta_id) where venta_id is not null;
