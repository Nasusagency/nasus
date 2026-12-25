import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { datosDe, leerCsv, leerFiltros, limpiarProspecto, renglonesDe } from "@/lib/prospectos/core";

test("CSV: comillas, comas y saltos dentro de una celda", () => {
  assert.deepEqual(leerCsv('\ufeffa,b\r\n"Uno, ""dos""","x\ny"\r\n\r\n,z'), [["a", "b"], ['Uno, "dos"', "x\ny"], ["", "z"]]);
  assert.equal(renglonesDe("Nombre,Tel\nx,1"), null);
});

test("un renglón del DENUE queda limpio y uno sin correo no entra", () => {
  const [r] = renglonesDe("Empresa,Correo,Teléfono,Razón social,Estatus,Fecha primer contacto,Puntaje,Prioridad,Campaña,ID DENUE\nTienda <b>,VENTAS@Ejemplo.MX,33 1234 5678,Ejemplo SA,Contactado - correo,2026-11-16,75,A,Nov,12")!;
  const p = limpiarProspecto(r)!;
  assert.deepEqual([p.empresa, p.correo, p.telefono, p.razon_social, p.estatus, p.contactado_at, p.puntaje, p.prioridad, p.campana, p.fuente_id], ["Tienda b", "ventas@ejemplo.mx", "3312345678", "Ejemplo SA", "contactado", "2026-11-16", 75, "A", "Nov", "12"]);
  const cols = "Empresa,Razón social,Correo,Tipo de correo,Teléfono,Sitio web,Sector,Giro (SCIAN),Código SCIAN,Empleados (rango),Estado,Municipio,Localidad,Domicilio,Puntaje,Prioridad,Estatus,Fecha primer contacto,Fuente,Campaña,ID DENUE";
  const [todo] = renglonesDe(`${cols}\nE,R,a@b.mx,General,3312345678,b.mx,S,G,611171,11-30,Jalisco,Zapopan,Tesistán,Calle 1,75,A,Nuevo,2026-11-16,F,C,99`)!;
  const x = limpiarProspecto(todo)!;
  assert.ok(Object.values(x).every((v) => v !== null), "ninguna columna del archivo se pierde");
  assert.equal(datosDe(x).length, 18);
  assert.equal(limpiarProspecto({ ...r, correo: "no tiene" }), null);
  assert.equal(limpiarProspecto({ ...r, empresa: "" }), null);
  assert.equal(limpiarProspecto({ ...r, "fecha primer contacto": "2026-02-31" })!.contactado_at, null);
  assert.equal(limpiarProspecto({ ...r, telefono: "1234" })!.telefono, null);
  assert.equal(limpiarProspecto(null), null);
});

test("filtros: solo valores conocidos", () => {
  const f = leerFiltros({ q: " ACME ", estatus: "constructor", prioridad: "Z", p: "-3", tel: "1" });
  assert.deepEqual([f.q, f.estatus, f.prioridad, f.pagina, f.tel], ["acme", "", "", 1, true]);
});

test("la tabla queda cerrada y la ruta pide sesión de admin", () => {
  const sql = readFileSync("supabase/migrations/0105_prospectos.sql", "utf8");
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on public\.crm_prospectos from anon, authenticated/);
  assert.match(sql, /revoke all on function public\.crm_prospectos_conteos\(\) from public, anon, authenticated/);
  const api = readFileSync("app/api/admin/prospectos/route.ts", "utf8");
  assert.ok(api.indexOf("isAdminRequest(req)") < api.indexOf("req.json()"));
});
