-- Endurece asistente_wa_llamadas (revisión de seguridad): sin acceso para anon/authenticated y
-- una sola llamada saliente abierta por espacio, también ante doble clic o carreras.
revoke all on public.asistente_wa_llamadas from anon, authenticated;
update public.asistente_wa_llamadas
  set estado = 'fallida', sdp_oferta = null, sdp_respuesta = null, terminada_at = coalesce(terminada_at, now())
  where direccion = 'saliente' and estado in ('marcando', 'timbrando', 'conectada');
create unique index if not exists asistente_wa_llamadas_saliente_abierta_uq
  on public.asistente_wa_llamadas (espacio_id)
  where direccion = 'saliente' and estado in ('marcando', 'timbrando', 'conectada');
