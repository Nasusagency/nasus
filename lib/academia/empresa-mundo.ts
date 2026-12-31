/**
 * Academia · qué venden, dónde y en qué lío está la empresa. De tres cosas (o de lo que alguien escriba) sale el mundo completo que
 * usan las historias: material, máquina, clima, fiesta, comida y gente. Puro y sin IA; no trae secretos, así que el panel lo puede leer.
 * Reglas al escribir: `cosas` va en plural, la máquina siempre es femenina (se llama Bertha) y la fiesta también. Todo es inventado.
 */
export type ProblemaId = "deuda" | "desconocida" | "mala-fama" | "rival" | "equipo";
export type Familia = "come" | "usa" | "juega" | "aparato";
export type Clima = "frio" | "calor" | "lluvia" | "normal" | "luna" | "mar";
/** Lo que se guarda en la partida. Con `giro` u `lugar` en «otro», manda lo que escribió quien guía. */
export type Empresa = { giro: string; cosas?: string; art?: "los" | "las"; familia?: Familia; lugar: string; donde?: string; clima?: Clima; problema: ProblemaId; /** Lo pone el servidor al crear la partida: sale en los textos. */ nombre?: string };

type Cosa = {
  cosas: string; art: "los" | "las"; dibujo: string;
  /** Con artículo. */
  material: string; maquina: string;
  /** Cómo salen mal: «los que…». */
  falla: string;
  /** Lo que pasó con uno de ellos. Una frase completa; nadie sale lastimado de verdad. */
  susto: string;
  /** La pieza grande para la fiesta. */
  gigante: string;
  /** Cómo se revisan: un verbo. */
  prueba: string;
  precio: number;
  /** Cuántas piezas son el pedido grande. */
  lote: number;
};
export type Giro = Cosa & { id: string; familia: Familia };
const giro = (id: string, cosas: string, art: "los" | "las", familia: Familia, dibujo: string, material: string, maquina: string, falla: string, susto: string, gigante: string, prueba: string, precio: number, lote: number): Giro => ({ id, cosas, art, familia, dibujo, material, maquina, falla, susto, gigante, prueba, precio, lote });

