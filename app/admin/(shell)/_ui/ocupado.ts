/**
 * Cuántas cosas está esperando el panel (cambiar de pantalla, guardar, traer datos nuevos). Lo pinta Carga.tsx.
 * `empezar()` devuelve la función que avisa que ya terminó; llamarla dos veces no descuenta dos.
 */
let pendientes = 0;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());

export function empezar(): () => void {
  let abierta = true;
  pendientes += 1;
  avisar();
  return () => { if (abierta) { abierta = false; pendientes -= 1; avisar(); } };
}
export const hayPendientes = () => pendientes > 0;
export const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
