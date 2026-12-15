// Pixel art procedural: una rejilla de colores, iluminación cuantizada a rampas cortas y contorno automático.
// Sirve para las rocas (generadas en cada visita) y para los señuelos en alta definición del menú.

export type Sprite = { w: number; h: number; c: HTMLCanvasElement };

export type Grid = { w: number; h: number; px: (string | null)[] };
export const grid = (w: number, h: number): Grid => ({ w, h, px: new Array(w * h).fill(null) });
export const inside = (g: Grid, x: number, y: number) => x >= 0 && y >= 0 && x < g.w && y < g.h;
export const set = (g: Grid, x: number, y: number, c: string) => { x = Math.round(x); y = Math.round(y); if (inside(g, x, y)) g.px[y * g.w + x] = c; };
export const get = (g: Grid, x: number, y: number) => (inside(g, x, y) ? g.px[y * g.w + x] : null);

/** Contorno de 1 px alrededor de todo lo pintado (sin diagonales, como el pixel art clásico). */
export function outline(g: Grid, color: string) {
  const add: number[] = [];
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    if (get(g, x, y)) continue;
    if (get(g, x - 1, y) || get(g, x + 1, y) || get(g, x, y - 1) || get(g, x, y + 1)) add.push(y * g.w + x);
  }
  for (const i of add) g.px[i] = color;
}

export function toSprite(g: Grid): Sprite {
  const c = document.createElement('canvas');
  c.width = g.w; c.height = g.h;
  const ctx = c.getContext('2d')!;
  g.px.forEach((col, i) => { if (col) { ctx.fillStyle = col; ctx.fillRect(i % g.w, Math.floor(i / g.w), 1, 1); } });
  return { w: g.w, h: g.h, c };
}

// Luz desde arriba a la izquierda, algo de frente
const LX = -0.55, LY = -0.65, LZ = 0.52;
/** Elige un tono de una rampa (oscuro → claro) según la normal; el dither suaviza los saltos. */
export function lit(ramp: string[], nx: number, ny: number, nz: number, x: number, y: number) {
  const d = Math.max(0, nx * LX + ny * LY + nz * LZ);
  const bz = (((x & 1) * 2 + (y & 1)) * 0.25 - 0.375) * 0.12; // dither 2×2 muy suave
  const i = Math.min(ramp.length - 1, Math.max(0, Math.floor((d + bz) * ramp.length)));
  return ramp[i];
}

