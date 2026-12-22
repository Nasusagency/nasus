/**
 * Supabase (PostgREST) nunca devuelve más de 1,000 filas por consulta, aunque se pida
 * `.limit(20000)`: el resto se corta en silencio. `leerTodo` pide páginas de 1,000 con
 * `.range()` hasta juntar todo (o `max`). La consulta debe llevar un orden estable que
 * termine en una columna única (p. ej. `.order("id")`) para no repetir ni saltar filas.
 * La primera página va sola (casi siempre basta); si viene llena, las demás se piden de
 * cuatro en cuatro para no sumar una espera por página.
 */
export const PAGINA_SUPABASE = 1000;
const A_LA_VEZ = 4;

type Respuesta<T> = { data: T[] | null; error: unknown };

export async function leerTodo<T>(
  pagina: (desde: number, hasta: number) => PromiseLike<Respuesta<T>>,
  max = 50_000,
): Promise<{ data: T[]; error: unknown }> {
  const filas: T[] = [];
  for (let desde = 0, juntas = 1; desde < max; desde += juntas * PAGINA_SUPABASE, juntas = A_LA_VEZ) {
    const rangos = Array.from({ length: desde === 0 ? 1 : A_LA_VEZ }, (_, i) => desde + i * PAGINA_SUPABASE)
      .filter((d) => d < max).map((d) => [d, Math.min(d + PAGINA_SUPABASE, max) - 1] as const);
    const lotes = await Promise.all(rangos.map(([a, b]) => pagina(a, b)));
    for (const [i, { data, error }] of lotes.entries()) {
      if (error) return { data: filas, error };
      const lote = data ?? [];
      filas.push(...lote);
      if (lote.length < rangos[i][1] - rangos[i][0] + 1) return { data: filas, error: null };
    }
  }
  return { data: filas, error: null };
}
