-- Correo con el estudio completo del simulador (/asistente). Transaccional: la persona lo pide al dejar su correo.
-- Como todas, nace apagada: se enciende en /admin/correos. Mientras esté apagada, la página no pide los datos.
insert into public.email_plantillas (slug, nombre, categoria, asunto, cuerpo, activa) values (
  'simulador_resultados',
  'Simulador · estudio completo',
  'transaccional',
  'Tu estudio: 100 personas simuladas opinan de {{empresa}}',
  E'Hola:\n\nAquí está el estudio completo que pediste en nasus.mx.',
  false
) on conflict (slug) do nothing;
