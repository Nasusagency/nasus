-- Nasus Assistant: Stripe como tercer proveedor de pago de la membresía (además de Mercado Pago y PayPal).
-- `mp_preapproval_id` guarda el id de Stripe (sesión de Checkout `cs_…` mientras no paga; suscripción `sub_…` después).
alter table public.asistente_espacios drop constraint if exists asistente_espacios_pago_proveedor_check;
alter table public.asistente_espacios add constraint asistente_espacios_pago_proveedor_check check (pago_proveedor in ('mercadopago','paypal','stripe'));
alter table public.asistente_altas drop constraint if exists asistente_altas_pago_proveedor_check;
alter table public.asistente_altas add constraint asistente_altas_pago_proveedor_check check (pago_proveedor in ('mercadopago','paypal','stripe'));