// Ruido barato determinista
export const h2 = (x: number, y: number, s: number) => {
  let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
export function vnoise(x: number, y: number, s: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h2(xi, yi, s), b = h2(xi + 1, yi, s), c = h2(xi, yi + 1, s), d = h2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// ── Rocas ────────────────────────────────────────────────────────────────
const STONE = ['#33403f', '#4c5a5a', '#6a7a78', '#8d9d99', '#b3c1bb'];
const MOSS = ['#2f5a33', '#447a42', '#5f9a52', '#86bd6a'];

/** Roca irregular con volumen, musgo en la cara iluminada y alguna grieta. */
export function makeRock(seed: number, radius: number): Sprite {
  const pad = 2, size = Math.ceil(radius * 2.4) + pad * 2;
  const g = grid(size, size);
  const cx = size / 2, cy = size / 2;
  // contorno irregular: suma de armónicos con fases aleatorias
  const ph = [h2(seed, 1, 7), h2(seed, 2, 7), h2(seed, 3, 7)].map((v) => v * 6.283);
  const amp = [0.16, 0.1, 0.06];
  const stretch = 1.0 + h2(seed, 4, 7) * 0.45; // más anchas que altas, unas más que otras
  const rAt = (a: number) => radius * (1 + amp[0] * Math.sin(2 * a + ph[0]) + amp[1] * Math.sin(3 * a + ph[1]) + amp[2] * Math.sin(5 * a + ph[2]));
  const mossy = h2(seed, 5, 7) > 0.3;

  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (x + 0.5 - cx) / stretch, dy = (y + 0.5 - cy) * 1.2;
    const a = Math.atan2(dy, dx), r = rAt(a), d = Math.hypot(dx, dy) / r;
    if (d > 1) continue;
    // cúpula achatada con bultos: la normal sale del gradiente de la altura
    const bump = (vnoise(x * 0.45, y * 0.45, seed) - 0.5) * 0.5;
    const nz0 = Math.sqrt(Math.max(0, 1 - d * d)) * 0.8 + bump * 0.3;
    let nx = (dx / r) * 0.9 + (vnoise(x * 0.5 + 9, y * 0.5, seed) - 0.5) * 0.5;
    let ny = (dy / r) * 0.9 + (vnoise(x * 0.5, y * 0.5 + 9, seed) - 0.5) * 0.5;
    let nz = nz0 + 0.15;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    let c = lit(STONE, nx, ny, nz, x, y);
    // musgo arriba y en lo plano
    if (mossy && ny < 0.1 && vnoise(x * 0.35, y * 0.35, seed + 3) > 0.56 && d < 0.92) c = lit(MOSS, nx, ny, nz, x, y);
    // borde mojado: la franja más baja se oscurece
    if (d > 0.9 && dy > radius * 0.3) c = STONE[0];
    set(g, x, y, c);
  }
  // grietas: un par de trazos cortos oscuros
  for (let k = 0; k < 2; k++) {
    let x = cx + (h2(seed, 10 + k, 3) - 0.5) * radius, y = cy + (h2(seed, 20 + k, 3) - 0.5) * radius;
    const a = h2(seed, 30 + k, 3) * 6.283;
    for (let i = 0; i < radius * 0.7; i++) {
      if (get(g, Math.round(x), Math.round(y))) set(g, x, y, STONE[0]);
      x += Math.cos(a + Math.sin(i) * 0.6); y += Math.sin(a + Math.sin(i) * 0.6);
    }
  }
  outline(g, '#1c2626');
  return toSprite(g);
}

// ── Señuelos en alta definición (para el menú) ───────────────────────────
const S = 28;
const OUT = '#1d1410';
const HOOK = ['#5e666e', '#8a9096', '#c0c6cc', '#eef2f5'];

export function disc(g: Grid, cx: number, cy: number, r: number, ramp: (x: number, y: number) => string[] | null) {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const nx = (x + 0.5 - cx) / r, ny = (y + 0.5 - cy) / r, q = nx * nx + ny * ny;
    if (q > 1) continue;
    const rp = ramp(x, y);
    if (rp) set(g, x, y, lit(rp, nx, ny, Math.sqrt(1 - q), x, y));
  }
}
export function ellipse(g: Grid, cx: number, cy: number, rx: number, ry: number, ramp: (x: number, y: number, nx: number, ny: number) => string[] | null) {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, q = nx * nx + ny * ny;
    if (q > 1) continue;
    const rp = ramp(x, y, nx, ny);
    if (rp) set(g, x, y, lit(rp, nx * 0.8, ny * 0.8, Math.sqrt(1 - q), x, y));
  }
}
export function seg(g: Grid, x0: number, y0: number, x1: number, y1: number, c: string) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
  for (let i = 0; i <= n; i++) set(g, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
}
/** Anzuelo: caña recta, curva en J y punta. */
function hook(g: Grid, x: number, y: number, len: number, dir = 1) {
  seg(g, x, y, x, y + len, HOOK[2]);
  for (let a = 0; a <= Math.PI; a += 0.15) set(g, x + dir * (2.5 - Math.cos(a) * 2.5), y + len + Math.sin(a) * 3, a < 1.6 ? HOOK[1] : HOOK[2]);
  seg(g, x + dir * 5, y + len, x + dir * 5, y + len - 3, HOOK[3]);
  set(g, x + dir * 4, y + len - 2, HOOK[2]); // muerte (barb)
}
/** Anzuelo triple visto de lado. */
function treble(g: Grid, x: number, y: number) {
  set(g, x, y, HOOK[1]); set(g, x - 1, y + 1, HOOK[1]); set(g, x + 1, y + 1, HOOK[1]); set(g, x, y + 2, HOOK[1]); // anilla
  seg(g, x, y + 3, x, y + 6, HOOK[2]);
  for (const d of [-1, 1]) { set(g, x + d, y + 7, HOOK[2]); set(g, x + 2 * d, y + 6, HOOK[3]); set(g, x + 2 * d, y + 5, HOOK[3]); }
  set(g, x, y + 7, HOOK[1]);
}