export const GIROS: readonly Giro[] = [
  giro("globos", "globos", "los", "juega", "globo", "el hule", "la infladora", "se revientan solos", "A un niño le tronó uno en la mano.", "un globo de diez metros", "inflarlos y esperar una hora", 40, 1_000),
  giro("paletas", "paletas de hielo", "las", "come", "paleta", "la fruta", "la congeladora", "se derriten antes de llegar", "Un niño encontró una astilla en la suya.", "una paleta de tres metros", "sacar una de cada caja y esperar diez minutos", 35, 1_000),
  giro("pasteles", "pasteles", "los", "come", "pastel", "la harina", "la batidora", "se hunden del centro", "A un niño le cayó mal uno y pasó la noche con dolor de panza.", "un pastel de cinco pisos", "partir uno de cada charola", 300, 200),
  giro("patinetas", "patinetas", "las", "usa", "patineta", "la madera", "la prensa", "truenan al primer salto", "A un niño se le zafó una rueda y se raspó la rodilla.", "una patineta para veinte personas", "subirse a cada una y saltar", 600, 100),
  giro("tenis", "tenis", "los", "usa", "tenis", "la suela", "la cosedora", "se despegan con el agua", "A un niño se le despegó la suela en la escalera y se raspó las manos.", "un tenis del tamaño de un coche", "caminar una hora con cada par", 700, 200),
  giro("videojuegos", "videojuegos", "los", "aparato", "control", "el plástico", "la ensambladora", "se congelan en el nivel tres", "A un niño se le calentó el control en la mano.", "una consola del tamaño de un cuarto", "jugar diez minutos con cada uno", 500, 200),
  giro("peluches", "peluches", "los", "juega", "peluche", "la tela", "la cosedora", "se abren de las costuras", "Un niño le arrancó un ojo de botón y casi se lo traga.", "un oso de seis metros", "jalarles las orejas a todos", 250, 500),
  giro("chocolates", "chocolates", "los", "come", "chocolate", "el cacao", "la mezcladora", "salen blancos y duros", "Un niño encontró un pedacito de plástico en el suyo.", "un chocolate de media tonelada", "probar uno de cada charola", 40, 1_000),
  giro("sombreros", "sombreros", "los", "usa", "sombrero", "el fieltro", "la planchadora", "se encogen con la lluvia", "A un niño se le atoró el suyo en un barandal y se raspó el brazo.", "un sombrero de ocho metros", "mojar uno de cada caja", 350, 200),
  giro("robots", "robots", "los", "aparato", "robot", "el metal", "la soldadora", "caminan para atrás", "Uno le pellizcó el dedo a un niño.", "un robot de cuatro metros", "ponerlos a caminar uno por uno", 900, 100),
  giro("velas", "velas", "las", "usa", "vela", "la cera", "la mezcladora", "se apagan a los cinco minutos", "Una hizo una flama muy alta y asustó a un niño.", "una vela de tres metros", "prender una de cada caja", 60, 1_000),
  giro("jabones", "jabones", "los", "usa", "jabon", "el aceite", "la mezcladora", "no hacen espuma", "A un niño le salieron ronchas en las manos.", "un jabón de una tonelada", "lavarse las manos con uno de cada caja", 45, 1_000),
  giro("comics", "cómics", "los", "usa", "libro", "el papel", "la imprenta", "pierden las hojas", "A un niño la tinta le dejó las manos moradas y con comezón.", "un cómic de cinco metros", "abrir uno de cada paquete hasta el final", 90, 500),
  giro("disfraces", "disfraces", "los", "usa", "mascara", "la tela", "la cosedora", "se rompen al sentarse", "A un niño se le atoró el cierre y se llevó un buen susto.", "un dragón para treinta personas", "sentarse con cada uno puesto", 450, 100),
  giro("papalotes", "papalotes", "los", "juega", "papalote", "el papel de china", "la cortadora", "no levantan el vuelo", "A un niño el hilo le raspó la mano.", "un papalote de doce metros", "volar uno de cada paquete", 120, 500),
];
/** Para lo que se escriba a mano: detalles que sirven con cualquier cosa de esa familia. */
const DE_FAMILIA: Record<Familia, (o: string) => Omit<Cosa, "cosas" | "art">> = {
  come: (o) => ({ dibujo: "caja", material: "la materia prima", maquina: "la mezcladora", falla: "se echan a perder antes de tiempo", susto: `A un niño le cayó mal un${o} y pasó la noche con dolor de panza.`, gigante: "una versión gigante, del tamaño de una casa", prueba: `probar un${o} de cada caja`, precio: 50, lote: 1_000 }),
  usa: (o) => ({ dibujo: "caja", material: "la materia prima", maquina: "la cortadora", falla: "se rompen al primer día", susto: `A un niño se le rompió un${o} y se raspó la mano.`, gigante: "una versión gigante, del tamaño de una casa", prueba: `usar un${o} de cada caja todo el día`, precio: 300, lote: 200 }),
  juega: (o) => ({ dibujo: "caja", material: "la materia prima", maquina: "la cortadora", falla: "se desarman con nada", susto: `A un niño se le zafó una pieza chiquita de un${o} y casi se la traga.`, gigante: "una versión gigante, del tamaño de una casa", prueba: `jugar con un${o} de cada caja`, precio: 150, lote: 500 }),
  aparato: (o) => ({ dibujo: "caja", material: "el plástico", maquina: "la ensambladora", falla: "se apagan de la nada", susto: `A un niño se le calentó un${o} en la mano.`, gigante: "una versión gigante, del tamaño de una casa", prueba: `prenderl${o}s un${o} por un${o}`, precio: 600, lote: 100 }),
};
export const FAMILIAS: readonly { id: Familia; nombre: string }[] = [{ id: "come", nombre: "Se come o se toma" }, { id: "usa", nombre: "Se usa o se pone" }, { id: "juega", nombre: "Es para jugar o para una fiesta" }, { id: "aparato", nombre: "Es un aparato" }];

