---
titulo: "MiroFish: qué es, cómo funciona y cómo instalarlo paso a paso"
descripcion: "MiroFish simula cómo reaccionaría un grupo de personas a tu idea antes de lanzarla. Es gratis y de código abierto: cómo funciona, cómo instalarlo y qué cuidar."
fecha: 2026-12-22
tipo: articulo
tema: inteligencia-artificial
palabra_clave: "MiroFish"
modelo: muse
claves: ["mirofish", "miro fish", "clientes falsos", "clientes simulados", "simular clientes"]
pasos:
  - "Escribe una página con tu idea, el precio y de 5 a 10 tipos de cliente: quiénes son, qué les importa y qué les preocupa. Eso alimenta la simulación."
  - "Instálalo en una computadora tuya con la guía de la nota y haz la primera prueba corta: un documento breve y unas 30 rondas."
  - "Toma las tres objeciones que más se repitan y pregúntaselas a cinco clientes reales antes de gastar en el lanzamiento."
fuentes:
  - titulo: "Repositorio oficial de MiroFish"
    url: https://github.com/666ghj/MiroFish
  - titulo: "Preguntas frecuentes de los autores de MiroFish"
    url: https://github.com/666ghj/MiroFish/issues/726
  - titulo: "OASIS, el motor de simulación que usa MiroFish"
    url: https://github.com/camel-ai/oasis
estado: publicado
---

MiroFish es un programa gratuito y de código abierto que simula cómo reaccionaría un grupo de personas a una idea. Le das un documento con tu producto, anuncio o propuesta; crea personajes con inteligencia artificial, los pone a discutir en redes sociales simuladas y te entrega un informe con lo que opinaron.

Sirve para encontrar objeciones antes de gastar. No sirve para saber cuánto vas a vender, y sus propios autores lo advierten.

## Cómo funciona

El proceso tiene cinco etapas, que verás en la pantalla en este orden:

1. **Arma un mapa.** Lee tu documento y saca de ahí las personas, los grupos, las empresas y cómo se relacionan.
2. **Crea los personajes.** Cada persona o grupo que encontró recibe una personalidad, intereses y memoria.
3. **Simula.** Los personajes publican, comentan, dan me gusta o se quedan callados en dos redes parecidas a Twitter y Reddit, durante varias rondas.
4. **Escribe el informe.** Un agente revisa lo que pasó y resume las reacciones.
5. **Te deja preguntar.** Puedes platicar con el autor del informe o con cualquiera de los personajes.

Hay un detalle que cambia el resultado: los personajes salen de tu documento. El proyecto habla de miles de agentes, pero si subes un anuncio de tres renglones tendrás muy pocos. Por eso conviene describir a tus clientes, no solo tu producto.

## Qué escribir en el documento

Imagina que tienes una cafetería y quieres ofrecer una suscripción mensual. Una página así funciona mejor que un folleto:

- **La idea:** qué ofreces, cuánto cuesta y qué incluye.
- **Los clientes:** la oficinista que pasa diario, el estudiante que cuida cada peso, la señora que va los domingos, el gerente que compra para su equipo.
- **Lo que les preocupa:** si cabe en su presupuesto, si podrán cancelar, si de verdad van a ir tantas veces.
- **La competencia:** la cadena de la esquina y el café de la oficina.

Y la pregunta, concreta: «¿Qué objeciones ponen a la suscripción de 499 pesos y qué grupo la rechaza primero?».

Acepta archivos PDF, MD y TXT. Un PDF escaneado no sirve, porque el programa no lee texto dentro de imágenes.

## Qué necesitas antes de instalarlo

El programa es gratis, pero trabaja con dos servicios externos que piden cuenta propia:

| Qué | Para qué | Costo |
| --- | --- | --- |
| Clave de API de un modelo de IA | Dar voz a los personajes y escribir el informe | Se paga por uso |
| Clave de Zep Cloud | Guardar el mapa y la memoria | Tiene cuota gratis al mes, suficiente para pruebas sencillas según el proyecto |
| Git, Node.js 18 o más, Python 3.11 o 3.12 y uv | Descargar y correr el programa | Gratis |

