-- Nasus Assistant: contraseña opcional del tablero y el Excel. Solo el hash scrypt con sal (nunca la clave).
-- La pone el dueño por WhatsApp («CONTRASEÑA …»); null = el enlace secreto basta, como antes.
alter table public.asistente_espacios add column if not exists tablero_clave_hash text;