export const LURE_ICONS: Record<string, () => Sprite> = {
  boya() {
    const g = grid(S, S);
    const RED = ['#7a161b', '#b42a31', '#e5484d', '#ff7f73', '#ffc3b8'];
    const WHITE = ['#8f989f', '#c7ced3', '#eceae3', '#fbfaf5', '#ffffff'];
    seg(g, 14, 2, 14, 7, '#e8b33a'); set(g, 14, 2, '#ffd166'); set(g, 14, 3, '#ffd166'); // antena
    disc(g, 14, 15, 8.5, (_x, y) => (y < 14 ? RED : y > 15 ? WHITE : null));
    for (let x = 6; x <= 22; x++) { if (get(g, x, 13) || get(g, x, 16)) { set(g, x, 14, '#2b2b2b'); set(g, x, 15, '#3d3d3d'); } }
    seg(g, 14, 24, 14, 25, HOOK[2]); set(g, 13, 26, HOOK[1]); set(g, 15, 26, HOOK[1]); set(g, 14, 27, HOOK[1]); // anilla
    outline(g, OUT);
    return toSprite(g);
  },
  mosca() {
    const g = grid(S, S);
    const WING = ['#9fb0bb', '#c6d3db', '#e3ecf1', '#ffffff'];
    const BODY = ['#3a2416', '#6b4429', '#9a6a3e', '#c99a5a'];
    // alas hacia arriba
    ellipse(g, 15, 9, 2.6, 6, () => WING);
    ellipse(g, 19, 10, 2.4, 5.5, () => WING);
    // cola
    for (let i = 0; i < 3; i++) seg(g, 9, 17 - i * 0.6, 3, 14 - i * 1.4, i === 1 ? '#c99a5a' : '#8a5c34');
    // cuerpo con anillado dorado
    for (let x = 8; x <= 18; x++) for (let y = 15; y <= 18; y++) {
      const ny = (y - 16.5) / 2;
      set(g, x, y, x % 3 === 0 ? '#e8b33a' : lit(BODY, 0, ny, Math.sqrt(Math.max(0, 1 - ny * ny)), x, y));
    }
    // hackle: fibras alrededor de la cabeza
    for (let a = 0; a < 6.283; a += 0.42) seg(g, 20, 16.5, 20 + Math.cos(a) * 5, 16.5 + Math.sin(a) * 5, a % 0.84 < 0.42 ? '#c76a2e' : '#e8a04a');
    set(g, 20, 16, '#3a2416'); set(g, 21, 16, '#3a2416'); set(g, 20, 17, '#3a2416'); set(g, 21, 17, '#3a2416');
    // anzuelo bajo el cuerpo
    seg(g, 8, 19, 22, 19, HOOK[2]); set(g, 23, 18, HOOK[2]); set(g, 24, 18, HOOK[1]); set(g, 24, 19, HOOK[1]); // ojo del anzuelo
    for (let a = 0; a <= Math.PI; a += 0.15) set(g, 8 - Math.sin(a) * 3.5, 22.5 - Math.cos(a) * 3.5, HOOK[1]);
    seg(g, 8, 26, 11, 26, HOOK[2]); seg(g, 11, 26, 11, 23, HOOK[3]);
    outline(g, OUT);
    return toSprite(g);
  },
  cucharilla() {
    const g = grid(S, S);
    const GOLD = ['#6e4a10', '#a8761f', '#d9a32e', '#f2cb5c', '#fff4b8'];
    // anilla y eslabón
    for (let a = 0; a < 6.283; a += 0.3) set(g, 14 + Math.cos(a) * 2, 3 + Math.sin(a) * 2, HOOK[2]);
    seg(g, 14, 5, 14, 6, HOOK[1]);
    // pala: elipse metálica con nervio central
    ellipse(g, 14, 13, 5.5, 7.5, () => GOLD);
    for (let y = 8; y <= 18; y++) if (get(g, 14, y)) set(g, 13, y, '#fff4b8');
    disc(g, 14, 14, 1.8, () => ['#7a161b', '#c9343a', '#ff6b6b', '#ffb3a8']); // punto rojo
    treble(g, 14, 20);
    outline(g, OUT);
    return toSprite(g);
  },
  gusano() {
    const g = grid(S, S);
    const PINK = ['#8a2f4a', '#c7577a', '#e77fa0', '#f7a8c0', '#ffd6e2'];
    // tubo blando que ondula: espina en S con grosor decreciente
    const pts: [number, number][] = [];
    for (let i = 0; i <= 60; i++) { const t = i / 60; pts.push([4 + t * 20, 8 + t * 12 + Math.sin(t * 6.283 * 1.1) * 4]); }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let best = 1e9, bi = 0;
      pts.forEach(([px, py], i) => { const d = (x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2; if (d < best) { best = d; bi = i; } });
      const t = bi / 60, rad = 2.6 - t * 1.5;
      const d = Math.sqrt(best);
      if (d > rad) continue;
      const [ax, ay] = pts[Math.max(0, bi - 1)], [bx, by] = pts[Math.min(60, bi + 1)];
      let tx = bx - ax, ty = by - ay; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      const side = ((x + 0.5 - pts[bi][0]) * -ty + (y + 0.5 - pts[bi][1]) * tx) / rad; // -1..1 a través del tubo
      let c = lit(PINK, -ty * side, tx * side, Math.sqrt(Math.max(0, 1 - side * side)), x, y);
      if (bi % 6 === 0) c = PINK[Math.max(0, PINK.indexOf(c) - 1)]; // anillos
      if (t > 0.18 && t < 0.28) c = lit(['#7a2a40', '#b4486a', '#d8698c', '#ee90ad'], -ty * side, tx * side, 0.8, x, y); // clitelo
      set(g, x, y, c);
    }
    // anzuelo saliendo de la cabeza
    hook(g, 4, 4, 2, 1);
    outline(g, OUT);
    return toSprite(g);
  },
  pez() {
    const g = grid(S, S);
    const BACK = ['#1d4a2c', '#2f7a46', '#46a35e', '#6fc97f'];
    const BELLY = ['#b8a868', '#e0d498', '#f5edc4', '#fffbe6'];
    // babero transparente delante
    for (let y = 13; y <= 18; y++) for (let x = 1; x <= 5 - (y - 13) * 0.5; x++) set(g, x, y, y === 13 ? '#e6f4f8' : '#bfdde6');
    // cuerpo: lomo verde con escamas, vientre crema
    ellipse(g, 14, 12, 10, 5.5, (x, y, _nx, ny) => {
      if (ny > 0.25) return BELLY;
      if (ny < 0.1 && (x + y * 2) % 4 === 0 && ny > -0.8) return ['#123a20', '#1d4a2c', '#2f7a46', '#46a35e'];
      return BACK;
    });
    // franja lateral
    for (let x = 6; x <= 21; x++) if (get(g, x, 13)) set(g, x, 13, '#c9e86a');
    // cola
    for (let y = 8; y <= 16; y++) { const w = 2 + Math.abs(y - 12) * 0.4; for (let x = 23; x < 23 + w; x++) set(g, x, y, y < 12 ? '#2f7a46' : '#46a35e'); }
    // ojo
    disc(g, 8, 11, 2.2, () => ['#d9dcd2', '#f2f2ea', '#ffffff', '#ffffff']);
    set(g, 8, 11, '#111'); set(g, 9, 11, '#111'); set(g, 8, 12, '#111'); set(g, 9, 12, '#111'); set(g, 8, 11, '#111');
    set(g, 7, 10, '#ffffff');
    treble(g, 11, 17);
    treble(g, 19, 17);
    outline(g, OUT);
    return toSprite(g);
  },
};

