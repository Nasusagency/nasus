-- Llamadas con IA a prospectos, una por una y siempre porque una persona tocó el botón.
-- Se guarda el resultado, nunca el audio ni la transcripción. RLS sin políticas: solo service role.
create table if not exists public.crm_prospecto_llamadas (
  id uuid primary key default gen_random_uuid(),
  prospecto_id uuid references public.crm_prospectos(id) on delete set null,
  telefono text not null check (telefono ~ '^\+52\d{10}$'),
  fin text check (fin in ('buzon', 'conmutador', 'colgo', 'termino', 'tiempo', 'no_contesto', 'cancelada', 'falla')),
  segundos integer not null default 0 check (segundos >= 0),
  interes text check (interes in ('si', 'no', 'dudas', 'sin_respuesta')),
  contacto text check (char_length(contacto) <= 120),
  resumen text check (char_length(resumen) <= 400),
  created_at timestamptz not null default now(),
  cerrada_at timestamptz
);
create index if not exists crm_prospecto_llamadas_tel_idx on public.crm_prospecto_llamadas (telefono);
create index if not exists crm_prospecto_llamadas_prospecto_idx on public.crm_prospecto_llamadas (prospecto_id, created_at desc);
create index if not exists crm_prospecto_llamadas_dia_idx on public.crm_prospecto_llamadas (created_at desc);
alter table public.crm_prospecto_llamadas enable row level security;
revoke all on public.crm_prospecto_llamadas from public, anon, authenticated;

-- Quien pidió que no le llamen. Va por número y no se borra aunque se borre la empresa.
create table if not exists public.crm_no_llamar (
  telefono text primary key check (telefono ~ '^\+52\d{10}$'),
  created_at timestamptz not null default now()
);
alter table public.crm_no_llamar enable row level security;
revoke all on public.crm_no_llamar from public, anon, authenticated;

-- Aparta la llamada o dice por qué no se puede. De una en una: dos clics a la vez no marcan dos veces ni pasan el tope.
create or replace function public.crm_llamada_tomar(p_prospecto uuid, p_telefono text, p_max_dia integer)
returns table (id uuid, motivo text)
language plpgsql security invoker set search_path = '' as $$
declare
  v_hoy timestamptz := date_trunc('day', now() at time zone 'America/Mexico_City') at time zone 'America/Mexico_City';
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('crm_llamada_tomar'));
  if exists (select 1 from public.crm_no_llamar n where n.telefono = p_telefono) then return query select null::uuid, 'no_llamar'; return; end if;
  if exists (select 1 from public.crm_prospecto_llamadas l where l.cerrada_at is null and l.created_at > now() - interval '6 minutes') then return query select null::uuid, 'ocupada'; return; end if;
  if (select count(*) from public.crm_prospecto_llamadas l where l.created_at >= v_hoy) >= p_max_dia then return query select null::uuid, 'tope'; return; end if;
  if exists (select 1 from public.crm_prospecto_llamadas l where l.telefono = p_telefono and l.segundos > 0 and coalesce(l.fin, '') not in ('buzon', 'conmutador', 'falla')) then return query select null::uuid, 'ya_hablaron'; return; end if;
  -- Una que quedó sin cerrar cuenta como intento: pudo haber sonado.
  if exists (select 1 from public.crm_prospecto_llamadas l where l.telefono = p_telefono and l.fin is distinct from 'falla' and l.created_at >= v_hoy) then return query select null::uuid, 'hoy'; return; end if;
  if (select count(*) from public.crm_prospecto_llamadas l where l.telefono = p_telefono and l.fin is distinct from 'falla') >= 2 then return query select null::uuid, 'intentos'; return; end if;
  insert into public.crm_prospecto_llamadas (prospecto_id, telefono) values (p_prospecto, p_telefono) returning crm_prospecto_llamadas.id into v_id;
  return query select v_id, null::text;
end;
$$;
revoke all on function public.crm_llamada_tomar(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.crm_llamada_tomar(uuid, text, integer) to service_role;