type Sitio = {
  ciudad: string; pais: string; en: string; de: string; clima: Clima; tormenta: string; fiesta: string; comida: string; transporte: string;
  /** Mujer, mujer, hombre, mujer, hombre y niña, siempre en ese orden. */
  clienta: string; reportera: string; rival: string; inspectora: string; proveedor: string; nina: string;
};
export type Lugar = Sitio & { id: string };
const lugar = (id: string, ciudad: string, pais: string, clima: Clima, tormenta: string, fiesta: string, comida: string, transporte: string, gente: string, en = `en ${ciudad}`, de = `de ${ciudad}`): Lugar => {
  const [clienta, reportera, rival, inspectora, proveedor, nina] = gente.split(", ");
  return { id, ciudad, pais, en, de, clima, tormenta, fiesta, comida, transporte, clienta, reportera, rival, inspectora, proveedor, nina };
};
export const LUGARES: readonly Lugar[] = [
  lugar("oslo", "Oslo", "Noruega", "frio", "una nevada", "la Noche de los Faroles", "unos rollos de canela", "la camioneta", "la señora Ingrid, Astrid, Lars, Sigrid, Olaf, Freya"),
  lugar("osaka", "Osaka", "Japón", "lluvia", "un tifón", "la Fiesta de las Linternas", "unas brochetas", "la moto de reparto", "la señora Hanako, Aiko, Kenji, Naomi, Hiroshi, Yuki"),
  lugar("cairo", "El Cairo", "Egipto", "calor", "una tormenta de arena", "la Fiesta del Río", "unos falafel", "la camioneta", "la señora Nadia, Layla, Omar, Fátima, Karim, Amina"),
  lugar("napoles", "Nápoles", "Italia", "normal", "una granizada", "la Noche del Volcán", "unas pizzas", "la motoneta", "la señora Carla, Chiara, Marcello, Bianca, Enzo, Giulia"),
  lugar("buenos-aires", "Buenos Aires", "Argentina", "normal", "un temporal", "la Fiesta de las Esquinas", "unas empanadas", "la camioneta", "la señora Graciela, Milagros, Facundo, Beatriz, Gustavo, Jazmín"),
  lugar("nueva-york", "Nueva York", "Estados Unidos", "frio", "una tormenta de nieve", "la Fiesta de las Azoteas", "unas donas", "la camioneta", "la señora Rose, Megan, Frank, Denise, Tony, Zoe"),
  lugar("nairobi", "Nairobi", "Kenia", "calor", "un aguacero", "la Fiesta de las Jacarandas", "unas samosas", "la camioneta", "la señora Wanjiku, Akinyi, Juma, Njeri, Kamau, Zawadi"),
  lugar("oaxaca", "Oaxaca", "México", "normal", "un aguacero", "la Fiesta de los Mil Papeles", "unas tlayudas", "la mototaxi", "la señora Amparo, Itzel, Fermín, Rosalba, Eusebio, Lucero"),
  lugar("guadalajara", "Guadalajara", "México", "lluvia", "una granizada", "la Fiesta de las Banquetas", "unas tortas ahogadas", "la camioneta", "la señora Refugio, Paola, Ernesto, Leticia, Nacho, Camila"),
  lugar("merida", "Mérida", "México", "calor", "una tormenta tropical", "la Noche de las Hamacas", "unos panuchos", "la moto con caja", "la señora Socorro, Ximena, Wilberth, Rebeca, Elmer, Sofi"),
  lugar("luna", "Base Luna", "La Luna", "luna", "una lluvia de meteoritos", "la Fiesta del Primer Paso", "unos tacos que flotan", "la nave de carga", "la comandante Vera, Selene, Orión, Nova, Cosmo, Estela", "en la Luna", "de la Luna"),
  lugar("mar", "Ciudad Burbuja", "El fondo del mar", "mar", "una corriente muy fuerte", "la Fiesta de las Medusas", "unas tostadas de alga", "la lancha submarina", "la capitana Coral, Marina, Nereo, Perla, Delfino, Brisa", "en el fondo del mar", "del fondo del mar"),
];
const DE_CLIMA: Record<Clima, string> = { frio: "una nevada", calor: "una ola de calor", lluvia: "un aguacero", normal: "una tormenta", luna: "una lluvia de meteoritos", mar: "una corriente muy fuerte" };
export const CLIMAS: readonly { id: Clima; nombre: string }[] = [{ id: "normal", nombre: "Templado" }, { id: "frio", nombre: "Frío" }, { id: "calor", nombre: "Calor" }, { id: "lluvia", nombre: "Llueve mucho" }];

export const PROBLEMAS: readonly { id: ProblemaId; nombre: string; cuenta: string }[] = [
  { id: "deuda", nombre: "Debe dinero", cuenta: "La tía pidió prestado y no se lo dijo a nadie." },
  { id: "desconocida", nombre: "Nadie la conoce", cuenta: "Lleva 22 años abierta y ni los vecinos saben qué venden." },
  { id: "mala-fama", nombre: "Un video la hizo quedar mal", cuenta: "Todos la conocen, pero por la razón equivocada." },
  { id: "rival", nombre: "Le abrieron un rival enfrente", cuenta: "Venden lo mismo, más barato y con luces de colores." },
  { id: "equipo", nombre: "Su gente se quiere ir", cuenta: "Los del taller ya no creen en las promesas." },
];

/** Con «de el» y «a el» no se habla. */
export const del = (x: string) => (x.startsWith("el ") ? `del ${x.slice(3)}` : `de ${x}`);
export const al = (x: string) => (x.startsWith("el ") ? `al ${x.slice(3)}` : `a ${x}`);
export const Mayus = (s: string) => s.charAt(0).toLocaleUpperCase("es-MX") + s.slice(1);