// Señuelos que solo existen en el modo arcade
Object.assign(LURE_ICONS, {
  jig() {
    const g = grid(S, S);
    const HEAD = ['#5a1a6e', '#8a2fa8', '#b85bd6', '#e0a3f0', '#fbe4ff'];
    // cabeza de plomo redonda con ojo
    disc(g, 9, 10, 5, () => HEAD);
    disc(g, 8, 9, 1.8, () => ['#c9b400', '#f2dc3a', '#fff27a', '#ffffff']);
    set(g, 8, 9, '#111'); set(g, 9, 9, '#111');
    // anilla arriba
    for (let a = 0; a < 6.283; a += 0.4) set(g, 9 + Math.cos(a) * 1.6, 3 + Math.sin(a) * 1.6, HOOK[2]);
    // faldón de vinilo: tiras que se abren hacia atrás
    const SK = ['#2a7a3a', '#46b85a', '#ffd166', '#46b85a', '#e5484d', '#46b85a'];
    for (let k = 0; k < 6; k++) {
      const a = -0.35 + k * 0.14;
      for (let i = 0; i < 14; i++) set(g, 13 + i * Math.cos(a), 10 + i * Math.sin(a) + Math.sin(i * 0.6 + k) * 0.8, SK[k]);
    }
    // anzuelo que sale por debajo
    seg(g, 12, 13, 12, 20, HOOK[2]);
    for (let a = 0; a <= Math.PI; a += 0.15) set(g, 12 + (2.5 - Math.cos(a) * 2.5), 20 + Math.sin(a) * 3, a < 1.6 ? HOOK[1] : HOOK[2]);
    seg(g, 17, 20, 17, 17, HOOK[3]);
    outline(g, OUT);
    return toSprite(g);
  },
  calamar() {
    const g = grid(S, S);
    const BODY = ['#8a2a1c', '#c94a30', '#f07a4a', '#ffb08a', '#ffe0cc'];
    // manto con aletas, apuntando arriba
    ellipse(g, 14, 9, 4.5, 7, () => BODY);
    for (let y = 2; y <= 7; y++) { const w = (7 - y) * 0.6 + 1; for (let d = 1; d <= w; d++) { set(g, 9.5 - d + 1, y + 2, '#e5603a'); set(g, 18.5 + d - 1, y + 2, '#e5603a'); } }
    // puntos de cromatóforos
    for (const [x, y] of [[13, 6], [15, 9], [12, 11], [16, 12], [14, 3]]) set(g, x, y, '#7a1f14');
    // ojos
    for (const x of [11, 17]) { disc(g, x, 16, 1.6, () => ['#e8e8e8', '#ffffff', '#ffffff', '#ffffff']); set(g, x, 16, '#111'); }
    // tentáculos
    for (let k = 0; k < 6; k++) {
      const bx = 10 + k * 1.6;
      for (let i = 0; i < 8; i++) set(g, bx + Math.sin(i * 0.7 + k) * 0.9, 18 + i, i > 5 ? '#ffb08a' : '#f07a4a');
    }
    // corona de anzuelos
    for (const d of [-2, 0, 2]) { set(g, 14 + d, 26, HOOK[2]); set(g, 14 + d, 27, HOOK[3]); }
    outline(g, OUT);
    return toSprite(g);
  },
  dorado() {
    const g = grid(S, S);
    const GOLD = ['#6e4a10', '#b07a14', '#e8b33a', '#ffe07a', '#fffbe0'];
    for (let a = 0; a < 6.283; a += 0.3) set(g, 14 + Math.cos(a) * 2, 3 + Math.sin(a) * 2, HOOK[2]);
    seg(g, 14, 5, 14, 6, HOOK[1]);
    // pala con forma de pez dorado
    ellipse(g, 14, 14, 6.5, 8, () => GOLD);
    for (let y = 8; y <= 20; y++) if (get(g, 14, y)) set(g, 12, y, '#fffbe0');
    // gemas
    disc(g, 14, 11, 1.6, () => ['#0e5a7a', '#1f8fbf', '#5fd3df', '#d4f9ff']);
    disc(g, 14, 16, 1.6, () => ['#7a161b', '#c9343a', '#ff6b6b', '#ffd6cf']);
    treble(g, 14, 21);
    outline(g, OUT);
    // destellos alrededor
    for (const [x, y] of [[4, 6], [24, 9], [5, 20], [23, 22]]) { set(g, x, y, '#ffffff'); set(g, x - 1, y, '#ffe07a'); set(g, x + 1, y, '#ffe07a'); set(g, x, y - 1, '#ffe07a'); set(g, x, y + 1, '#ffe07a'); }
    return toSprite(g);
  },
});

const cache = new Map<string, Sprite>();
/** Pinta el icono HD de un señuelo en un canvas de la interfaz (escalar con CSS pixelado). */
export function paintLureHD(target: HTMLCanvasElement, id: string) {
  if (!cache.has(id)) cache.set(id, LURE_ICONS[id]());
  const s = cache.get(id)!;
  target.width = S; target.height = S;
  const g = target.getContext('2d')!;
  g.clearRect(0, 0, S, S);
  g.drawImage(s.c, 0, 0);
}
