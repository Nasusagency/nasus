-- Estado de resultados de Nasus (/admin/resultados): gastos e ingresos que no nacen en el sistema, gastos fijos y ajustes.
-- Mismas reglas que la 0076 y la 0091: RLS sin políticas, solo service role, nada de esto en consola. Idempotente.

-- 1. Comisión que se queda el proveedor de pagos en cada cobro (con su IVA). Nulo = el proveedor no la dice.
alter table public.fact_cobros add column if not exists comision numeric(14, 2) check (comision >= 0);

-- 2. Ajustes: tipo de cambio para estimar lo que se consume en dólares y último mes avisado.
create table if not exists public.fin_ajustes (
  cuenta_id uuid primary key references public.fact_cuentas(id) on delete cascade,
  tc_usd numeric(8, 4) check (tc_usd between 5 and 60),
  aviso_mes text check (aviso_mes ~ '^[0-9]{4}-[0-9]{2}$'),
  updated_at timestamptz not null default now()
);

-- 3. Gastos fijos: se anotan solos cada mes en su día.
create table if not exists public.fin_recurrentes (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid not null references public.fact_cuentas(id) on delete cascade,
  proveedor text not null check (char_length(proveedor) between 1 and 160),
  categoria text not null check (char_length(categoria) between 1 and 30),
  total numeric(14, 2) not null check (total > 0),
  dia smallint not null check (dia between 1 and 31),
  desde text not null check (desde ~ '^[0-9]{4}-[0-9]{2}$'),
  hasta text check (hasta ~ '^[0-9]{4}-[0-9]{2}$'),
  intento uuid not null,
  created_at timestamptz not null default now(),
  unique (cuenta_id, intento)
);

-- 4. Movimientos: gastos, y los ingresos que se facturaron o cobraron por fuera del sistema.
create table if not exists public.fin_movimientos (
  id uuid primary key default gen_random_uuid(),
  cuenta_id uuid not null references public.fact_cuentas(id) on delete cascade,
  tipo text not null check (tipo in ('gasto', 'ingreso')),
  estado text not null default 'por_confirmar' check (estado in ('por_confirmar', 'confirmado', 'descartado')),
  origen text not null check (origen in ('xml', 'lectura', 'manual', 'fijo')),
  fecha date not null, -- cuándo se pagó o se cobró
  tercero text not null check (char_length(tercero) between 1 and 160), -- proveedor (gasto) o cliente (ingreso)
  rfc text check (char_length(rfc) between 12 and 13),
  concepto text check (char_length(concepto) <= 300),
  categoria text not null check (char_length(categoria) between 1 and 30),
  total numeric(14, 2), -- pesos que salieron o entraron; nulo = falta el tipo de cambio. Negativo = nota de crédito
  iva numeric(14, 2) not null default 0, -- solo con factura: sin ella el IVA es costo
  retenido numeric(14, 2) not null default 0,
  moneda text not null default 'MXN' check (moneda ~ '^[A-Z]{3}$'),
  total_original numeric(14, 2), -- en `moneda`, si no son pesos
  a_credito boolean not null default false, -- factura PPD: la fecha es la de la factura hasta que se confirme la del pago
  uuid_sat uuid,
  recurrente_id uuid references public.fin_recurrentes(id) on delete set null,
  periodo text check (periodo ~ '^[0-9]{4}-[0-9]{2}$'),
  intento uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fin_movimientos_total_ck check (estado <> 'confirmado' or (total is not null and total <> 0))
);
create unique index if not exists fin_movimientos_uuid_uq on public.fin_movimientos (cuenta_id, uuid_sat) where uuid_sat is not null;
create unique index if not exists fin_movimientos_fijo_uq on public.fin_movimientos (recurrente_id, periodo) where recurrente_id is not null;
create unique index if not exists fin_movimientos_intento_uq on public.fin_movimientos (cuenta_id, intento) where intento is not null;
create index if not exists fin_movimientos_fecha_idx on public.fin_movimientos (cuenta_id, fecha desc);

alter table public.fin_ajustes enable row level security;
alter table public.fin_recurrentes enable row level security;
alter table public.fin_movimientos enable row level security;
revoke all on public.fin_ajustes, public.fin_recurrentes, public.fin_movimientos from anon, authenticated;

-- 5. Tokens por mes y modelo (hora de México), para estimar el gasto en IA sin traer cada llamada. Solo conteos.
create or replace function public.fin_consumo_ia(p_desde timestamptz, p_hasta timestamptz)
returns table (mes text, provider text, model text, input bigint, output bigint, cache_read bigint, cache_write bigint)
language sql stable security invoker set search_path = ''
as $$
  select to_char(l.ts at time zone 'America/Mexico_City', 'YYYY-MM'), l.provider, l.model,
         sum(l.input_tokens)::bigint, sum(l.output_tokens)::bigint, sum(l.cache_read_tokens)::bigint, sum(l.cache_write_tokens)::bigint
  from public.ai_usage_log l
  where l.ts >= p_desde and l.ts < p_hasta and l.seconds is null
  group by 1, 2, 3
$$;
revoke all on function public.fin_consumo_ia(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.fin_consumo_ia(timestamptz, timestamptz) to service_role;