Dos aclaraciones. Una suscripción a ChatGPT no funciona como clave de API: son cuentas distintas. Y Python 3.13 todavía no es compatible.

## Cómo instalarlo paso a paso

Abre la terminal (en Windows, PowerShell) y sigue este orden.

**1. Descarga el programa** del repositorio oficial y entra a su carpeta:

```
git clone https://github.com/666ghj/MiroFish.git
cd MiroFish
```

**2. Crea tu archivo de configuración:**

```
cp .env.example .env
```

**3. Abre el archivo `.env`** con un editor de texto y llena estas cuatro líneas. La dirección y el nombre del modelo te los da tu proveedor de IA, que debe ser compatible con el formato de OpenAI:

```
LLM_API_KEY=tu_clave
LLM_BASE_URL=direccion_de_tu_proveedor
LLM_MODEL_NAME=nombre_del_modelo
ZEP_API_KEY=tu_clave_de_zep
```

Borra las tres líneas que empiezan con `LLM_BOOST`: son opcionales y no deben quedarse con el texto de ejemplo.

**4. Instala lo que falta.** Tarda unos minutos:

```
npm run setup:all
```

**5. Enciéndelo:**

```
npm run dev
```

**6. Abre `http://localhost:3000`** en tu navegador. Empieza en chino: cambia el idioma a inglés en la propia página. Los autores solo garantizan esos dos idiomas, así que pide en tu pregunta que el informe salga en español y revisa que lo respete.

También existe una versión para Docker. Los autores recomiendan la instalación de arriba, que además trae correcciones de seguridad posteriores a la última versión numerada.

## Cuánto cuesta cada prueba

La pantalla de inicio menciona un promedio de 5 dólares por simulación. Los autores aclaran en sus preguntas frecuentes que no hay una cifra fija: depende del largo del documento, los personajes, las rondas y el modelo que elijas.

Para la primera vez, ellos sugieren un texto corto y unas 30 rondas. Pon además un límite de gasto en la cuenta de tu proveedor de IA y revisa cuánto consumió antes de hacer una prueba más grande.

## Cuatro cuidados importantes

- **Hay sitios que no son oficiales.** Los autores dicen que no venden planes, membresías ni cuentas, y que mirofish.my, mirofish.homes y mirofish.co.in no tienen relación con ellos. Lo oficial es el repositorio de GitHub y mirofish.ai.
- **Úsalo solo en tu computadora y en una red de confianza.** El programa no pide contraseña: quien llegue a él por la red puede ver o borrar tus proyectos. No lo pongas en un servidor público ni lo uses en el wifi de un café.
- **No subas datos de clientes.** Lo que escribas viaja a tu proveedor de IA y a Zep. Describe tipos de cliente, sin nombres, teléfonos ni contratos.
- **Cuida tus claves.** El archivo `.env` funciona como una tarjeta de crédito: no lo mandes ni le tomes captura.

## Qué tanto creerle

Los autores piden tratar el resultado como una hipótesis, no como un hecho: el informe no trae un nivel de confianza calibrado y cambia de una corrida a otra. Los personajes son un modelo de IA imaginando clientes, no clientes.

Úsalo para llegar mejor preparado a la conversación real. Si en tres corridas sale la misma objeción, ya sabes qué preguntarles a tus clientes. Si dice que todos comprarían, desconfía. Sobre cuándo vale la pena usar esta tecnología, lee [cuándo usar inteligencia artificial y cuándo software tradicional](/articulos/cuando-usar-inteligencia-artificial-y-cuando-software-tradicional).

Esta guía sigue las instrucciones oficiales revisadas el 21 de diciembre de 2026. El proyecto cambia seguido: si un comando falla, compara con la página del repositorio.
