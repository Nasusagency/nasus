-- Nasus Assistant · el reloj de publicaciones también renueva Pinterest (60 días) y avisa cuando vence LinkedIn.
-- Solo cambia la última condición del pg_cron de 0067.
select cron.unschedule('asistente-redes-publicar')
where exists (select 1 from cron.job where jobname = 'asistente-redes-publicar');

select cron.schedule(
  'asistente-redes-publicar',
  '*/5 * * * *',
  $job$
  select net.http_post(
    url := 'https://nasus.mx/api/internal/asistente/redes/publicar',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-avisos-token', (select decrypted_secret from vault.decrypted_secrets where name = 'whatsapp_avisos_cron')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 25000
  )
  where exists (
    select 1 from public.asistente_publicaciones
    where (estado = 'programada' and programada_at <= now())
       or estado = 'publicando'
       or (estado = 'borrador' and created_at < now() - interval '3 days')
  ) or exists (
    -- Archivos huérfanos (> 3 h) que ninguna publicación viva usa: el endpoint los barre.
    select 1 from storage.objects o
    where o.bucket_id = 'asistente-redes' and o.created_at < now() - interval '3 hours'
      and not exists (select 1 from public.asistente_publicaciones p
                      where p.archivo = o.name and p.estado in ('borrador', 'programada', 'publicando'))
  ) or exists (
    -- Permisos de Threads, Pinterest y LinkedIn que vencen en ≤ 7 días (un intento de renovación cada 6 h por cuenta).
    select 1 from public.asistente_redes_cuentas c
    where c.red in ('threads', 'pinterest', 'linkedin') and c.estado = 'conectada'
      and c.token_expira_at < now() + interval '7 days' and c.updated_at < now() - interval '6 hours'
  );
  $job$
);
