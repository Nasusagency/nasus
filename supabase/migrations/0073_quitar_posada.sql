-- Se elimina lo de la posada (funciones RPC abiertas a anon y su tabla): ya no se usa.
drop function if exists public.posada_confirmar(text, text, text);
drop function if exists public.posada_lista();
drop table if exists public.posada_confirmaciones;
