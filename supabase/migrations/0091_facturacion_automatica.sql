-- Facturación automática de Nasus: libro de cobros (membresías, pagos del CRM y pagos registrados a mano), factura
-- individual, factura global del mes, notas de crédito, complementos de pago y cancelaciones «en proceso».
-- Mismas reglas que la 0076: RLS sin políticas, solo service role, nada de esto en consola. Idempotente.

-- 1. Ajustes de la cuenta. `auto` nace apagado: lo enciende una persona cuando Facturama y las claves ya están revisados.
alter table public.fact_cuentas
  add column if not exists auto boolean not null default false,
  add column if not exists auto_desde text check (auto_desde ~ '^[0-9]{4}-[0-9]{2}$'), -- la global automática nunca toca meses anteriores a encenderla
  add column if not exists clave_membresia text,
  add column if not exists clave_servicios text,
  add column if not exists clave_unidad text not null default 'E48',
  add column if not exists iva_tasa numeric(5, 4) not null default 0.16,
  add column if not exists retencion text not null default 'revisar',
  add column if not exists aviso_huella text,
  add column if not exists corrida_at timestamptz;
do $$ begin
  alter table public.fact_cuentas add constraint fact_cuentas_ajustes_ck check (
    (clave_membresia is null or clave_membresia ~ '^[0-9]{8}$') and (clave_servicios is null or clave_servicios ~ '^[0-9]{8}$')
    and clave_unidad ~ '^[A-Z0-9]{2,3}$' and iva_tasa in (0, 0.08, 0.16) and retencion in ('revisar', 'sin')
    and (aviso_huella is null or char_length(aviso_huella) <= 80));
exception when duplicate_object then null; end $$;
-- Una sola cuenta de Nasus (espacio_id nulo).
create unique index if not exists fact_cuentas_nasus_uq on public.fact_cuentas ((espacio_id is null)) where espacio_id is null;

-- 2. Clientes: los que llenan sus datos ellos mismos tienen SU fila (por espacio o contacto). Así nadie puede cambiar
--    el correo o la razón social de otro escribiendo su RFC. Sin FK: el historial fiscal no se borra con el espacio.
alter table public.fact_clientes
  add column if not exists espacio_id uuid,
  add column if not exists contact_id uuid,
  add column if not exists archivado_de uuid, -- el cliente quitó sus datos; la fila queda solo por sus facturas ya emitidas
  add column if not exists residencia_fiscal text check (residencia_fiscal ~ '^[A-Z]{3}$'),
  add column if not exists updated_at timestamptz not null default now();
alter table public.fact_clientes drop constraint if exists fact_clientes_cuenta_id_rfc_key;
create unique index if not exists fact_clientes_manual_uq on public.fact_clientes (cuenta_id, rfc) where espacio_id is null and contact_id is null and archivado_de is null and rfc <> 'XEXX010101000';
create unique index if not exists fact_clientes_espacio_uq on public.fact_clientes (cuenta_id, espacio_id) where espacio_id is not null;
create unique index if not exists fact_clientes_contacto_uq on public.fact_clientes (cuenta_id, contact_id) where contact_id is not null;

-- 3. Comprobantes: ambiente, receptor tal como se timbró, relación (nota de crédito / complemento), cancelación en proceso.
alter table public.fact_comprobantes alter column cliente_id drop not null; -- la global no tiene cliente
alter table public.fact_comprobantes
  add column if not exists produccion boolean not null default false,
  add column if not exists receptor jsonb,
  add column if not exists relacionado_id uuid references public.fact_comprobantes(id),
  add column if not exists periodo text check (periodo ~ '^[0-9]{4}-[0-9]{2}$'),
  add column if not exists parcialidad integer check (parcialidad between 1 and 999),
  add column if not exists cancelacion_pedida_at timestamptz,
  add column if not exists enviada_at timestamptz,
  add column if not exists envio_intentos integer not null default 0;
