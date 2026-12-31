-- 0113 · Nix Academy: los 45 días cuentan desde la última vez que se jugó.
--
-- Antes contaban desde que se creó la partida: un curso de un día por semana se borraba a la mitad. Ahora una partida se borra 45 días
-- después de lo último que pasó en ella y nunca antes de una sesión que ya tiene fecha. Al borrarse se van sus juntas, sus decisiones
-- y sus avisos (0110–0112). Es el mismo plazo que promete la entrada del juego (`GUARDA_DIAS` en lib/academia/niveles.ts).

select cron.unschedule('academia-semanas-borrar')
where exists (select 1 from cron.job where jobname = 'academia-semanas-borrar');

select cron.schedule('academia-semanas-borrar', '23 9 * * *', $job$
  delete from public.academia_semanas
  where greatest(actualizada_at, to_timestamp(coalesce((estado ->> 'abreEn')::double precision, 0) / 1000)) < now() - interval '45 days'
$job$);
