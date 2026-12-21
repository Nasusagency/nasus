-- El catálogo de CEEMI (categorias, servicios, imagenes y el bucket ceemi-images) vive en esta misma base y
-- lo podía editar CUALQUIER usuario con sesión; el registro del validador es abierto. Desde aquí solo editan
-- las cuentas que ya existían al aplicar esta migración. La lectura pública del sitio no cambia.
do $$
declare
  ids text;
  cond text;
  t text;
begin
  select coalesce(string_agg(quote_literal(id::text) || '::uuid', ','), 'null::uuid') into ids from auth.users;
  cond := format('(select auth.uid()) in (%s)', ids);
  foreach t in array array['categorias', 'servicios', 'imagenes'] loop
    execute format('alter policy %I on public.%I with check (%s)', t || '_auth_insert', t, cond);
    execute format('alter policy %I on public.%I using (%s) with check (%s)', t || '_auth_update', t, cond, cond);
  end loop;
  execute format('alter policy ceemi_images_auth_insert on storage.objects with check (bucket_id = ''ceemi-images'' and %s)', cond);
  execute format('alter policy ceemi_images_auth_update on storage.objects using (bucket_id = ''ceemi-images'' and %s) with check (bucket_id = ''ceemi-images'' and %s)', cond, cond);
end $$;
