-- Inventario avanzado (módulo «inventario_avanzado», planes Pro y Pro Max).
--
-- Costo, precio de venta y SKU por producto. El punto de reorden, lo que hay que pedir y el margen se
-- calculan de los movimientos: no se guardan. stock_minimo (0039) sigue siendo el mínimo que fija el
-- dueño; si no lo fija, el código sugiere uno con lo que se vende al día.
--
-- Sin datos de personas. Mismas reglas que asistente_*: RLS activo y sin políticas (solo service role).

alter table public.asistente_productos
  add column if not exists costo numeric(14, 2) check (costo >= 0),
  add column if not exists precio numeric(14, 2) check (precio >= 0),
  add column if not exists sku text check (char_length(sku) between 1 and 40);
