-- Laberinto: (1) lecturas de robots identificados (Googlebot, Bingbot, OAI-SearchBot…)
-- a las páginas públicas fuera de la guía (/asistente/planes, /articulos…), con
-- origen 'indice', para saber qué versión del sitio tiene el índice de cada
-- asistente. No se registran personas. (2) «Qué respondió» de una prueba admite
-- respuestas completas (hasta 8,000 caracteres).
alter table public.laberinto_visitas drop constraint if exists laberinto_visitas_origen_check;
alter table public.laberinto_visitas add constraint laberinto_visitas_origen_check
  check (origen in ('guia', 'archivo', '404', 'busqueda', 'indice'));

alter table public.laberinto_pruebas drop constraint if exists laberinto_pruebas_notas_check;
alter table public.laberinto_pruebas add constraint laberinto_pruebas_notas_check
  check (notas is null or char_length(notas) <= 8000);