alter table public.fact_comprobantes drop constraint if exists fact_comprobantes_estado_check;
alter table public.fact_comprobantes add constraint fact_comprobantes_estado_check check (estado in ('borrador', 'timbrando', 'timbrada', 'cancelando', 'cancelada', 'error'));
alter table public.fact_comprobantes drop constraint if exists fact_comprobantes_origen_check;
alter table public.fact_comprobantes add constraint fact_comprobantes_origen_check check (origen in ('manual', 'pago_asistente', 'cotizacion', 'recurrente', 'cobro', 'global', 'nota_credito', 'complemento'));
-- Un mismo origen nunca tiene dos comprobantes VIVOS en el mismo ambiente; tras un error o una cancelación sí se puede repetir.
drop index if exists public.fact_comprobantes_origen_uq;
create unique index if not exists fact_comprobantes_origen_vivo_uq on public.fact_comprobantes (cuenta_id, produccion, origen, origen_ref)
  where origen_ref is not null and estado in ('timbrando', 'timbrada', 'cancelando');
create index if not exists fact_comprobantes_relacion_idx on public.fact_comprobantes (relacionado_id) where relacionado_id is not null;

-- 4. Libro de cobros: una fila por dinero recibido. Es lo que se factura (o entra a la global del mes).
create table if not exists public.fact_cobros (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid not null references public.fact_cuentas(id) on delete cascade,
  origen text not null check (origen in ('membresia', 'pago', 'manual')),
  proveedor text not null check (proveedor in ('mercadopago', 'paypal', 'stripe', 'manual')),
  proveedor_id text not null check (char_length(proveedor_id) between 1 and 120),
  suscripcion_id text check (char_length(suscripcion_id) <= 120),
  espacio_id uuid,
  contact_id uuid,
  cliente_id uuid references public.fact_clientes(id) on delete set null,
  concepto text not null check (char_length(concepto) between 1 and 500),
  monto numeric(14, 2) not null check (monto > 0),
  moneda text not null default 'MXN' check (moneda ~ '^[A-Z]{3}$'),
  forma_pago text not null check (forma_pago ~ '^[0-9]{2}$'),
  pagado_at timestamptz not null,
  devuelto numeric(14, 2) not null default 0 check (devuelto >= 0),
  acreditado numeric(14, 2) not null default 0 check (acreditado >= 0), -- ya cubierto con notas de crédito
  devuelto_previo numeric(14, 2) not null default 0, -- lo devuelto antes de facturar (la factura ya salió por el neto)
  estado text not null default 'pendiente' check (estado in ('pendiente', 'procesando', 'facturado', 'en_global', 'revisar', 'excluido')),
  motivo text check (char_length(motivo) <= 80),
  comprobante_id uuid references public.fact_comprobantes(id),
  aviso_datos_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cuenta_id, proveedor, proveedor_id)
);
create index if not exists fact_cobros_estado_idx on public.fact_cobros (cuenta_id, estado, pagado_at);
create index if not exists fact_cobros_fecha_idx on public.fact_cobros (cuenta_id, pagado_at desc);
create index if not exists fact_cobros_espacio_idx on public.fact_cobros (espacio_id) where espacio_id is not null;
create index if not exists fact_cobros_comprobante_idx on public.fact_cobros (comprobante_id) where comprobante_id is not null;
alter table public.fact_cobros enable row level security;
revoke all on public.fact_cobros from anon, authenticated;

-- 5. Caja del Assistant: una cancelación que el cliente aún no acepta NO está cancelada (la venta sigue facturada).
alter table public.asistente_facturas drop constraint if exists asistente_facturas_estado_check;
alter table public.asistente_facturas add constraint asistente_facturas_estado_check check (estado in ('timbrando', 'timbrada', 'cancelando', 'error', 'cancelada'));
drop index if exists public.asistente_facturas_venta_viva;
create unique index if not exists asistente_facturas_venta_viva on public.asistente_facturas (espacio_id, venta_id) where estado in ('timbrando', 'timbrada', 'cancelando');
