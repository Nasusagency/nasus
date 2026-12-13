-- Proveedor de la suscripción de Nasus Assistant: mercadopago (default, lo que ya existía) o paypal.
-- mp_preapproval_id guarda el id de la suscripción del proveedor (columna con nombre histórico) y
-- mp_estado el estado normalizado (pending | authorized | paused | cancelled).
alter table public.asistente_espacios add column if not exists pago_proveedor text not null default 'mercadopago' check (pago_proveedor in ('mercadopago','paypal'));
alter table public.asistente_altas add column if not exists pago_proveedor text not null default 'mercadopago' check (pago_proveedor in ('mercadopago','paypal'));
