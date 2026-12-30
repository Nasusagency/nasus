-- Academia · «La semana»: una fila por partida, con todo su estado en `estado` (lib/academia/semana.ts); una por junta
-- (lib/academia/junta.ts) y una por decisión, para poder medir. Se guardan apodos y decisiones de un juego: sin nombres
-- completos, correos, teléfonos ni lo que se escribe en los correos del juego. Se borra desde /academia/semana o sola a los
-- 45 días (abajo). RLS sin políticas: solo service role.
create table if not exists public.academia_semanas (
  codigo text primary key check (codigo ~ '^[a-z2-9]{7}$'),
  estado jsonb not null,
  -- Dos personas pueden decidir al mismo tiempo: solo entra quien traiga la versión vigente; la otra reintenta.
  version integer not null default 1,
  creada_at timestamptz not null default now(),
  actualizada_at timestamptz not null default now()
);
create index if not exists academia_semanas_creada_idx on public.academia_semanas (creada_at desc);

-- La junta cambia varias veces por minuto: aparte, para no estorbarle al resto de la partida.
create table if not exists public.academia_juntas (
  codigo text not null references public.academia_semanas (codigo) on delete cascade,
  id text not null check (id ~ '^[a-z-]{3,20}$'),
  estado jsonb not null,
  version integer not null default 1,
  creada_at timestamptz not null default now(),
  actualizada_at timestamptz not null default now(),
  primary key (codigo, id)
);

-- Una fila por decisión. `puesto` y no apodo; `dato` solo trae números y palabras de listas cerradas.
create table if not exists public.academia_eventos (
  id bigint generated always as identity primary key,
  codigo text not null references public.academia_semanas (codigo) on delete cascade,
  junta text,
  dia smallint not null,
  puesto text not null check (puesto in ('deportiva', 'finanzas', 'patrocinios', 'prensa', 'operaciones')),
  tipo text not null check (tipo ~ '^[a-z_]{2,24}$'),
  dato jsonb not null default '{}'::jsonb,
  creado_at timestamptz not null default now()
);
create index if not exists academia_eventos_codigo_idx on public.academia_eventos (codigo, id);

alter table public.academia_semanas enable row level security;
alter table public.academia_juntas enable row level security;
alter table public.academia_eventos enable row level security;
revoke all on public.academia_semanas, public.academia_juntas, public.academia_eventos from anon, authenticated;

-- Guarda la partida (sin `p_junta`) o una junta, junto con sus decisiones, solo si nadie escribió en medio. Falso = vuelve a
-- leer. Todo o nada: nunca queda una decisión contada dos veces ni una partida sin su dato. Versión 0 = la junta es nueva.
create or replace function public.academia_guardar(p_codigo text, p_version integer, p_estado jsonb, p_junta text default null, p_eventos jsonb default '[]'::jsonb)
returns boolean language plpgsql set search_path = '' as $$
declare v_filas integer;
begin
  if p_junta is null then
    update public.academia_semanas set estado = p_estado, version = version + 1, actualizada_at = now() where codigo = p_codigo and version = p_version;
  elsif p_version = 0 then
    insert into public.academia_juntas (codigo, id, estado) values (p_codigo, p_junta, p_estado) on conflict do nothing;
  else
    update public.academia_juntas set estado = p_estado, version = version + 1, actualizada_at = now() where codigo = p_codigo and id = p_junta and version = p_version;
  end if;
  get diagnostics v_filas = row_count;
  if v_filas = 0 then return false; end if;
  insert into public.academia_eventos (codigo, junta, dia, puesto, tipo, dato)
  select p_codigo, p_junta, (x ->> 'dia')::smallint, x ->> 'puesto', x ->> 'tipo', coalesce(x -> 'dato', '{}'::jsonb)
  from jsonb_array_elements(coalesce(p_eventos, '[]'::jsonb)) as x;
  return true;
end $$;

-- Una junta y lo mínimo de su partida (día, si sigue abierto y la huella de cada celular) en una sola consulta.
create or replace function public.academia_sala(p_codigo text, p_junta text)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'dia', s.estado -> 'dia', 'fase', s.estado -> 'fase',
    'llaves', coalesce((select jsonb_object_agg(t.k, t.v -> 'llave') from jsonb_each(s.estado -> 'jugadores') as t (k, v)), '{}'::jsonb),
    'estado', j.estado, 'version', coalesce(j.version, 0))
  from public.academia_semanas s left join public.academia_juntas j on j.codigo = s.codigo and j.id = p_junta
  where s.codigo = p_codigo
$$;

revoke all on function public.academia_guardar(text, integer, jsonb, text, jsonb) from public, anon, authenticated;
revoke all on function public.academia_sala(text, text) from public, anon, authenticated;
grant execute on function public.academia_guardar(text, integer, jsonb, text, jsonb) to service_role;
grant execute on function public.academia_sala(text, text) to service_role;

-- El borrado lo hace la base cada noche: no depende de que alguien abra el panel o cree otra partida. Lo demás se va con ella.
select cron.unschedule('academia-semanas-borrar')
where exists (select 1 from cron.job where jobname = 'academia-semanas-borrar');
select cron.schedule('academia-semanas-borrar', '23 9 * * *', $job$ delete from public.academia_semanas where creada_at < now() - interval '45 days' $job$);
