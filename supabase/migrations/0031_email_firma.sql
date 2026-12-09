-- Firma de los correos del CRM (editable desde /admin/correos). Una fila por ajuste.
-- RLS activo sin políticas: solo service role.

create table if not exists public.email_ajustes (
  clave text primary key check (clave ~ '^[a-z_]{2,40}$'),
  valor text not null check (char_length(valor) <= 500),
  updated_at timestamptz not null default now()
);

alter table public.email_ajustes enable row level security;
revoke all on public.email_ajustes from anon, authenticated;

insert into public.email_ajustes (clave, valor) values (
  'firma', E'Equipo Nasus\nSoluciones tecnológicas artesanales\nnasus.mx'
) on conflict (clave) do nothing;

-- La bienvenida traía su propia firma al final: ahora la pone el sistema (solo si no se editó).
update public.email_plantillas
set cuerpo = regexp_replace(cuerpo, E'\n\nEquipo Nasus\nnasus\\.mx\\s*$', '')
where slug = 'bienvenida' and cuerpo ~ E'\n\nEquipo Nasus\nnasus\\.mx\\s*$';
