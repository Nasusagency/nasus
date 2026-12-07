-- Nasus Assistant: giro elegido en la web, correo de «falta un paso» y resumen diario de las 8 p.m.
--
-- 1. Giro (inventario | pedidos | citas): viaja de la web al alta y al espacio, para que el bot salude según
--    lo que eligió y no vuelva a preguntar qué quiere registrar.
-- 2. Correo del registro web: se guarda en el alta SOLO hasta que la persona escribe por WhatsApp o hasta que
--    se le manda un correo (una vez, a la hora) con el botón para abrir WhatsApp; después se borra.
-- 3. Resumen diario: a partir de las 20:00 (hora de México) el dueño recibe el resumen del día si hubo
--    movimientos y habló en las últimas 23 h (texto, sin plantilla). «SIN RESUMEN» lo apaga.
-- 4. Corrige la condición del seguimiento posventa en el cron: el código cuenta desde lo último entre
--    cancelado_at y prueba_vence_at; el cron solo miraba cancelado_at y despertaba cada minuto sin trabajo.

alter table public.asistente_altas
  add column if not exists giro text check (giro in ('inventario', 'pedidos', 'citas')),
  add column if not exists correo text check (char_length(correo) <= 120),
  add column if not exists correo_recordatorio_at timestamptz;

alter table public.asistente_espacios
  add column if not exists giro text check (giro in ('inventario', 'pedidos', 'citas')),
  add column if not exists resumen_diario boolean not null default true,
  add column if not exists resumen_dia date;

insert into public.email_plantillas (slug, nombre, categoria, asunto, cuerpo, activa) values (
  'asistente_activa_prueba',
  'Nasus Assistant · falta un paso (registro web sin WhatsApp)',
  'transaccional',
  'Tu prueba de Nasus Assistant está lista: falta un paso',
  E'Hola:\n\nTu prueba gratis de 5 días ya está apartada. Solo falta un paso: mándale un WhatsApp al asistente y en un minuto empiezas a registrar.\n\nToca el botón: se abre WhatsApp con el mensaje listo, solo dale enviar.\n\nAhí le dices lo que entra, lo que sale y quién te debe, por texto, audio o foto de tu nota. Tu tablero y tu Excel se arman solos.',
  false
) on conflict (slug) do nothing;

select cron.unschedule('whatsapp-avisos-admin') where exists (select 1 from cron.job where jobname = 'whatsapp-avisos-admin');

select cron.schedule(
  'whatsapp-avisos-admin',
  '* * * * *',
  $job$
  select net.http_post(
    url := 'https://nasus.mx/api/internal/whatsapp/avisos',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-avisos-token', (select decrypted_secret from vault.decrypted_secrets where name = 'whatsapp_avisos_cron')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 25000
  )
  where exists (
    select 1 from public.whatsapp_avisos_admin
    where cerrado_en is null and siguiente_aviso_en <= now()
  ) or exists (
    select 1 from public.crm_interacciones
    where siguiente_at <= now() and siguiente_at > now() - interval '1 day' and recordatorio_enviado_at is null
  ) or exists (
    select 1 from public.asistente_espacios
    where estado = 'prueba'
      and ((aviso_dia4_at is null and prueba_vence_at <= now() + interval '24 hours')
        or (mp_estado = 'authorized' and prueba_vence_at <= now())
        or (prueba_vence_at <= now() and coalesce(mp_estado, '') <> 'authorized'))
  ) or exists (
    select 1 from public.asistente_espacios
    where cancelado_at is not null and estado <> 'activo'
      and ((seguimiento_2d_at is null and greatest(cancelado_at, prueba_vence_at) <= now() - interval '2 days')
        or (seguimiento_15d_at is null and reactivado_at is null and greatest(cancelado_at, prueba_vence_at) <= now() - interval '15 days'))
  ) or exists (
    select 1 from public.asistente_altas
    where mp_preapproval_id is not null and updated_at < now() - interval '72 hours'
  ) or exists (
    select 1 from public.asistente_altas
    where correo is not null and updated_at <= now() - interval '1 hour'
  ) or exists (
    select 1 from public.asistente_recordatorios
    where enviado_at is null and cancelado_at is null and vence_at <= now()
  ) or (
    extract(hour from now() at time zone 'America/Mexico_City') between 20 and 22
    and exists (
      select 1 from public.asistente_espacios e
      where e.resumen_diario and e.estado in ('prueba', 'activo')
        and coalesce(e.resumen_dia, date '2000-01-01') < (now() at time zone 'America/Mexico_City')::date
        and exists (
          select 1 from public.asistente_movimientos m
          where m.espacio_id = e.id
            and m.created_at >= (date_trunc('day', now() at time zone 'America/Mexico_City') at time zone 'America/Mexico_City')
        )
    )
  );
  $job$
);
