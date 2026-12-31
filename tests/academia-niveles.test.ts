import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ACADEMY, CRITERIO, GUARDA_DIAS, QUIEN_VE, SE_BORRA, comoSeLlama, horarioDe, veTodo } from "@/lib/academia/niveles";
import { seBorra } from "@/lib/academia/resultado-store";
import { sesiones, type Horario } from "@/lib/academia/horario";

const DIA = 86_400_000, lee = (f: string) => readFileSync(f, "utf8");

test("los nombres: Nix Academy son el 1 y el 2; el 3 es Nasus Criterio", () => {
  assert.deepEqual([1, 2, 3].map((n) => comoSeLlama(n as 1 | 2 | 3)), [`${ACADEMY} · Nivel 1`, `${ACADEMY} · Nivel 2`, CRITERIO]); assert.deepEqual([ACADEMY, CRITERIO], ["Nix Academy", "Nasus Criterio"]);
  assert.deepEqual([1, 2, 3].map((n) => veTodo(n as 1 | 2 | 3)), [false, false, true], "solo en el 3 quien participa ve todo lo suyo");
  for (const f of ["app/academia/page.tsx", "app/academia/semana/page.tsx", "app/academia/semana/Guia.tsx", "app/academia/semana/[codigo]/page.tsx", "app/academia/semana/[codigo]/manifest.webmanifest/route.ts", "app/academia/futbol/page.tsx", "app/academia/futbol/Juego.tsx", "app/academia/resultado/[codigo]/[puesto]/page.tsx", "app/admin/(shell)/AdminNav.tsx"]) assert.ok(!/"Academia"|· Academia|Academia Nasus|← Academia/.test(lee(f)), f);
});

test("quién ve qué se dice al entrar: qué, para qué y hasta cuándo, sin asustar a nadie", () => {
  const t = QUIEN_VE.flat().join(" "); assert.deepEqual(QUIEN_VE.map(([q]) => q), ["Tú", "Tu mamá, tu papá o tu tutor", "Quien guía la partida", "Tu equipo"]);
  assert.match(t, /una decisión que te tocó\. Al final, todo el resultado/); assert.match(t, /mayor de edad, te llega a ti/); assert.match(SE_BORRA, new RegExp(`${GUARDA_DIAS} días`)); assert.ok(QUIEN_VE.every(([, x]) => x.length <= 110)); assert.ok(!/vigil|report|acus|castig/i.test(t));
});

test("los 45 días cuentan desde la última vez que se jugó: ningún curso se borra a la mitad, tampoco uno de una vez por semana", () => {
  const h = horarioDe(2), lunes = Date.UTC(2027, 0, 4, 20);
  for (const x of [{}, { dias: [2, 4] }, { dias: [6] }, { cada: 7 }, { cada: 14 }] as Partial<Horario>[]) {
    const van = sesiones({ ...h, ...x }, lunes, 15), dura = (van.at(-1)! - van[0]) / DIA;
    van.forEach((t, i) => { const sigue = van[i + 1] ?? null, borra = seBorra(new Date(t).toISOString(), sigue); assert.ok(borra >= (sigue ?? t) + GUARDA_DIAS * DIA, `${JSON.stringify(x)}: dura ${dura} días y en la sesión ${i + 1} se borraba`); });
  }
  assert.equal(seBorra("2027-01-04T20:00:00Z", null), Date.UTC(2027, 1, 18, 20)); assert.equal(seBorra("2027-01-04T20:00:00Z", Date.UTC(2027, 5, 1)), Date.UTC(2027, 5, 1) + GUARDA_DIAS * DIA, "si ya tiene fecha, no se borra antes");
  const sql = lee("supabase/migrations/0113_academia_guarda.sql"); assert.match(sql, /cron\.schedule\('academia-semanas-borrar'/); assert.match(sql, new RegExp(`greatest\\(actualizada_at, [^\\n]*'abreEn'[^\\n]*< now\\(\\) - interval '${GUARDA_DIAS} days'`));
  assert.match(lee("app/api/academia/semana/[codigo]/route.ts"), /DURA = 400 \* 86_400/, "la cookie aguanta más que el curso más largo");
});
