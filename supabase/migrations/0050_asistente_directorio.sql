-- Directorio de clientes y proveedores (módulo «directorio», planes Pro y Pro Max).
--
-- La ficha de cada contacto (qué compra o vende, cuánto, última vez, cuánto debe) se calcula de los
-- movimientos y pagos por su nombre normalizado: no se copia nada. Esta tabla guarda solo lo que no sale
-- de los movimientos: teléfono, nota corta y si es cliente o proveedor cuando el dueño lo dice.
--
-- Guarda datos de personas (nombre y teléfono de clientes o proveedores del negocio): excepción en
-- CLAUDE.md §6.4. Mismas reglas que asistente_*: RLS activo y sin políticas (solo service role), todo
-- filtrado por espacio_id, nada en consola.

create table if not exists public.asistente_contactos (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  nombre text not null check (char_length(nombre) between 1 and 80),
  clave text not null check (char_length(clave) between 1 and 80),
  tipo text check (tipo in ('cliente', 'proveedor', 'ambos')),
  telefono text check (telefono ~ '^\d{10,15}$'),
  nota text check (char_length(nota) <= 300),
  archivado_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (espacio_id, clave)
);

alter table public.asistente_contactos enable row level security;
revoke all on table public.asistente_contactos from anon, authenticated;
