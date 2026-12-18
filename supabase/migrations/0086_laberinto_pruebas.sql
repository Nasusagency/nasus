-- Pruebas controladas del Laberinto de Nasus en el sitio indexado (nasus.mx).
-- Cada fila es una ventana de tiempo en la que alguien del equipo le pidió algo a
-- un asistente de IA (ChatGPT, Claude, Gemini…) con un guion fijo. Las visitas
-- dentro de esa ventana se ven ligadas a la prueba y salen de la cuenta orgánica.
--
-- Sin datos personales: solo el asistente, la intención, el guion que escribimos
-- nosotros y el resultado. RLS activo y sin políticas: solo la service role.

create table if not exists public.laberinto_pruebas (
  id bigint generated always as identity primary key,
  creado_at timestamptz not null default now(),
  inicio timestamptz not null default now(),
  fin timestamptz,
  asistente text not null check (asistente in ('chatgpt', 'claude', 'gemini', 'perplexity', 'copilot', 'otro')),
  intencion text not null check (intencion in ('precio', 'contacto', 'servicios', 'comparacion', 'neutra', 'otra')),
  guion text not null check (char_length(guion) between 1 and 500),
  resultado text check (resultado is null or resultado in ('visito', 'respondio_sin_visitar', 'no_encontro', 'error')),
  notas text check (notas is null or char_length(notas) <= 1000),
  check (fin is null or fin >= inicio)
);

create index if not exists laberinto_pruebas_inicio_idx on public.laberinto_pruebas (inicio desc);

alter table public.laberinto_pruebas enable row level security;
revoke all on table public.laberinto_pruebas from anon, authenticated;
