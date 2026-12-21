-- Límites de uso que sobreviven entre instancias y despliegues (antes vivían en la memoria de cada proceso).
-- Sin PII: `clave` es un HMAC de ruta + IP o número + día; nunca se guarda la IP ni el número.
-- RLS activo sin políticas: solo service role, y solo por la función.
create table if not exists public.limites_uso (
  clave text primary key check (char_length(clave) between 16 and 64),
  conteo integer not null default 1 check (conteo > 0),
  vence_at timestamptz not null
);
create index if not exists limites_uso_vence_idx on public.limites_uso (vence_at);
alter table public.limites_uso enable row level security;
revoke all on public.limites_uso from public, anon, authenticated;

-- Cuenta un uso y dice si todavía cabe. Una sola sentencia: dos peticiones a la vez no pueden pasarse del tope.
create or replace function public.limite_tomar(p_clave text, p_max integer, p_ventana_seg integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conteo integer;
begin
  if p_max < 1 or p_ventana_seg < 1 or p_ventana_seg > 172800 then
    raise exception 'limite_invalido';
  end if;

  insert into public.limites_uso as l (clave, conteo, vence_at)
  values (p_clave, 1, now() + make_interval(secs => p_ventana_seg))
  on conflict (clave) do update set
    -- El tope del contador evita que un ataque largo lo desborde.
    conteo = case when l.vence_at <= now() then 1 else least(l.conteo + 1, 1000000) end,
    vence_at = case when l.vence_at <= now() then now() + make_interval(secs => p_ventana_seg) else l.vence_at end
  returning conteo into v_conteo;

  -- Limpieza de vez en cuando. Va al final y con skip locked para no esperar nunca a otra petición.
  if random() < 0.02 then
    delete from public.limites_uso where clave in (
      select clave from public.limites_uso where vence_at < now() limit 500 for update skip locked
    );
  end if;

  return v_conteo <= p_max;
end;
$$;
revoke all on function public.limite_tomar(text, integer, integer) from public, anon, authenticated;
grant execute on function public.limite_tomar(text, integer, integer) to service_role;
