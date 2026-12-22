import { test } from "node:test";
import assert from "node:assert/strict";
import { leerTodo } from "@/lib/supabase/paginar";

const tabla = (n: number) => Array.from({ length: n }, (_, i) => i);
// Simula PostgREST: nunca devuelve más de 1,000 filas por petición.
const fuente = (filas: number[]) => (a: number, b: number) => Promise.resolve({ data: filas.slice(a, Math.min(b + 1, a + 1000)), error: null });

test("leerTodo junta más de 1,000 filas por páginas", async () => {
  const { data, error } = await leerTodo(fuente(tabla(3264)));
  assert.equal(error, null);
  assert.equal(data.length, 3264);
  assert.deepEqual(data.slice(998, 1002), [998, 999, 1000, 1001]);
});

test("leerTodo respeta max y termina con tablas chicas", async () => {
  assert.equal((await leerTodo(fuente(tabla(7135)), 2500)).data.length, 2500);
  assert.equal((await leerTodo(fuente(tabla(5)), 3)).data.length, 3);
  assert.equal((await leerTodo(fuente([]))).data.length, 0);
});

test("leerTodo devuelve el error y lo leído hasta ahí", async () => {
  let llamadas = 0;
  const r = await leerTodo((a, b) => Promise.resolve(++llamadas === 2 ? { data: null, error: "x" } : { data: tabla(1000).map((i) => i + a), error: null }), 5000);
  assert.equal(r.error, "x");
  assert.equal(r.data.length, 1000);
  void 0;
});

test("leerTodo pide las páginas siguientes a la vez y conserva el orden", async () => {
  let activas = 0, maximo = 0;
  const datos = tabla(4500);
  const { data } = await leerTodo(async (a, b) => {
    maximo = Math.max(maximo, ++activas);
    await new Promise((r) => setTimeout(r, a === 1000 ? 20 : 2)); // la segunda página contesta al último
    activas--;
    return { data: datos.slice(a, b + 1), error: null };
  });
  assert.deepEqual(data, datos);
  assert.equal(maximo, 4);
});
