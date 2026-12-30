-- Academia · «La semana»: una fila por partida, con todo su estado en `estado` (lib/academia/semana.ts).
-- Se guardan apodos y decisiones de un juego: sin nombres completos, correos, teléfonos ni lo que se escribe en los
-- correos del juego. Se borra desde /academia/semana o sola a los 45 días (abajo). RLS sin políticas: solo service role.
create table if not exists public.academia_semanas (
  codigo text primary key check (codigo ~ '^[a-z2-9]{7}$'),
  estado jsonb not null,
  -- Dos personas pueden decidir al mismo tiempo: solo entra quien traiga la versión vigente; la otra reintenta.
  version integer not null default 1,
  creada_at timestamptz not null default now(),
  actualizada_at timestamptz not null default now()
);
create index if not exists academia_semanas_creada_idx on public.academia_semanas (creada_at desc);
alter table public.academia_semanas enable row level security;
revoke all on public.academia_semanas from anon, authenticated;

-- El borrado lo hace la base cada noche: no depende de que alguien abra el panel o cree otra partida.
select cron.unschedule('academia-semanas-borrar')
where exists (select 1 from cron.job where jobname = 'academia-semanas-borrar');
select cron.schedule('academia-semanas-borrar', '23 9 * * *', $job$ delete from public.academia_semanas where creada_at < now() - interval '45 days' $job$);
