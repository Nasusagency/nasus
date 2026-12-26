-- Search Console en el panel (lib/google/search-console.ts). Solo se guarda el permiso de Google, en Vault.
create or replace function public.google_sc_token_guardar(token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare existente uuid;
begin
  select id into existente from vault.secrets where name = 'google_search_console_refresh_token';
  if existente is null then
    perform vault.create_secret(token, 'google_search_console_refresh_token', 'Refresh token de Search Console');
  else
    perform vault.update_secret(existente, token);
  end if;
end;
$$;

create or replace function public.google_sc_token_leer()
returns text
language sql
security definer
set search_path = ''
as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'google_search_console_refresh_token' limit 1;
$$;

revoke all on function public.google_sc_token_guardar(text) from public, anon, authenticated;
revoke all on function public.google_sc_token_leer() from public, anon, authenticated;
grant execute on function public.google_sc_token_guardar(text) to service_role;
grant execute on function public.google_sc_token_leer() to service_role;
