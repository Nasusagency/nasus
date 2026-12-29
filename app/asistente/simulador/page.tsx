import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import Rayo from "@/app/asistente/_ui/Rayo";
import { PasoAnimado } from "@/app/_ui/Escena";
import { ANCLAS, PERSONAS_PUBLICO, PERSONAS_TABLERO, PUBLICO_TODOS, describirPersona, muestra, pesos, porSuerte, wilson } from "@/lib/simulador/core";
import { POBLACION } from "@/lib/simulador/motor";
import { LECTORES } from "@/lib/simulador/prueba";
import { SIMULACIONES_MES } from "@/lib/simulador/planes";
import { PLANES } from "@/lib/asistente/planes";

export const metadata: Metadata = {
  title: { absolute: "Cómo funciona el simulador de ideas de Nasus" },
  description: "De dónde salen las personas, cómo decide cada una, qué cuentas se hacen y qué tanto se le puede creer: el método completo del simulador de Nasus Assistant.",
  alternates: { canonical: "/asistente/simulador" },
};

const display = "font-[family-name:var(--font-display)]";
const pct = (x: number, d = 0) => `${(x * 100).toFixed(d)} %`;

/** Barras de una distribución de la población (parte del total). Los números van escritos: no dependen del color. */
function Barras({ titulo, datos, nota }: { titulo: string; datos: Array<[string, number]>; nota?: string }) {
  const max = Math.max(...datos.map(([, v]) => v));
  return <figure>
    <figcaption className="text-sm font-semibold">{titulo}</figcaption>
    <dl className="mt-3 space-y-1.5 text-xs">{datos.map(([k, v]) => <div key={k} className="grid grid-cols-[7.5rem_1fr_2.75rem] items-center gap-2">
      <dt className="text-zinc-400">{k}</dt><dd className="h-3 rounded-sm bg-white/[.05]" aria-hidden="true"><div className="h-full rounded-sm bg-[#00f2ff]" style={{ width: `${(v / max) * 100}%` }} /></dd><dd className="text-right tabular-nums">{pct(v)}</dd>
    </div>)}</dl>
    {nota && <p className="mt-2 text-xs text-zinc-500">{nota}</p>}
  </figure>;
}
const Formula = ({ children, dice }: { children: ReactNode; dice: ReactNode }) => <div className="rounded-xl border border-white/10 bg-white/[.025] p-4">
  <p className="break-words font-mono text-sm leading-6 text-[#00f2ff]">{children}</p>
  <p className="mt-2 text-sm leading-relaxed text-zinc-300">{dice}</p>
</div>;
function Parte({ id, titulo, children }: { id: string; titulo: string; children: ReactNode }) {
  return <section id={id} className="scroll-mt-6 border-t border-white/10 py-10 sm:py-14">
    <h2 className={`${display} max-w-2xl text-2xl font-bold leading-tight text-balance sm:text-4xl`}>{titulo}</h2>
    <div className="mt-5 space-y-5 text-[15px] leading-7 text-zinc-300 [&>p]:max-w-2xl [&_b]:text-[#f6f3ec]">{children}</div>
  </section>;
}

const N = POBLACION.filas.length;
const parte = (f: (x: number[]) => boolean) => POBLACION.filas.filter(f).length / N;
const EDADES: Array<[string, number]> = ([[18, 29], [30, 39], [40, 49], [50, 59], [60, 69], [70, 120]] as const).map(([a, b]) => [b > 100 ? "70 o más" : `${a} a ${b}`, parte((f) => f[1] >= a && f[1] <= b)]);
const INGRESOS: Array<[string, number]> = ([[0, 100], [100, 200], [200, 300], [300, 500], [500, 1e9]] as const).map(([a, b]) => [b > 1e6 ? "más de 50 mil" : a === 0 ? "hasta 10 mil" : `${a / 10} a ${b / 10} mil`, parte((f) => (a === 0 || f[4] > a) && f[4] <= b)]);
const EJEMPLO = muestra(POBLACION, PUBLICO_TODOS, PERSONAS_PUBLICO, "portada")[7];
const [MIN, MAX] = wilson(34, 100);

