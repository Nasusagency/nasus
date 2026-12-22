-- Nasus Assistant · clientes por anuncio y asistente de voz en su sitio (Pro Max).

-- De qué anuncio de clic a WhatsApp llegó cada cliente al número propio del negocio.
create table if not exists public.asistente_wa_origenes (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  contacto text not null check (contacto ~ '^\d{8,15}$'),
  nombre text check (char_length(nombre) <= 80),
  anuncio_id text not null check (anuncio_id ~ '^\d{5,30}$'),
  titulo text check (char_length(titulo) <= 120),
  campana_id text check (campana_id ~ '^\d{5,30}$'),
  campana text check (char_length(campana) <= 200),
  created_at timestamptz not null default now(),
  unique (espacio_id, contacto, anuncio_id)
);
create index if not exists asistente_wa_origenes_fecha_idx on public.asistente_wa_origenes (espacio_id, created_at desc);
alter table public.asistente_wa_origenes enable row level security;
revoke all on public.asistente_wa_origenes from anon, authenticated;

-- Voz en su sitio: apagada hasta que el negocio la encienda.
alter table public.asistente_espacios
  add column if not exists voz_activa boolean not null default false,
  add column if not exists voz_instrucciones text check (char_length(voz_instrucciones) <= 1500),
  add column if not exists voz_precios boolean not null default false;

-- Minutos reservados por negocio. Solo un HMAC de IP + día; nunca la IP ni lo que se habló.
create table if not exists public.asistente_voz_sesiones (
  id uuid primary key default gen_random_uuid(),
  espacio_id uuid not null references public.asistente_espacios(id) on delete cascade,
  ip_hash text not null check (char_length(ip_hash) = 64),
  segundos integer not null check (segundos between 1 and 600),
  created_at timestamptz not null default now()
);
create index if not exists asistente_voz_sesiones_idx on public.asistente_voz_sesiones (espacio_id, created_at desc);
alter table public.asistente_voz_sesiones enable row level security;
revoke all on public.asistente_voz_sesiones from anon, authenticated;

-- Reserva atómica: por persona al día, por negocio al día y por negocio al mes (hora de México).
create or replace function public.asistente_voz_reservar(p_espacio uuid, p_ip_hash text, p_segundos integer, p_ip_max integer, p_dia_max integer, p_mes_max integer)
returns table (ok boolean, motivo text, sesion uuid)
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('asistente_voz:' || p_espacio::text, 0));
  if (select count(*) from public.asistente_voz_sesiones s where s.espacio_id = p_espacio and s.ip_hash = p_ip_hash and s.created_at > now() - interval '24 hours') >= p_ip_max then
    return query select false, 'ip'::text, null::uuid; return;
  end if;
  if (select coalesce(sum(s.segundos), 0) from public.asistente_voz_sesiones s where s.espacio_id = p_espacio and s.created_at > now() - interval '24 hours') + p_segundos > p_dia_max then
    return query select false, 'dia'::text, null::uuid; return;
  end if;
  if (select coalesce(sum(s.segundos), 0) from public.asistente_voz_sesiones s where s.espacio_id = p_espacio
      and s.created_at >= date_trunc('month', now() at time zone 'America/Mexico_City') at time zone 'America/Mexico_City') + p_segundos > p_mes_max then
    return query select false, 'mes'::text, null::uuid; return;
  end if;
  insert into public.asistente_voz_sesiones (espacio_id, ip_hash, segundos) values (p_espacio, p_ip_hash, p_segundos) returning id into v_id;
  return query select true, 'ok'::text, v_id;
end;
$$;
revoke all on function public.asistente_voz_reservar(uuid, text, integer, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.asistente_voz_reservar(uuid, text, integer, integer, integer, integer) to service_role;
