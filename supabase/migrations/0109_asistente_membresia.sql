-- Nasus Assistant: membresía sin ayuda de nadie. Pagar, cambiar de plan y cancelar desde WhatsApp o el tablero.
--  · cambio_*: suscripción nueva que la persona abrió y aún no paga. La que tiene sigue igual hasta que se confirme.
--  · pagado_hasta: fin del periodo según el proveedor. acceso_hasta: solo al cancelar o si falla un cobro; al llegar, vence.
--  · por_cancelar_*: suscripción anterior que hay que cancelar (se reintenta: nunca deben cobrar las dos).
--  · plan_siguiente: plan menor que entra cuando termina lo ya pagado.
-- Sin datos personales. RLS ya activo sin políticas (0039): solo service role.
alter table public.asistente_espacios
  add column if not exists cambio_ref text,
  add column if not exists cambio_id text,
  add column if not exists cambio_proveedor text check (cambio_proveedor in ('mercadopago', 'paypal', 'stripe')),
  add column if not exists cambio_plan text check (cambio_plan in ('basica', 'pro', 'promax')),
  add column if not exists pagado_hasta timestamptz,
  add column if not exists acceso_hasta timestamptz,
  add column if not exists por_cancelar_id text,
  add column if not exists por_cancelar_proveedor text check (por_cancelar_proveedor in ('mercadopago', 'paypal', 'stripe')),
  add column if not exists por_cancelar_at timestamptz,
  add column if not exists plan_siguiente text check (plan_siguiente in ('basica', 'pro', 'promax')),
  add column if not exists plan_siguiente_at timestamptz;

create unique index if not exists asistente_espacios_cambio_ref_idx on public.asistente_espacios (cambio_ref) where cambio_ref is not null;

-- El reloj de avisos (0047) despierta también para terminar accesos, reintentar cancelaciones y aplicar cambios de plan.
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
  ) or exists (
    select 1 from public.asistente_espacios
    where (estado = 'activo' and acceso_hasta <= now())
      or (por_cancelar_id is not null and por_cancelar_at <= now())
      or (plan_siguiente is not null and plan_siguiente_at <= now())
  );
  $job$
);
