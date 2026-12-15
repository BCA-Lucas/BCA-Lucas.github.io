// Mar pixel art visto desde arriba: olas procedurales cuantizadas a una paleta corta.

const PX = 6; // tamaño de cada "píxel" en pantalla

// Paleta tomada de la referencia: agua turquesa, sombra y espuma
const pack = (hex: number) => (255 << 24) | ((hex & 0xff) << 16) | (hex & 0xff00) | (hex >> 16);
const WATER = pack(0x11aec1);
const SHADE = pack(0x048d9f);
const FOAM_C = pack(0xd4f9ff);
const GLINT = pack(0xffffff);

// Ruido de valor tileable
const N = 64;
const grid = new Float32Array(N * N);
for (let i = 0; i < grid.length; i++) grid[i] = Math.random();
const smooth = (t: number) => t * t * (3 - 2 * t);
function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = smooth(x - xi), yf = smooth(y - yi);
  const x0 = ((xi % N) + N) % N, y0 = ((yi % N) + N) % N;
  const x1 = (x0 + 1) % N, y1 = (y0 + 1) % N;
  const a = grid[y0 * N + x0], b = grid[y0 * N + x1];
  const c = grid[y1 * N + x0], d = grid[y1 * N + x1];
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}
const hash = (x: number, y: number, s: number) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

export function startSea(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, img: ImageData, buf: Uint32Array;

  function resize() {
    W = Math.ceil(innerWidth / PX);
    H = Math.ceil(innerHeight / PX);
    canvas.width = W;
    canvas.height = H;
    img = ctx.createImageData(W, H);
    buf = new Uint32Array(img.data.buffer);
  }
  resize();
  addEventListener('resize', resize);

  // Voronoi animado: devuelve F2 - F1 (distancia al borde entre celdas)
  const CELL = 24;
  function edge(x: number, y: number, t: number) {
    // ondulación suave para que la red de espuma no sea rígida
    const wx = x + (noise(x * 0.06, y * 0.06 + t * 0.25) - 0.5) * 9;
    const wy = y + (noise(x * 0.06 + 17, y * 0.06 - t * 0.25) - 0.5) * 9 - t * 1.2; // deriva lenta
    const gx = Math.floor(wx / CELL), gy = Math.floor(wy / CELL);
    let f1 = 1e9, f2 = 1e9;
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const cx = gx + i, cy = gy + j;
        const h1 = hash(cx, cy, 1), h2 = hash(cx, cy, 2), h3 = hash(cx, cy, 3);
        const px = (cx + 0.5 + 0.32 * Math.sin(t * (0.4 + h3 * 0.4) + h1 * 6.283)) * CELL;
        const py = (cy + 0.5 + 0.32 * Math.cos(t * (0.4 + h1 * 0.4) + h2 * 6.283)) * CELL;
        const dx = wx - px, dy = wy - py;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
    }
    return f2 - f1;
  }

  function water(t: number) {
    const tick = Math.floor(t * 3);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const e = edge(x, y, t);
        // grosor de espuma irregular, como en la referencia
        const fw = 1.4 + noise(x * 0.09 + 40, y * 0.09 + t * 0.2) * 2.6;
        let c = WATER;
        if (e < fw) {
          c = hash(x, y, tick) < 0.03 ? GLINT : FOAM_C;
        } else if (e < fw + 1.8) {
          c = hash(x, y, tick) < 0.28 ? FOAM_C : WATER;
        } else {
          // sombra bajo la espuma: solo en el lado de arriba de cada celda
          const s = edge(x - 1, y - 3, t);
          if (s < fw - 0.6) c = SHADE;
          else if (s < fw + 0.8 && hash(x, y, tick + 7) < 0.4) c = SHADE;
        }
        buf[y * W + x] = c;
      }
    }
  }

  function rect(x: number, y: number, w: number, h: number, c: string) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function dock(t: number) {
    const dw = 22, dx = Math.floor(W / 2 - dw / 2), top = H - 40;
    // sombra del muelle en el agua
    rect(dx + 2, top + 2, dw, 40, 'rgba(2,90,102,0.55)');
    // postes
    for (const px of [dx - 1, dx + dw - 2]) for (let py = top + 4; py < H; py += 12) rect(px, py, 3, 3, '#3b2414');
    // tablones
    for (let py = top; py < H; py += 3) {
      rect(dx, py, dw, 2, py % 6 === 0 ? '#9c6b3f' : '#8a5c34');
      rect(dx, py + 2, dw, 1, '#5e3b1f');
    }
    // pescador (visto desde arriba)
    const fx = Math.floor(W / 2) - 3, fy = top + 6;
    rect(fx, fy, 6, 6, '#2d3e66'); // cuerpo
    rect(fx + 1, fy - 3, 4, 4, '#e7b48a'); // cabeza
    rect(fx + 1, fy - 3, 4, 2, '#3a2a1e'); // pelo
    // caña
    const tipX = fx + 3 + 10, tipY = fy - 16;
    ctx.strokeStyle = '#d9c39a';
    line(fx + 4, fy + 1, tipX, tipY);
    // sedal y flotador
    const bx = tipX + 14 + Math.sin(t * 0.7) * 1.5;
    const by = tipY - 30 + Math.sin(t * 1.6) * 1.2;
    ctx.strokeStyle = '#03606d';
    line(tipX, tipY, bx, by);
    rect(bx - 1, by - 1, 3, 3, '#f5f1e8');
    rect(bx - 1, by - 1, 3, 1, '#e5484d');
    // onda alrededor del flotador
    const r = 3 + ((t * 2) % 4);
    ctx.strokeStyle = `rgba(3,96,109,${0.6 - ((t * 2) % 4) / 7})`;
    ctx.strokeRect(Math.round(bx - r), Math.round(by - r * 0.6), Math.round(r * 2 + 1), Math.round(r * 1.2 + 1));
  }

  // línea pixelada (Bresenham)
  function line(x0: number, y0: number, x1: number, y1: number) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    ctx.fillStyle = ctx.strokeStyle as string;
    for (;;) {
      ctx.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  let last = 0;
  function frame(ms: number) {
    const t = reduced ? 0 : ms / 1000;
    if (ms - last > 1000 / 24) { // 24 fps: estética de juego antiguo y poco consumo
      last = ms;
      water(t);
      ctx.putImageData(img, 0, 0);
      dock(t);
    }
    if (!reduced) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
