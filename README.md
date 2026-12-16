# bca-lucas.github.io

Mi web personal: un mar en pixel art visto desde arriba en el que se pescan mis proyectos.

**→ [bca-lucas.github.io](https://bca-lucas.github.io)** · [English](https://bca-lucas.github.io/en/)

- Agua procedural en un `<canvas>` a baja resolución: dos capas de cáusticas Voronoi, zonas profundas con dithering Bayer y sombras de nubes, sobre una rampa de 8 tonos.
- Sprites dibujados a mano en código (pescador, muelle, flotador, peces), con contorno, sombreado y sombra proyectada.
- Rocas procedurales (`src/scripts/pixel.ts`): forma por armónicos, iluminación cuantizada con dithering, musgo y grietas; número, tamaño y posición cambian en cada visita.
- Iconos de señuelo en alta definición (28×28) para el menú, generados con el mismo motor de pixel art procedural.
- Caja de señuelos (boya, mosca, cucharilla, gusano, pez artificial): cada uno atrae un tipo de pez/sección; accesible con teclado (flechas, Inicio/Fin, Esc).
- Lanzamiento animado: recoger, caña atrás, latigazo, vuelo en arco con sombra y chapoteo con gotas. Clic en el agua para lanzar a ese punto.
- Vida en el agua: los peces agitan la cola, huyen del chapoteo y el más cercano acude al señuelo; sombras de gaviotas cruzan de vez en cuando; el sedal cuelga en curva y se tensa (y dobla la caña) cuando el pez tira; las fichas salen volando desde el punto donde se pesca.
- La boya trae el contacto: tras caer, pica (se hunde a tirones) y abre un `<dialog>` accesible con email (ofuscado en el HTML, botón de copiar), LinkedIn, GitHub y HackerOne.
- La mosca trae "Sobre mí": una trucha salta fuera del agua, se come la mosca y abre la ficha con foto, idiomas y qué busco.
- La cucharilla saca proyectos: cada lanzamiento un objeto distinto (cerebro, escarabajo, vinilo, ojo, botella, cofre) en orden aleatorio sin repetir, con colección guardada en `localStorage` y botón "Ver todos".
- El gusano trae "Seguridad": se hunde, suben burbujas y sale un cangrejo (un *bug*). Metodología, herramientas y enlace a HackerOne.
- El pez artificial trae "Stack": se recoge solo en zigzag y la sombra de un lucio lo embiste. Tecnologías por nivel de uso (a diario / en proyectos / lo conozco) en vez de barras de porcentaje.
- [Astro](https://astro.build), bilingüe (ES/EN) con rutas `/` y `/en/`.
- Respeta `prefers-reduced-motion`.
- Despliegue automático a GitHub Pages con GitHub Actions.

```bash
npm install
npm run dev
```

## Modo arcade

Botón «Modo arcade» arriba a la derecha. Convierte el portfolio en un juego de pesca:

- **47 especies** en 5 rarezas (14 comunes, 13 poco comunes, 11 raras, 6 épicas y 3 legendarias), más basura; la botella con mensaje trae una pista de una especie que te falta. Cada sprite se genera por código a partir de unos pocos rasgos (`src/scripts/arcade/fishart.ts`).
- Lo que pica depende de **la zona** (cerca, media distancia o lejos del muelle), de si has lanzado **junto a rocas** y del **señuelo**. Los datos están en `src/scripts/arcade/species.ts`.
- **Picada:** mordisqueos y luego un «!»; haz clic a tiempo (si haces clic antes, recoges el señuelo).
- **Pelea:** mantén pulsado para recoger y suelta cuando el pez tira, o se rompe el sedal.
- **8 señuelos** que se compran con monedas y algunos piden haber descubierto cierto número de especies. **3 mejoras** de 3 niveles: carrete, sedal y suerte.
- **Cuaderno de pesca** con siluetas, récords y pistas. El progreso se guarda en `localStorage`.
- Se puede jugar con teclado: Espacio lanza, engancha y recoge; Enter cierra la captura.

## Cielo y cebo

- **Día y noche con la hora real** del visitante: amanecer y atardecer cálidos; de noche el agua se oscurece, se enciende el farol del muelle, la luna se refleja y el plancton brilla al paso de los peces, las gotas y los chapoteos.
- **Tiempo dinámico**: despejado o lluvia (gotas y ondas en el agua, sombras de nubes y el sonido de la lluvia). Cambia solo cada pocos minutos.
- El botón del cielo (junto al del sonido) deja fijar la hora y el tiempo. Lógica y texturas en `src/scripts/sky.ts`.
- **Cebo**: el cubo del muelle da migas; al tocar el agua se echan, los peces acuden a comérselas y vienen otros nuevos. En el arcade, cebar donde cae el señuelo hace que piquen antes.
- En el arcade, el **congrio** y el **pez linterna** solo salen de noche y el **pez volador** solo cuando llueve; de noche suben las rarezas y con lluvia pican antes y salen más grandes.

## Vida en el muelle

- Una **barca de remos amarrada** que se mece y tira del cabo.
- Una **gaviota** que a veces se posa en un pilote, mira alrededor y o se va, o roba un pez del cubo, o baja a por el cebo. Si la tocas, sale volando.
- Un **cangrejo** que sale del agua, cruza la pasarela de lado (con parada y pinzas en alto) y vuelve al agua.
- Una **radio** que suelta notas; con el sonido activado suena una cancioncilla sintetizada, como por un altavoz pequeño. Se apaga y enciende tocándola.
- Detalles fijos: toalla, red con corchos, caña de repuesto, y mejillones y algas en los pilotes.

## Sin pescar

- **Ver todo sin pescar**: botón bajo la caja que abre una página larga con todas las fichas seguidas (no duplica contenido: mueve las tarjetas y las devuelve al cerrar).
- **¿Cómo está hecha?**: ficha técnica de la web, con una demo que pinta sobre el mar la franja que calcula cada worker y lo que tarda.

## Analítica

GoatCounter, sin cookies y desactivada por defecto. Para activarla, pon el código de tu cuenta en `src/config.ts` (`GOATCOUNTER`). Además de las visitas cuenta como eventos qué secciones se abren y cómo (pescando, botón o teclado), «Ver todo», el modo arcade, la demo de workers y los huevos de Pascua.

## Sonido y accesibilidad

- **Sonido opcional**, apagado por defecto (botón del altavoz). Todo se sintetiza con Web Audio en `src/scripts/sound.ts`, sin archivos: olas, carrete, chapoteos, picada, capturas y monedas. Recuerda la preferencia.
- **Teclado y lector de pantalla**: al pulsar Tab aparece un menú «Ir directamente a una sección» que abre cualquier ficha sin pescar. La caja de señuelos se maneja con flechas.
- **Reducir movimiento**: con `prefers-reduced-motion` el mar se queda quieto y elegir un señuelo abre su sección al momento.
- **Móvil**: alto con `100dvh`, márgenes para el notch, sin menú contextual ni zoom al mantener pulsado durante la pelea.

## Huevos de Pascua

Hay unos cuantos. No los voy a listar aquí.

## Rendimiento

- El agua se calcula en **varios Web Workers** (hasta 4), cada uno una franja de filas (`src/scripts/water.ts` + `water.worker.ts`); el hilo principal solo vuelca el resultado y pinta los sprites. Sin soporte de workers, se calcula en el hilo principal.
- La red de espuma se evalúa exacta en cada píxel (es lo que le da el aspecto nítido); solo el ruido lento va en una rejilla de 4×4 y las cáusticas profundas en una de 2×2, con interpolación.
- Agua y sprites a 30 fps; todo se pausa con la pestaña oculta.
- Calidad adaptativa: si el agua no llega a tiempo en un equipo lento, el píxel pasa de 4 a 5 px de pantalla.
- Imágenes en WebP con `loading="lazy"`, vídeo sin audio con `preload="none"`, y fuente precargada y limitada al subconjunto latino.
