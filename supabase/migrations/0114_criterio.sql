-- 0114 · Nasus Criterio (nivel 3): una fila por sesión, con todo su estado en `estado` (lib/criterio/sesion.ts).
--
-- Guarda el nombre o apodo que escribió cada quien, lo que decidió y escribió sobre un caso, lo que anotó quien modera y la evaluación.
-- De cada aparato, solo la huella de su llave. Sin correo, teléfono ni IP. Se borra desde /academia/criterio o sola, 45 días después de
-- lo último que pasó en ella (`GUARDA_DIAS` en lib/academia/niveles.ts). RLS sin políticas: solo service role.
create table if not exists public.criterio_sesiones (
  codigo text primary key check (codigo ~ '^[a-z2-9]{7}$'),
  estado jsonb not null,
  -- Dos personas pueden contestar al mismo tiempo: solo entra quien traiga la versión vigente; la otra vuelve a leer.
  version integer not null default 1,
  creada_at timestamptz not null default now(),
  actualizada_at timestamptz not null default now()
);
create index if not exists criterio_sesiones_creada_idx on public.criterio_sesiones (creada_at desc);

alter table public.criterio_sesiones enable row level security;
revoke all on public.criterio_sesiones from anon, authenticated;

select cron.unschedule('criterio-sesiones-borrar')
where exists (select 1 from cron.job where jobname = 'criterio-sesiones-borrar');

select cron.schedule('criterio-sesiones-borrar', '41 9 * * *', $job$
  delete from public.criterio_sesiones where actualizada_at < now() - interval '45 days'
$job$);
