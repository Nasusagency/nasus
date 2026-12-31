-- Academia · llamadas entre compañeros (lib/academia/linea.ts). La voz y el video van directo de un celular a otro: por aquí nunca
-- pasan ni se graban. Para conectarse, cada celular le manda al otro sus datos de red; aquí esperan solo hasta que la otra persona
-- los recoge. Se borran al recibirse; lo que nadie recogió, a los dos minutos de uso o, a más tardar, en una hora.
-- Quién le marcó a quién vive con las juntas (`academia_juntas`, id `linea`). RLS sin políticas: solo service role.
create table if not exists public.academia_senales (
  id bigint generated always as identity primary key,
  codigo text not null references public.academia_semanas (codigo) on delete cascade,
  de text not null check (de in ('deportiva', 'finanzas', 'patrocinios', 'prensa', 'operaciones')),
  para text not null check (para in ('deportiva', 'finanzas', 'patrocinios', 'prensa', 'operaciones')),
  sesion_de text not null check (sesion_de ~ '^[a-z0-9]{8,24}$'),
  sesion_para text not null check (sesion_para ~ '^[a-z0-9]{8,24}$'),
  tipo text not null check (tipo in ('ofrece', 'acepta')),
  n smallint not null,
  sdp text not null check (char_length(sdp) <= 40000),
  creada_at timestamptz not null default now()
);
create index if not exists academia_senales_para_idx on public.academia_senales (codigo, para, id);
create index if not exists academia_senales_creada_idx on public.academia_senales (creada_at);
alter table public.academia_senales enable row level security;
revoke all on public.academia_senales from anon, authenticated;

-- Deja un recado para otro celular. Entre dos personas solo hay uno: el nuevo sustituye al anterior.
create or replace function public.academia_senal(p_codigo text, p_de text, p_para text, p_sesion_de text, p_sesion_para text, p_tipo text, p_n integer, p_sdp text)
returns void language sql set search_path = '' as $$
  delete from public.academia_senales where codigo = p_codigo and de = p_de and para = p_para;
  insert into public.academia_senales (codigo, de, para, sesion_de, sesion_para, tipo, n, sdp)
  values (p_codigo, p_de, p_para, p_sesion_de, p_sesion_para, p_tipo, p_n::smallint, p_sdp);
$$;
-- Recoge los recados de un celular. Con `p_visto` confirma los que ya recibió, y esos se borran.
create or replace function public.academia_senales_leer(p_codigo text, p_para text, p_sesion text, p_visto bigint)
returns jsonb language plpgsql set search_path = '' as $$
begin
  delete from public.academia_senales
  where codigo = p_codigo and ((para = p_para and id <= p_visto) or creada_at < now() - interval '2 minutes');
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', id, 'de', de, 's', sesion_de, 'tipo', tipo, 'n', n, 'sdp', sdp) order by id)
    from public.academia_senales where codigo = p_codigo and para = p_para and sesion_para = p_sesion
  ), '[]'::jsonb);
end $$;
revoke all on function public.academia_senal(text, text, text, text, text, text, integer, text) from public, anon, authenticated;
revoke all on function public.academia_senales_leer(text, text, text, bigint) from public, anon, authenticated;
grant execute on function public.academia_senal(text, text, text, text, text, text, integer, text) to service_role;
grant execute on function public.academia_senales_leer(text, text, text, bigint) to service_role;

select cron.unschedule('academia-senales-borrar')
where exists (select 1 from cron.job where jobname = 'academia-senales-borrar');
select cron.schedule('academia-senales-borrar', '41 * * * *', $job$ delete from public.academia_senales where creada_at < now() - interval '2 minutes' $job$);
