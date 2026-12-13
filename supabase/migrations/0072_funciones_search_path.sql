-- Aviso del linter de Supabase (function_search_path_mutable): fijar search_path en funciones de trigger.
-- set_updated_at se creó desde el panel (no hay migración que la cree): solo si existe, para que
-- reproducir las migraciones en una base nueva no falle.
do $$
begin
  if to_regprocedure('public.set_updated_at()') is not null then
    alter function public.set_updated_at() set search_path = public, pg_temp;
  end if;
end $$;
alter function public.crm_guard_approved_quote() set search_path = public, pg_temp;
alter function public.crm_guard_approved_quote_item() set search_path = public, pg_temp;
