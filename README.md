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

## Rendimiento

- El agua se calcula en un **Web Worker** (`src/scripts/water.ts` + `water.worker.ts`) y el hilo principal solo copia el buffer y pinta los sprites; si el navegador no admite workers, se calcula en el hilo principal.
- El ruido lento y el Voronoi profundo se evalúan en una rejilla de 4×4 píxeles y la espuma en una de 2×2, con interpolación bilineal; la sombra de la espuma reutiliza los valores ya calculados.
- El agua se recalcula a 10 fps, los sprites van a 24 fps, y todo se pausa con una ficha abierta o la pestaña oculta.
- Calidad adaptativa: si el agua tarda demasiado en un equipo lento, el píxel pasa de 4 a 5 px de pantalla.
- Imágenes en WebP con `loading="lazy"`, vídeo sin audio con `preload="none"`, y fuente precargada y limitada al subconjunto latino.

