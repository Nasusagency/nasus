-- Nasus Assistant · «Tus cuentas» automáticas.
--
-- 1) Página web: el botón «Contáctanos» (/api/f/<clave>/boton) anota en qué dominio se cargó y cuándo.
--    Así la tarjeta se marca «Conectada» sola, sin que nadie revise a mano. Solo el dominio, nunca la URL
--    completa ni datos de quien visita.
-- 2) Correo con su dominio: el dominio del negocio se da de alta en Resend por API. Se guarda el id de
--    Resend, el estado y los registros DNS que el negocio debe poner (son públicos por naturaleza).

alter table public.asistente_espacios
  add column if not exists boton_dominio text check (char_length(boton_dominio) <= 253),
  add column if not exists boton_visto_at timestamptz,
  add column if not exists correo_remitente text check (char_length(correo_remitente) <= 254),
  add column if not exists correo_resend_id text check (char_length(correo_resend_id) <= 80),
  add column if not exists correo_estado text check (correo_estado in ('pendiente', 'verificado', 'fallido')),
  add column if not exists correo_dns jsonb,
  add column if not exists correo_revisado_at timestamptz;
