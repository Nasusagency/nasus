-- Caja, fase 2b: pedidos (apartado → listo → entregado | cancelado). El inventario se mueve al entregar, cuando
-- el pedido se registra como venta de caja con el mismo venta_id; el anticipo es un pago con ese venta_id.
-- Guarda el nombre del cliente del negocio (como los movimientos) y una nota corta. RLS sin políticas.
create table if not exists public.asistente_pedidos (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  cliente text not null check (char_length(cliente) between 1 and 80),
  lineas jsonb not null check (jsonb_typeof(lineas) = 'array' and jsonb_array_length(lineas) between 1 and 30),
  total numeric(12,2) not null default 0 check (total >= 0),
  anticipo numeric(12,2) not null default 0 check (anticipo >= 0),
  estado text not null default 'apartado' check (estado in ('apartado', 'listo', 'entregado', 'cancelado')),
  entrega_para date,
  nota text check (char_length(nota) <= 300),
  venta_id uuid not null unique default gen_random_uuid(),
  origen text not null default 'caja' check (origen in ('caja', 'whatsapp')),
  registrado_por text check (registrado_por ~ '^\d{10,15}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  listo_at timestamptz,
  entregado_at timestamptz,
  cancelado_at timestamptz
);
create index if not exists asistente_pedidos_abiertos_idx on public.asistente_pedidos (espacio_id, estado, entrega_para);
alter table public.asistente_pedidos enable row level security;
revoke all on public.asistente_pedidos from anon, authenticated;
