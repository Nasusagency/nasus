/** Lo que está escrito a mano para Del 1 al 100, Dibújalo, Dos verdades y una mentira, y El trueque. Solo lo usa el servidor: trae los dibujos. */

/** Nada sobre el cuerpo, la familia, el dinero de alguien ni la pareja. */
export const TEMAS_ESCALA: readonly { tema: string; menos: string; mas: string }[] = [
  { tema: "Cosas que dan miedo", menos: "nada", mas: "muchísimo" }, { tema: "Comidas", menos: "no me la como", mas: "la comería diario" }, { tema: "Animales", menos: "chiquito", mas: "enorme" },
  { tema: "Cosas que hacen ruido", menos: "ni se oye", mas: "te tapas los oídos" }, { tema: "Lugares para dormirse", menos: "imposible", mas: "perfecto" }, { tema: "Excusas para llegar tarde", menos: "nadie la cree", mas: "te perdonan" },
  { tema: "Superpoderes", menos: "no sirve para nada", mas: "el mejor de todos" }, { tema: "Cosas que se pierden en la casa", menos: "casi nunca", mas: "todos los días" }, { tema: "Regalos de cumpleaños", menos: "qué decepción", mas: "de gritar" },
  { tema: "Cosas que pesan", menos: "como una pluma", mas: "ni entre diez" }, { tema: "Trabajos", menos: "aburridísimo", mas: "emocionante" }, { tema: "Cosas que se rompen", menos: "ni con martillo", mas: "de solo verla" },
  { tema: "Olores", menos: "te sales corriendo", mas: "te quedas ahí" }, { tema: "Formas de viajar", menos: "la más lenta", mas: "la más rápida" }, { tema: "Cosas frías", menos: "apenas fresca", mas: "te congelas" },
  { tema: "Cosas que haces en vacaciones", menos: "qué flojera", mas: "lo mejor del año" }, { tema: "Botanas para una película", menos: "la peor", mas: "la mejor" }, { tema: "Cosas que se aprenden", menos: "en cinco minutos", mas: "toda la vida" },
  { tema: "Villanos de cuento", menos: "hasta cae bien", mas: "el más malo" }, { tema: "Cosas que dan risa", menos: "ni una sonrisa", mas: "lloras de risa" }, { tema: "Cosas que duran", menos: "un segundo", mas: "para siempre" },
  { tema: "Lugares para una fiesta", menos: "te corren", mas: "inolvidable" }, { tema: "Cosas que llevarías a una isla", menos: "inútil", mas: "te salva la vida" }, { tema: "Canciones para despertar a alguien", menos: "sigue dormido", mas: "se cae de la cama" },
  { tema: "Cosas pegajosas", menos: "casi nada", mas: "ya no te la quitas" }, { tema: "Juguetes", menos: "se queda guardado", mas: "el favorito" }, { tema: "Cosas que esperas", menos: "se pasa volando", mas: "se hace eterno" },
  { tema: "Deportes para ver en la tele", menos: "te duermes", mas: "gritas" }, { tema: "Cosas que brillan", menos: "apenas", mas: "no lo puedes ver" }, { tema: "Cosas que se le dicen a un jefe", menos: "jamás", mas: "sin problema" },
  { tema: "Cosas que hay en una mochila", menos: "nadie la trae", mas: "todos la traen" }, { tema: "Nombres para un perro", menos: "da pena gritarlo", mas: "perfecto" }, { tema: "Postres", menos: "lo dejas", mas: "repites" },
  { tema: "Cosas que se ven en el cielo", menos: "casi nunca", mas: "a cada rato" }, { tema: "Sonidos de la noche", menos: "te arrulla", mas: "prendes la luz" }, { tema: "Cosas que caben en una mano", menos: "sobra lugar", mas: "apenas cabe" },
];

