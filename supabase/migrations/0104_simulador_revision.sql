-- Simulador · revisión rápida del motor (/admin/simulador): se guardan sus corridas en `simulaciones` con origen «revision»,
-- sin espacio (se borran a los 30 días como las sueltas). Ofertas inventadas por nosotros: sin PII.
alter table public.simulaciones drop constraint if exists simulaciones_origen_check;
alter table public.simulaciones add constraint simulaciones_origen_check check (origen in ('publico', 'tablero', 'clientes', 'lanzamiento', 'revision'));
