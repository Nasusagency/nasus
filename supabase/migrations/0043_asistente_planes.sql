-- Plan elegido en el registro web de Nasus Assistant (Básica se autoatiende; Pro y Pro Max se configuran con el equipo).
alter table public.asistente_altas add column if not exists plan text check (plan in ('basica', 'pro', 'promax'));
