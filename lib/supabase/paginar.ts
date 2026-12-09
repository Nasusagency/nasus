/**
 * Supabase (PostgREST) nunca devuelve más de 1,000 filas por consulta, aunque se pida
 * `.limit(20000)`: el resto se corta en silencio. `leerTodo` pide páginas de 1,000 con
 * `.range()` hasta juntar todo (o `max`). La consulta debe llevar un orden estable que
 * termine en una columna única (p. ej. `.order("id")`) para no repetir ni saltar filas.
 */
export const PAGINA_SUPABASE = 1000;

type Respuesta<T> = { data: T[] | null; error: unknown };

export async function leerTodo<T>(
  pagina: (desde: number, hasta: number) => PromiseLike<Respuesta<T>>,
  max = 50_000,
): Promise<{ data: T[]; error: unknown }> {
  const filas: T[] = [];
  for (let desde = 0; desde < max; desde += PAGINA_SUPABASE) {
    const hasta = Math.min(desde + PAGINA_SUPABASE, max) - 1;
    const { data, error } = await pagina(desde, hasta);
    if (error) return { data: filas, error };
    const lote = data ?? [];
    filas.push(...lote);
    if (lote.length < hasta - desde + 1) break;
  }
  return { data: filas, error: null };
}
