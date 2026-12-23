-- Nasus Assistant · opinión de clientes (módulo «opinion», Pro Max).
-- Una fila por cliente y día de plática (o por llamada): cómo quedó el cliente, de qué habló, qué lo frenó y una ficha sin
-- datos que lo identifiquen para poder simular su respuesta a un producto nuevo. NO guarda la conversación: la del WhatsApp
-- del negocio ya vive en asistente_wa_mensajes y lo que se sube se procesa y se olvida.
-- PII: el número del cliente (solo si escribió al WhatsApp del negocio). RLS activo y sin políticas: solo la service role.

create table if not exists public.asistente_opiniones (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  fuente text not null check (fuente in ('whatsapp', 'chat', 'llamada')),
  -- Número del cliente en el WhatsApp del negocio, o «subido:<hash>» si vino de un archivo.
  cliente text not null check (cliente ~ '^(\d{8,15}|subido:[0-9a-f]{16})$'),
  -- Evita contar dos veces lo mismo: cliente + día, o el id de la llamada.
  ref text not null check (char_length(ref) <= 80),
  mensajes integer not null default 0 check (mensajes >= 0),
  -- false = proveedor, empleado, número equivocado o spam: no cuenta.
  es_cliente boolean not null,
  sentimiento text not null check (sentimiento in ('positivo', 'neutral', 'mixto', 'negativo')),
  temas text[] not null default '{}' check (cardinality(temas) <= 3),
  freno text not null default 'ninguno' check (char_length(freno) <= 20),
  resultado text not null default 'otro' check (char_length(resultado) <= 20),
  producto text check (char_length(producto) <= 60),
  atencion boolean not null default false,
  atendida_at timestamptz,
  resumen text not null default '' check (char_length(resumen) <= 220),
  frase text check (char_length(frase) <= 180),
  ficha text not null default '' check (char_length(ficha) <= 420),
  ocurrio_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (espacio_id, ref)
);
create index if not exists asistente_opiniones_fecha_idx on public.asistente_opiniones (espacio_id, ocurrio_at desc);
alter table public.asistente_opiniones enable row level security;
revoke all on public.asistente_opiniones from anon, authenticated;

-- El dueño decide si las llamadas de su número se transcriben (Meta lo anuncia en voz alta al empezar).
alter table public.asistente_wa_cuentas
  add column if not exists transcribir_llamadas boolean not null default false;

-- Simulaciones con las fichas de los propios clientes.
alter table public.simulaciones drop constraint if exists simulaciones_origen_check;
alter table public.simulaciones add constraint simulaciones_origen_check check (origen in ('publico', 'tablero', 'clientes'));
