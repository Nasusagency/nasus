-- Prospectos: empresas de directorios públicos (DENUE) que todavía no han hablado con Nasus. Aparte de
-- whatsapp_leads para no revolverlas con quien sí escribió. Al pasar a lead queda ligada con lead_id.
-- Estar aquí NO es permiso para mandar correos ni WhatsApp masivos (eso vive en crm_consents).
create table if not exists public.crm_prospectos (
  id uuid primary key default gen_random_uuid(),
  correo text not null unique check (char_length(correo) <= 120),
  empresa text not null check (char_length(empresa) <= 200),
  razon_social text, tipo_correo text, telefono text, sitio_web text, sector text, giro text, codigo_scian text, empleados text,
  estado text, municipio text, localidad text, domicilio text,
  puntaje smallint, prioridad text check (prioridad in ('A', 'B', 'C')),
  estatus text not null default 'nuevo' check (estatus in ('nuevo', 'contactado', 'respondio', 'descartado')),
  contactado_at date,
  fuente text, campana text, fuente_id text,
  nota text check (char_length(nota) <= 500),
  lead_id uuid references public.whatsapp_leads(id) on delete set null,
  busqueda text generated always as (lower(empresa || ' ' || coalesce(razon_social, '') || ' ' || correo || ' ' || coalesce(municipio, '') || ' ' || coalesce(giro, ''))) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists crm_prospectos_orden_idx on public.crm_prospectos (puntaje desc nulls last, id);
create index if not exists crm_prospectos_lead_idx on public.crm_prospectos (lead_id) where lead_id is not null;
alter table public.crm_prospectos enable row level security;
revoke all on public.crm_prospectos from anon, authenticated;

-- Conteos para los filtros: PostgREST corta en 1,000 filas y aquí hay decenas de miles.
create or replace function public.crm_prospectos_conteos() returns table (campo text, valor text, n bigint)
language sql stable security invoker set search_path = '' as $$
  select 'sector', sector, count(*) from public.crm_prospectos where sector is not null group by sector
  union all select 'estado', estado, count(*) from public.crm_prospectos where estado is not null group by estado
  union all select 'estatus', estatus, count(*) from public.crm_prospectos group by estatus
$$;
revoke all on function public.crm_prospectos_conteos() from public, anon, authenticated;
grant execute on function public.crm_prospectos_conteos() to service_role;
