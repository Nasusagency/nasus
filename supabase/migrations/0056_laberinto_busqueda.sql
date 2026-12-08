-- Laberinto de Agentes, fase 2: búsqueda libre en /buscar?q=.
-- La consulta llega ya limpia (lib/guia/busqueda.ts: sin correos, teléfonos, números largos ni enlaces)
-- y con máximo 200 caracteres. Dato no confiable: solo se muestra como texto plano. RLS sigue sin políticas.
alter table public.laberinto_visitas add column if not exists consulta text;
alter table public.laberinto_visitas drop constraint if exists laberinto_visitas_consulta_check;
alter table public.laberinto_visitas add constraint laberinto_visitas_consulta_check
  check (consulta is null or char_length(consulta) <= 200);

alter table public.laberinto_visitas drop constraint if exists guia_visitas_origen_check;
alter table public.laberinto_visitas drop constraint if exists laberinto_visitas_origen_check;
alter table public.laberinto_visitas add constraint laberinto_visitas_origen_check
  check (origen in ('guia', 'archivo', '404', 'busqueda'));
