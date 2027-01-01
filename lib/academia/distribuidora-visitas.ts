/**
 * Academia · quién se asoma en la distribuidora. Las que no hablan de un taller son las mismas de `visitas.ts`; las demás son de aquí.
 * Mismas reglas: ninguna respuesta es la correcta, solo pasan cosas distintas. Trae lo que pasa, así que solo lo usa el servidor.
 */
import { dado, revuelve } from "./azar";
import type { MundoD } from "./distribuidora-mundo";
import { mundoDe } from "./empresa-mundo";
import type { Puesto } from "./futbol";
import { EN_CASA, EN_OFICINA, r, v, type Visita } from "./visitas";

/** Las que le podrían pasar a cualquier empresa. */
const COMUNES = new Set(["paquete", "tarea-nino", "audio", "seguros", "internet", "entrevista", "proyecto", "gato", "paco", "elevador", "garrafones", "una-hora", "letrero", "encuesta", "cambio", "principe", "cambie-numero", "primer-dia", "musico", "cafe", "relojes", "escalera"]);
const DE_AQUI: readonly Visita[] = [
  v("cancion", "Meche, de pedidos", "¿Cómo se llama la que dice «nanana, corazón»?", r("Cantarla con ella", "Nadie supo cómo se llama. Ya se la saben todos.", { animo: 2 }), r("Buscarla en internet", "Había catorce. Las oyeron todas.", { animo: 1 }, 1)),
  v("sueter", "Mateo, del almacén", "¿Traigo el suéter al revés?", r("Decirle que sí", "Se lo volteó detrás de una tarima. Te dio las gracias tres veces.", { equipo: 2 }), r("Decirle que no", "Se lo dijo Don Rubén, delante de todos.", { equipo: -2 })),
  v("jugo", "La señora de los jugos", "Me sobró uno de zanahoria. ¿Quién lo quiere?", r("Tomártelo", "Sabía a betabel. No dijiste nada.", { animo: 1 }), r("Dárselo a Nely", "Salió a la ruta con un bigote anaranjado.", { animo: 1, equipo: 1 })),
  v("tarima", "Un vecino", "¿Me regalan una tarima? Quiero hacer una mesa.", r("Darle una de las golpeadas", "Regresó con una foto. La mesa quedó mejor que las de la oficina.", { confianza: 1 }), r("Vendérsela", "Pagó con monedas, muy bien contadas.", { caja: 60 }), r("Decirle que están contadas", "Dijo que hay 43. Las cuenta desde su barda.", { animo: 1 })),
  v("paloma", "Una paloma", "(Vive en la bodega desde el lunes.)", r("Abrirle la puerta grande", "Salió, dio la vuelta y volvió a entrar."), r("Ponerle nombre", "Se llama Factura. Nadie se hace responsable.", { animo: 1 })),
  v("bascula", "Toño, chofer", "La báscula dice que peso 312 kilos.", r("Pesarte tú también", "Tú pesas 290. La báscula está mal. Ojalá.", { animo: 1 }), r("Llamar a quien la arregla", "Llevaba un mes pesando de más. Una buena noticia para todos.", { caja: -300, confianza: 1 })),
  v("claxon", "El camión 2", "(Su claxon suena solo. Cada cuatro minutos.)", r("Revisarlo con Nely", "Era una moneda atorada. Nely se la quedó de recuerdo.", { animo: 1 }, 1), r("Esperar a que se canse", "Se cansaron antes los vecinos.", { confianza: -1 })),
  v("pastel", "Un cliente con un pastel", "Hoy mi negocio cumple un año. ¿Quién quiere?", r("Llamarles a todos", "Cantaron desafinados, pero completos.", { animo: 2, confianza: 1 }), r("Guardarlo para la comida", "A la hora de la comida ya no estaba. Había migajas en el escritorio de Don Rubén.")),
  v("fragil", "Don Rubén, muy serio", "¿Por qué mi silla dice «frágil»?", r("Decirle que Mateo está probando las etiquetas", "Se rio. Pidió otra para su espalda.", { jefe: 2, animo: 1 }), r("Decirle que no sabes", "Pasó la tarde preguntándole a cada quien.", { jefe: -1 })),
  v("camiones", "Veinte niños en fila", "¿Aquí viven los camiones?", r("Enseñarles uno por dentro", "Contaron 28 cajas. Estaban bien contadas.", { aficion: 2, animo: 1 }, 1), r("Saludarlos desde la ventana", "Saludaron todos. Uno por uno.", { animo: 1 })),
  v("musica", "La bocina del almacén", "(Está apagada y todos se voltean a ver.)", r("Que escoja quien nunca ha escogido", "Puso una de su pueblo. Cargaron bailando.", { animo: 2, fuerza: 0.3 }), r("Escoger tú", "Duró dos canciones.", { animo: 1 })),
  v("casco", "Un casco, junto a la cafetera", "(Lleva ahí una semana y no es de nadie.)", r("Preguntar de quién es", "Era de quien lo andaba buscando con más ganas.", { equipo: 1 }), r("Ponerle un letrero", "Alguien contestó abajo: «Soy el casco. Ayuda».", { animo: 1 })),
];
/** Ninguna de las comunes usa lo que se vende: da igual con qué mundo se armen. */
const TODAS: readonly Visita[] = [...EN_OFICINA.map((f) => f(mundoDe({ giro: "globos", lugar: "guadalajara", problema: "equipo" }, ""))).filter((x) => COMUNES.has(x.id)), ...DE_AQUI];
const CASA: readonly Visita[] = EN_CASA.map((x) => (x.id !== "tu-cuarto" ? x : { ...x, opciones: [x.opciones[0], r("Poner un fondo de playa", "Preguntó a qué hora regresabas del mar.", { jefe: -1, animo: 1 })] }));

/** A cada quien le toca una distinta cada día; no se repite hasta que se acaban. */
export function visitaDeD(_x: MundoD, semilla: number, p: Puesto, dia: number, casa: boolean): Visita {
  const x = casa ? CASA : TODAS; return x[revuelve(dado(semilla, `visitas ${p} ${casa}`), x.map((_, k) => k))[(dia - 1) % x.length]];
}