export type Mundo = Cosa & Sitio & {
  nombre: string; problema: ProblemaId; familia: Familia;
  /** «los globos», «las velas». */
  las: string;
  /** El material sin artículo: «queda hule para dos días». */
  mat: string;
  /** Para que rot-o-s y nuev-a-s salgan bien. */
  o: "o" | "a"; uno: "uno" | "una";
  /** Tantas piezas del pedido grande, de cada cien. */
  piezas: (de100: number) => string;
  /** «$1,200» */
  $: (n: number) => string;
};
const num = (n: number) => Math.round(n).toLocaleString("es-MX");

export function mundoDe(e: Empresa, nombre: string): Mundo {
  const g = GIROS.find((x) => x.id === e.giro), art = g?.art ?? e.art ?? "los", o = art === "las" ? "a" as const : "o" as const, familia = g?.familia ?? e.familia ?? "usa";
  const cosa: Cosa = g ?? { cosas: e.cosas || "cosas", art, ...DE_FAMILIA[familia](o) };
  const l = LUGARES.find((x) => x.id === e.lugar), donde = e.donde || "la ciudad", clima = l?.clima ?? e.clima ?? "normal";
  const sitio: Sitio = l ?? {
    ciudad: Mayus(donde), pais: "", en: `en ${donde}`, de: del(donde), clima, tormenta: DE_CLIMA[clima], fiesta: "la Gran Fiesta", comida: "unos tacos", transporte: "la camioneta",
    clienta: "la señora Elena", reportera: "Julia", rival: "Víctor", inspectora: "Raquel", proveedor: "Marcos", nina: "Abril",
  };
  const { cosas, dibujo, material, maquina, falla, susto, gigante, prueba, precio, lote } = cosa, { ciudad, pais, en, de, tormenta, fiesta, comida, transporte, clienta, reportera, rival, inspectora, proveedor, nina } = sitio;
  return { cosas, art, dibujo, material, maquina, falla, susto, gigante, prueba, precio, lote, ciudad, pais, en, de, clima, tormenta, fiesta, comida, transporte, clienta, reportera, rival, inspectora, proveedor, nina,
    nombre, problema: e.problema, familia, las: `${art} ${cosas}`, mat: material.replace(/^(el|la) /, ""), o, uno: o === "a" ? "una" : "uno", piezas: (p) => num(lote * p / 100), $: (n) => `$${num(n)}` };
}

// ── Lo que llega del panel ──────────────────────────────────────────────────
const LETRAS = /^[\p{L}\p{M}][\p{L}\p{M}\d '’-]*$/u;
const limpia = (x: unknown, max: number) => { const s = String(x ?? "").replace(/[\p{C}<>]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max).trim(); return LETRAS.test(s) ? s : ""; };
const de = <T extends string>(x: unknown, lista: readonly { id: T }[]): T | undefined => lista.find((y) => y.id === x)?.id;
/** «Los globos» escrito a mano ya trae el artículo: se le quita. */
const sinArticulo = (s: string) => s.replace(/^(los|las|unos|unas|el|la)\s+/i, "");
/** Lee lo que escogió quien guía. Devuelve null si falta algo o lo escrito no sirve. */
export function leerEmpresa(x: unknown): Empresa | null {
  const b = (x ?? {}) as Record<string, unknown>, problema = de(b.problema, PROBLEMAS); if (!problema) return null;
  let que: Pick<Empresa, "giro" | "cosas" | "art" | "familia">, donde: Pick<Empresa, "lugar" | "donde" | "clima">;
  const g = de(b.giro, GIROS), l = de(b.lugar, LUGARES);
  if (g) que = { giro: g };
  else {
    const cosas = sinArticulo(limpia(b.cosas, 24)).toLocaleLowerCase("es-MX"), familia = de(b.familia, FAMILIAS); if (b.giro !== "otro" || cosas.length < 3 || !familia) return null;
    que = { giro: "otro", cosas, art: b.art === "las" ? "las" : "los", familia };
  }
  if (l) donde = { lugar: l };
  else { const s = limpia(b.donde, 24), clima = de(b.clima, CLIMAS); if (b.lugar !== "otro" || s.length < 2 || !clima) return null; donde = { lugar: "otro", donde: s, clima }; }
  return { ...que, ...donde, problema };
}
/** «Globos Chayo». Si no cabe, solo la primera palabra. */
export function nombreSugerido(e: Empresa): string { const m = mundoDe(e, ""), c = Mayus(m.cosas), s = `${c} Chayo`; return s.length <= 24 ? s : `${c.split(" ")[0].slice(0, 18)} Chayo`; }
/** «Globos en Oslo, Noruega» */
export function deQueEs(e: Empresa): string { const m = mundoDe(e, ""); return `${Mayus(m.cosas)} ${m.en}${m.pais && !m.en.toLowerCase().includes(m.pais.toLowerCase()) ? `, ${m.pais}` : ""}`; }
