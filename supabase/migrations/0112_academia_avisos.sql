-- Academia · el trabajo te busca (lib/academia/insistir.ts) y el mismo puesto en varios aparatos.
-- `academia_aparatos`: a dónde se le manda un aviso a cada celular o computadora que lo pidió. Es una dirección que da el
-- navegador: no dice quién es ni trae correo o teléfono. Se quita al apagar los avisos y se borra junto con la partida.
-- `academia_avisos`: qué se avisó y cuándo volvió la persona, sin el texto. Su clave evita mandarlo dos veces y sirve para medir.
-- RLS sin políticas: solo service role.
create table if not exists public.academia_aparatos (
  id bigint generated always as identity primary key,
  codigo text not null references public.academia_semanas (codigo) on delete cascade,
  puesto text not null check (puesto in ('deportiva', 'finanzas', 'patrocinios', 'prensa', 'operaciones')),
  endpoint text not null check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  creado_at timestamptz not null default now(),
  unique (codigo, endpoint)
);
create table if not exists public.academia_avisos (
  codigo text not null references public.academia_semanas (codigo) on delete cascade,
  puesto text not null check (puesto in ('deportiva', 'finanzas', 'patrocinios', 'prensa', 'operaciones')),
  clave text not null check (clave ~ '^[a-z0-9:-]{3,80}$'),
  clase text not null check (clase in ('llamada', 'fuera', 'sala', 'permiso', 'cita', 'recado', 'dia', 'jefe')),
  dia smallint not null,
  -- A cuántos aparatos salió. Cero = tenía la página enfrente y ya lo estaba viendo.
  aparatos smallint not null default 0,
  creado_at timestamptz not null default now(),
  volvio_at timestamptz,
  primary key (codigo, puesto, clave)
);
alter table public.academia_aparatos enable row level security;
alter table public.academia_avisos enable row level security;
revoke all on public.academia_aparatos, public.academia_avisos from anon, authenticated;

-- Igual que en 0110, pero con las huellas de todos los aparatos de cada persona.
create or replace function public.academia_sala(p_codigo text, p_junta text)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'dia', s.estado -> 'dia', 'fase', s.estado -> 'fase',
    'llaves', coalesce((select jsonb_object_agg(t.k, jsonb_build_array(t.v -> 'llave') || coalesce(t.v -> 'otras', '[]'::jsonb)) from jsonb_each(s.estado -> 'jugadores') as t (k, v)), '{}'::jsonb),
    'estado', j.estado, 'version', coalesce(j.version, 0))
  from public.academia_semanas s left join public.academia_juntas j on j.codigo = s.codigo and j.id = p_junta
  where s.codigo = p_codigo
$$;

-- Las partidas que hay que revisar: alguien pidió avisos y el día está abierto, abre en un cuarto de hora (ANTES en insistir.ts), le movieron
-- la fecha hace poco o acaba de terminar.
create or replace function public.academia_por_avisar()
returns setof text language sql stable set search_path = '' as $$
  select s.codigo from public.academia_semanas s
  where exists (select 1 from public.academia_aparatos a where a.codigo = s.codigo)
    and (s.estado ->> 'fase' = 'abierto' or (s.estado ->> 'abreEn')::numeric <= extract(epoch from now() + interval '16 minutes') * 1000
      or (s.estado ->> 'cambio')::numeric > extract(epoch from now() - interval '12 hours') * 1000
      or (s.estado ->> 'fase' = 'final' and s.actualizada_at > now() - interval '30 minutes'))
  order by s.actualizada_at limit 300
$$;
revoke all on function public.academia_sala(text, text) from public, anon, authenticated;
revoke all on function public.academia_por_avisar() from public, anon, authenticated;
grant execute on function public.academia_sala(text, text) to service_role;
grant execute on function public.academia_por_avisar() to service_role;

-- El reloj: Vercel Hobby solo permite crons diarios. Cada cinco minutos, de 7 de la mañana a 11 de la noche en México y solo si
-- hay a quién avisarle. Usa el mismo secreto de Vault que los avisos de WhatsApp (0029).
select cron.unschedule('academia-avisos')
where exists (select 1 from cron.job where jobname = 'academia-avisos');
select cron.schedule('academia-avisos', '*/5 * * * *', $job$
  select net.http_post(
    url := 'https://nasus.mx/api/internal/academia/avisos',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-avisos-token', (select decrypted_secret from vault.decrypted_secrets where name = 'whatsapp_avisos_cron')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  )
  where extract(hour from now() at time zone 'America/Mexico_City') between 7 and 22
    and exists (select 1 from public.academia_por_avisar())
$job$);
