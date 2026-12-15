// Mar pixel art visto desde arriba: olas procedurales cuantizadas a una paleta corta.

const PX = 4; // tamaño de cada "píxel" en pantalla

const PALETTE = [
  [0x0b, 0x1e, 0x3f], // profundo
  [0x10, 0x2c, 0x5a],
  [0x16, 0x3d, 0x78],
  [0x1f, 0x52, 0x94],
  [0x2b, 0x6a, 0xad],
  [0x4a, 0x8c, 0xc7], // cresta
];
const FOAM = [0xd8, 0xf0, 0xff];

const pack = ([r, g, b]: number[]) => (255 << 24) | (b << 16) | (g << 8) | r;
const COLORS = PALETTE.map(pack);
const FOAM_C = pack(FOAM);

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

  function water(t: number) {
    for (let y = 0; y < H; y++) {
      const depth = y / H; // más claro hacia la orilla (abajo)
      for (let x = 0; x < W; x++) {
        // fondo: manchas lentas de profundidad
        const n = noise(x * 0.035 + t * 0.05, y * 0.035 - t * 0.03);
        let i = Math.floor(n * 2.2 + depth * 1.6);
        // olas: crestas que avanzan hacia la orilla, deformadas por el ruido
        const warp = noise(x * 0.05 - t * 0.1, y * 0.05) * 4;
        const w = Math.sin(y * 0.32 + x * 0.06 + warp - t * 1.8);
        if (w > 0.82) i += 1;
        if (w > 0.975 && noise(x * 0.12, y * 0.12 + t * 0.4) > 0.6) {
          buf[y * W + x] = FOAM_C;
          continue;
        }
        if (w < -0.6) i -= 1; // valle de la ola, algo más oscuro
        if (i >= 3 && hash(x, y, Math.floor(t * 2)) < 0.002) {
          buf[y * W + x] = FOAM_C;
          continue;
        }
        if (i < 0) i = 0;
        if (i >= COLORS.length) i = COLORS.length - 1;
        buf[y * W + x] = COLORS[i];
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
    rect(dx + 2, top + 2, dw, 40, 'rgba(5,15,35,0.45)');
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
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    line(tipX, tipY, bx, by);
    rect(bx - 1, by - 1, 3, 3, '#f5f1e8');
    rect(bx - 1, by - 1, 3, 1, '#e5484d');
    // onda alrededor del flotador
    const r = 3 + ((t * 2) % 4);
    ctx.strokeStyle = `rgba(216,240,255,${0.5 - ((t * 2) % 4) / 8})`;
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
