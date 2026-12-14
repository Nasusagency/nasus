-- Caja, fase 3a: folio consecutivo por negocio para cada venta o cobro de caja. Sin PII nueva.
alter table public.asistente_espacios add column if not exists caja_folio integer not null default 0;
alter table public.asistente_movimientos add column if not exists folio integer;
alter table public.asistente_pagos add column if not exists folio integer;

-- Siguiente folio del negocio, atómico (dos cajas cobrando a la vez nunca comparten folio).
create or replace function public.asistente_caja_siguiente_folio(p_espacio uuid)
returns integer
language sql
security invoker
set search_path = public
as $$
  update public.asistente_espacios set caja_folio = caja_folio + 1 where id = p_espacio returning caja_folio;
$$;
revoke all on function public.asistente_caja_siguiente_folio(uuid) from public, anon, authenticated;
grant execute on function public.asistente_caja_siguiente_folio(uuid) to service_role;