/** Seis por seis. `#` es un cuadrito pintado. */
export const DIBUJITOS: readonly (readonly [string, string, string, string, string, string])[] = [
  [".#..#.", "######", "######", "######", ".####.", "..##.."], // corazón
  ["..##..", ".####.", "######", ".#..#.", ".#..#.", ".####."], // casa
  ["..#...", "..##..", "..###.", "..#...", "######", ".####."], // barco
  [".####.", "#.##.#", "######", "######", ".#..#.", "#....#"], // pulpo
  ["....##", "...##.", "..##..", ".##...", "##....", "#....."], // lápiz
  ["..##..", "..##..", "######", "######", "..##..", "..##.."], // cruz
  ["#....#", ".#..#.", "..##..", "..##..", ".#..#.", "#....#"], // equis
  ["..#...", ".###..", "#####.", "..#...", "..#...", "..#..."], // flecha arriba
  ["######", "#....#", "#....#", "#....#", "#....#", "######"], // marco
  [".####.", "######", "######", "..##..", "..##..", "..##.."], // hongo
  ["#.#.#.", ".#.#.#", "#.#.#.", ".#.#.#", "#.#.#.", ".#.#.#"], // tablero
  ["#.....", "##....", "###...", "####..", "#####.", "######"], // escalera
  [".####.", ".#..#.", "######", "##..##", "##..##", "######"], // candado
  ["......", "#...#.", "##.###", "######", "##.###", "#...#."], // pez
  ["#....#", "##..##", "######", "#.##.#", "######", ".####."], // gato
  ["..##..", "..##..", ".####.", ".####.", "######", "..##.."], // campana
  ["######", ".####.", "..##..", "..##..", ".####.", "######"], // reloj de arena
  ["#.##.#", "######", "######", ".####.", "..##..", ".####."], // copa
  [".#####", ".#...#", ".#...#", ".#...#", "##..##", "##..##"], // nota doble
  ["...##.", "..##..", ".####.", "...##.", "..##..", ".##..."], // rayo
  ["..##..", ".#..#.", "#....#", "#....#", ".#..#.", "..##.."], // rombo hueco
  [".###..", "#...#.", "#...#.", "#...#.", ".###..", "....##"], // lupa
  ["##..##", "##..##", "......", "#....#", ".#..#.", "..##.."], // sonrisa
  ["#.....", "#####.", "#.####", "#####.", "#.....", "#....."], // bandera
  ["......", ".##...", ".####.", "######", ".#..#.", "......"], // coche
  ["...#..", "..#...", ".####.", "######", "######", ".####."], // manzana
  ["######", "#.##.#", "##..##", "#....#", "#....#", "######"], // sobre
  ["..##..", ".####.", "######", "..##..", "..##..", ".##..."], // paraguas
  ["#.#.#.", "#####.", ".###..", "..#...", "..#...", "..#..."], // tenedor
  ["##....", "##....", "##....", "####..", "######", "######"], // bota
];

/** Cosas que se pueden contar sin pena: nada muy personal. */
export const TEMAS_MENTIRA = [
  "Comidas que has probado", "Cosas que sabes hacer con las manos", "Lugares donde has estado", "Cosas que te dan risa", "Lo que hacías de chiquito", "Animales que has visto de cerca",
  "Cosas que has encontrado tiradas", "Lo que hiciste el último fin de semana", "Películas que has visto más de tres veces", "Cosas que se te han caído o roto", "Cosas que coleccionaste", "Juegos en los que nadie te gana",
  "Cosas que te dan flojera", "Lo que harías con un día libre", "Cosas que has cocinado", "Miedos chistosos", "Canciones que te sabes completas", "Cosas que has arreglado", "Lo más lejos que has caminado", "Cosas que nunca has hecho",
  "Cosas que has perdido", "Premios que has ganado", "Cosas que has construido", "Deportes que has intentado", "Ruidos que sabes hacer", "Disfraces que te has puesto",
  "Sueños raros que has tenido", "Cosas que aprendiste sin que nadie te enseñara", "Lo más raro que has visto en la calle", "Veces que te perdiste",
] as const;

export const COSAS_TRUEQUE = ["llave", "limón", "vela", "tornillo", "botón", "moneda", "pluma", "campana", "piedra", "listón"] as const;