/** El método, completo y sin adornos. Solo dice lo que el código hace (`lib/simulador/`). */
export default function MetodoSimulador() {
  return <main className="min-h-dvh bg-[#050508] text-[#f6f3ec] [background-image:radial-gradient(60rem_28rem_at_50%_-8rem,rgba(0,242,255,.10),transparent)]">
    <PasoAnimado />
    <div className="mx-auto max-w-5xl px-5 sm:px-8">
      <header className="flex items-center justify-between py-4">
        <Link href="/asistente" className={`${display} flex min-h-11 items-center gap-2 text-xs font-bold tracking-[.2em]`}><Rayo relleno className="h-4 w-4 text-[#00f2ff]" />NASUS ASSISTANT</Link>
        <Link href="/asistente/planes" className="grid min-h-11 place-items-center text-xs text-zinc-300 underline underline-offset-4 hover:text-white">Planes</Link>
      </header>
      <div className="pb-10 pt-6 sm:pb-14 sm:pt-12">
        <h1 className={`${display} max-w-3xl text-4xl font-bold leading-[1.02] text-balance sm:text-6xl`}>De dónde salen los datos del simulador</h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-zinc-300 sm:text-lg">Tomamos el perfil de gente real de una encuesta nacional, la IA contesta por cada persona sin ver a las demás, y las cuentas las hace un modelo estadístico, no la IA.</p>
        <nav aria-label="Contenido" className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-sm">{[["gente", "La gente"], ["decision", "Cómo decide"], ["cuentas", "Las cuentas"], ["acierto", "Qué tanto le atina"], ["limites", "Lo que no hace"], ["planes", "En tu plan"]].map(([h, t]) => <a key={h} href={`#${h}`} className="grid min-h-11 place-items-center underline underline-offset-4">{t}</a>)}</nav>
      </div>

      <Parte id="gente" titulo="La gente: una encuesta real a hogares de todo México">
        <p>Cada persona simulada parte de un adulto registrado en la <b>Encuesta Nacional de Ingresos y Gastos de los Hogares 2024 del INEGI</b>. De ahí vienen su edad, sexo, estudios, ingreso propio, ingreso del hogar, cuántos viven en su casa, su estado y el tamaño de su localidad. No hay nombres ni nada que identifique a alguien.</p>
        <p>De esa encuesta sacamos <b>{N.toLocaleString("es-MX")} adultos</b> con probabilidad proporcional a su factor de expansión, que es a cuántos mexicanos representa cada uno. Por eso la mezcla se parece al país.</p>
        <div className="grid gap-8 rounded-2xl border border-white/10 p-5 sm:grid-cols-2 sm:p-6">
          <Barras titulo="Edad" datos={EDADES} />
          <Barras titulo="Ingreso del hogar al mes, en pesos" datos={INGRESOS} nota="Suma de todos los que aportan en la casa." />
        </div>
        <p>Cuando cuentas tu negocio, la IA solo decide <b>a quién se le vende</b>: rango de edad, sexo, nivel de ingreso, si es de ciudad y, si vendes en un lugar, de qué estado. También dice a quién le puede servir: a una frutería le contesta gente que ya compra fruta, no cualquiera. El código filtra a esos adultos y sortea a {PERSONAS_PUBLICO}. Si el filtro deja a muy pocos, se abre en vez de repetir a los mismos, y el resultado dice a quién se le preguntó.</p>
      </Parte>

      <Parte id="decision" titulo="La decisión: cada quien contesta por su lado">
        <p>Se hace una consulta a la IA <b>por persona</b>. Ninguna sabe qué dijeron las demás: si opinaran en grupo, terminarían copiándose. Esto es lo que recibe una de ellas:</p>
        <blockquote className="border-l-2 border-[#c4a882] pl-4 text-sm leading-7 text-[#f6f3ec]">{describirPersona(EJEMPLO, "que compran fruta cada semana para su casa")}</blockquote>
        <p>Primero escribe lo que piensa y después dice qué tan probable es que lo compre la próxima vez que le haga falta, en cinco pasos: de «seguro que sí» a «seguro que no». «Seguro» y «probablemente sí» cuentan como «lo compran». También dice qué la frenó. Pedirle que piense antes evita respuestas al vuelo. También se le dice con qué resuelve hoy la gente lo mismo, porque nadie compra comparando contra nada.</p>
        <p><b>Un departamento no se compra como un café.</b> En lo que primero se pregunta o se va a ver (casa, auto, remodelación, boda) la pregunta cambia: qué tan probable es que pida informes o vaya a verlo. El resultado dice «18 de 100 pedirían informes», nunca que lo comprarían. Si cuesta menos de $1,000 siempre se pregunta por la compra, y arriba de $50,000 siempre por los informes.</p>
        <p>Si el producto y los detalles hablan de cosas distintas, te preguntamos cuál probar antes de simular.</p>
        <p>Qué tanto pesa el precio en su casa <b>lo calcula el código</b>, comparándolo con lo que entra al mes: menos del 1 % es un gasto chico; arriba del 12 %, uno muy grande. Los cortes son un supuesto nuestro.</p>
        <p>Si comparas dos versiones, <b>la mitad las ve en un orden y la mitad en el otro</b>. Así no gana la primera solo por ir primero.</p>
      </Parte>

      <Parte id="cuentas" titulo="Las cuentas: estadística, no opinión de la IA">
        <p>La IA nunca da porcentajes. Contesta como persona, y el código cuenta y decide qué diferencias son de verdad.</p>
        <div className="grid gap-4 md:grid-cols-2">
          <Formula dice={<><b>Margen de error (Wilson, 95 %).</b> Si 34 de 100 dicen que sí, el dato honesto es «entre {Math.round(MIN * 100)} y {Math.round(MAX * 100)} de cada 100». Es el que va en tu estudio por correo.</>}>(p̂ + z²/2n ± z√(p̂(1−p̂)/n + z²/4n²)) / (1 + z²/n)</Formula>
          <Formula dice={<><b>¿Ganó A o fue suerte? (prueba del signo).</b> Un 58 contra 42 sale por pura casualidad {Math.round(porSuerte(58, 42) * 100)} de cada 100 veces: decimos empate. Un 65 contra 35, menos de 1 de cada 100: gana A. El corte es 5 %.</>}>p = 2 · Σₖ₌₀..min(a,b) C(a+b, k) / 2ᵃ⁺ᵇ</Formula>
          <Formula dice={<><b>¿Algún grupo destaca?</b> Se comparan diez grupos, y entre más comparas más fácil es toparte con una casualidad. Por eso exigimos z de 2.6 y no el 1.96 de siempre.</>}>z = (p₁ − p₂) / √(p(1−p)(1/n₁ + 1/n₂)) ≥ 2.6</Formula>
          <Formula dice={<><b>La misma gente, otro precio.</b> Vuelven a opinar las mismas {PERSONAS_PUBLICO} personas. Solo contamos a quienes cambiaron de idea: es mucho más fino que preguntarle a otro grupo.</>}>cambio = suben − bajan, con p(suben, bajan) &lt; 0.05</Formula>
          <Formula dice={<><b>Interés del 1 al 5.</b> Si le pides una calificación a la IA, casi todo sale 3 o 4. En su lugar medimos qué tan cerca queda lo que dijo de {ANCLAS.length} juegos de frases, desde «{ANCLAS[0][0]}» hasta «{ANCLAS[0][4]}», y esa cercanía reparte el voto.</>}>interés = Σᵢ i · (sᵢ − mín s) / Σⱼ (sⱼ − mín s)</Formula>
          <Formula dice={<><b>El sorteo se puede repetir.</b> Cada simulación guarda una semilla: con la misma semilla sale exactamente la misma gente. Así una comparación se puede revisar.</>}>gente = sorteo(encuesta, público, semilla)</Formula>
        </div>
      </Parte>

      <Parte id="acierto" titulo="Qué tanto le atina: así lo medimos">
        <p>Un simulador que nadie comprueba es una opinión con gráficas. El nuestro se examina con <b>400 experimentos reales</b> del Upworthy Research Archive: dos titulares para el mismo artículo, mostrados al azar a lectores de verdad, y un ganador claro en clics.</p>
        <ol className="max-w-2xl list-decimal space-y-2 pl-5">
          <li><b>200 para aprender.</b> Tres métodos opinan de cada par: una IA simple, una IA más capaz y {LECTORES} lectores simulados. Una regresión logística decide cuánto pesa cada uno.</li>
          <li><b>200 de examen.</b> No se usan para ajustar nada. Solo su resultado cuenta.</li>
          <li><b>40 parejas idénticas.</b> Ahí la respuesta correcta es «empate»: miden si el sistema inventa ganadores.</li>
        </ol>
        <Formula dice={<>pₘ es la probabilidad que da cada método y wₘ su peso, que nunca es negativo: si un método estorba, se queda en cero.</>}>P(gana A) = σ( Σₘ wₘ · ln(pₘ / (1 − pₘ)) )</Formula>
        <p>Nuestra regla: solo hablaremos de pronósticos si acierta <b>al menos 65 de cada 100</b> en el examen, le gana a la IA simple y además se confirma con 50 resultados reales de negocios en México. Todavía no publicamos ese número. Cuando esté, va en esta página, salga como salga. Mientras tanto, úsalo como lo que es: una forma rápida y barata de encontrar objeciones y comparar opciones.</p>
      </Parte>

      <Parte id="limites" titulo="Lo que no hace">
        <ul className="max-w-2xl space-y-3">
          <li><b>No calcula ventas.</b> «34 de 100 lo comprarían» no significa que venderás 34: falta que te encuentren, te crean y tengan dinero ese día.</li>
          <li><b>No dice cuántos hay.</b> Le preguntamos a gente a la que le puede servir. Si tu producto es para calvos, contestan calvos: el resultado no dice cuántos calvos te van a encontrar.</li>
          <li><b>El carácter es un supuesto nuestro.</b> La encuesta no pregunta si alguien cuida cada peso o desconfía de los anuncios. Lo repartimos al azar para que no contesten todos igual.</li>
          <li><b>La IA no mide bien el entusiasmo.</b> A veces es más amable que la gente y a veces más dura. Por eso sirve más para comparar («¿a $250 o a $320?») que para creerle un número suelto.</li>
          <li><b>No conoce tu colonia</b> ni a tu competencia de la esquina.</li>
          <li><b>El examen mide clics de Estados Unidos, de 2013 a 2015.</b> Es una prueba pública grande, no la ideal. Por eso también pedimos resultados de México.</li>
        </ul>
      </Parte>

      <Parte id="planes" titulo="En tu plan de Nasus Assistant">
        <p>La versión gratis pregunta a {PERSONAS_PUBLICO} personas. Dentro de tu tablero son <b>{PERSONAS_TABLERO}</b>, con lo que el margen de error baja, y puedes enfrentar dos versiones: precio, texto o producto.</p>
        <p>También anotas <b>qué pasó cuando lo vendiste de verdad</b>. Así ves qué tanto le atina con tu negocio en particular, y no en promedio.</p>
        <dl className="grid max-w-2xl grid-cols-3 gap-3 text-center">{PLANES.map((p) => <div key={p.id} className="rounded-xl border border-white/10 p-3"><dt className={`${display} text-sm font-bold`}>{p.nombre}</dt><dd className="mt-1 text-xs text-zinc-400"><b className="block text-2xl text-[#00f2ff]!">{SIMULACIONES_MES[p.id]}</b>al mes</dd></div>)}</dl>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link href="/asistente" className="mi-cta mi-press rounded-xl bg-[#00f2ff] px-6 py-3.5 font-bold text-[#050508] [--mi-brillo:rgba(255,255,255,.55)]">Probar con mi negocio</Link>
          <Link href="/asistente/planes" className="mi-press grid place-items-center rounded-xl border border-white/25 px-6 py-3 font-semibold hover:border-white/60">Ver los planes</Link>
        </div>
      </Parte>

      <footer className="border-t border-white/10 py-8 text-xs leading-6 text-zinc-500">
        <p>Fuentes. INEGI, Encuesta Nacional de Ingresos y Gastos de los Hogares (ENIGH) 2024, microdatos; elaboración propia. El INEGI no participa ni avala este simulador. · Matias, Munger, Le Quere y Ebersole (2021), Upworthy Research Archive, CC BY 4.0. · Interés por similitud semántica: <a href="https://arxiv.org/abs/2510.08338" rel="noopener" className="underline">arXiv 2510.08338</a>. · Ejemplo de ingreso en la ficha: {pesos(EJEMPLO.ingresoHogar)} al mes por hogar, redondeado a cientos.</p>
        <p className="mt-2"><Link href="/privacidad#simulador" className="underline">Qué hacemos con lo que escribes</Link></p>
      </footer>
    </div>
  </main>;
}
