-- Nasus Assistant · acceso por persona (fase 1 del tablero).
-- Cada miembro entra con un enlace de un solo uso que le manda su asistente por WhatsApp (TABLERO / ENTRAR).
-- Roles: dueño, encargado (Pro y Pro Max) y equipo. `sesion_version` cierra las sesiones de esa persona.
-- Sin PII nueva: los enlaces guardan solo el hash del código. RLS sin políticas (solo service role).

alter table public.asistente_miembros drop constraint if exists asistente_miembros_rol_check;
alter table public.asistente_miembros add constraint asistente_miembros_rol_check check (rol in ('dueno', 'encargado', 'equipo'));
alter table public.asistente_miembros add column if not exists sesion_version integer not null default 0;

create table if not exists public.asistente_accesos (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  miembro_id uuid not null references public.asistente_miembros(id) on delete cascade,
  codigo_hash text not null unique check (codigo_hash ~ '^[a-f0-9]{64}$'),
  expira_at timestamptz not null,
  usado_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists asistente_accesos_miembro_idx on public.asistente_accesos (miembro_id, created_at desc);
alter table public.asistente_accesos enable row level security;
revoke all on public.asistente_accesos from anon, authenticated;
