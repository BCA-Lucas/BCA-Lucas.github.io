import { makeRock } from './pixel';

// Mar pixel art visto desde arriba.
// Agua: dos capas de cáusticas Voronoi + zonas profundas con dithering Bayer + sombras de nubes.
// Encima: rocas, peces, muelle, pescador, caña y flotador, todos como sprites dibujados a mano.

const PX = 4; // tamaño de cada "píxel" en pantalla

// ── Paleta ────────────────────────────────────────────────────────────────
const hex = (h: number) => (255 << 24) | ((h & 0xff) << 16) | (h & 0xff00) | (h >> 16);
// rampa del agua, de lo más profundo a la espuma
const RAMP = [0x04415a, 0x05607a, 0x067a8f, 0x048d9f, 0x11aec1, 0x5fd3df, 0xd4f9ff, 0xffffff].map(hex);
const BASE = 4; // agua normal (#11aec1, el color de la referencia)
const FOAM = 6;
const GLINT = 7;

// Matriz Bayer 4×4 para degradados tramados
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bayer = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];

// ── Ruido ─────────────────────────────────────────────────────────────────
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

// ── Sprites ───────────────────────────────────────────────────────────────
type Sprite = { w: number; h: number; c: HTMLCanvasElement };
function sprite(rows: string[], pal: Record<string, string>): Sprite {
  const h = rows.length, w = rows[0].length;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); }
  }));
  return { w, h, c };
}
function silhouette(s: Sprite, color: string): Sprite {
  const c = document.createElement('canvas');
  c.width = s.w; c.height = s.h;
  const g = c.getContext('2d')!;
  g.drawImage(s.c, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, s.w, s.h);
  return { w: s.w, h: s.h, c };
}

const OUT = '#1d1410';
// Pescador visto desde arriba, mirando al mar (arriba), sombrero de paja y brazo derecho con la caña
const FISHER = sprite([
  '.....oooooo.......',
  '...oohhhhhhoo.....',
  '..ohhhhhhhhhho....',
  '.ohhhbbbbbbhhho...',
  '.ohhbHHllHHbhho...',
  '.ohhbHlllHHbhho.ok',
  '.ohhbHHHHHHbhhookk',
  '.ohhhbbbbbbhhhoskk',
  '..ohhhhhhhhhhoss o',
  '..ooHhhhhhhHoosso.',
  '.osSoooooooooSsso.',
  'ossssswwssssssSo..',
  'oSssssswsssssSSo..',
  'oSSsssssssssSSSo..',
  '.oSSSSSSSSSSSSo...',
  '..oppppppppppo....',
  '..oPPpppppPPPo....',
  '...oooooooooo.....',
], {
  o: OUT, h: '#e8c170', H: '#c99a4a', l: '#f6dc9b', b: '#b5453a',
  s: '#3d6fb6', S: '#2a4f8a', w: '#6f98d6', k: '#f0b98d', p: '#4a4a63', P: '#34344a',
});

const BOBBER = sprite([
  '.oo.',
  'orro',
  'oRro',
  'owwo',
  '.oo.',
], { o: OUT, r: '#e5484d', R: '#ff8a7a', w: '#f5f1e8' });

// ── Señuelos ──────────────────────────────────────────────────────────────
const HOOK = '#c0c6cc';
export const LURES = {
  boya: BOBBER,
  mosca: sprite([
    '.f...f.',
    'ffo.off',
    '.foboF.',
    '..obo..',
    '.Fobof.',
    '..obo..',
    '...h...',
    '.h.h...',
    '..hh...',
  ], { f: '#ffd166', F: '#e5484d', o: OUT, b: '#2b2b2b', h: HOOK }),
  cucharilla: sprite([
    '..h..',
    '.oho.',
    'oyYyo',
    'oyYyo',
    'oyyYo',
    'odyyo',
    '.odo.',
    '..h..',
    '.hh..',
  ], { o: OUT, y: '#e8b33a', Y: '#fff1a8', d: '#a8761f', h: HOOK }),
  gusano: sprite([
    '.oo......',
    'oPpo.....',
    'opPpo....',
    '.oppo.oo.',
    '..opPopPo',
    '...oppPpo',
    '....oooh.',
    '.......h.',
    '......hh.',
  ], { o: '#5a1f33', p: '#e77fa0', P: '#ffb3c8', h: HOOK }),
  pez: sprite([
    '..oooooo...',
    '.oGgggggo.o',
    'owkGgggggoo',
    'oGGgggggggo',
    '.oyyyyyyo.o',
    '..oooooo...',
    '...h..h....',
    '..hh.hh....',
  ], { o: OUT, G: '#2f8f4e', g: '#58c271', y: '#f2e6a0', w: '#ffffff', k: '#111111', h: HOOK }),
} satisfies Record<string, Sprite>;
export type LureId = keyof typeof LURES;

/** Dibuja un señuelo en un canvas de la interfaz (se escala con CSS pixelado). */
export function paintLure(target: HTMLCanvasElement, id: LureId) {
  const s = LURES[id];
  target.width = 11; target.height = 11; // caja común para que todos los iconos alineen
  const g = target.getContext('2d')!;
  g.clearRect(0, 0, 11, 11);
  g.drawImage(s.c, Math.floor((11 - s.w) / 2), Math.floor((11 - s.h) / 2));
}

// Trucha que salta a por la mosca (mirando a la derecha)
const TROUT = sprite([
  '....oooooo.....',
  '..ooGgGgggoo..o',
  '.oGgdgggdggGooo',
  'okwrrrrrrrrrrGo',
  'oyyyyyyyyyyyyoo',
  '.oyyyyyyyyyyo.o',
  '..oooooooooo...',
], { o: '#1f2a1c', G: '#4f6b3a', g: '#6f8f4c', d: '#2f3f24', r: '#e0707a', y: '#eef0dc', w: '#ffffff', k: '#111111' });

// El "bug" que saca el gusano
const CRAB = sprite([
  '.oo......oo.',
  'oRRo....oRRo',
  'oRo......oRo',
  '.oRo.oo.oRo.',
  '..oRRRRRRo..',
  '.oRwRRRRwRo.',
  'oRRkRRRRkRRo',
  '.oRRrrrrRRo.',
  'o.oRRRRRRo.o',
  '.o.o.oo.o.o.',
], { o: '#4a1410', R: '#e5602d', r: '#ff9a5c', w: '#ffffff', k: '#111111' });

// Sombra del depredador que embiste al pez artificial (mira a la izquierda)
const PIKE = sprite([
  '..........xxxxx.........',
  '....xxxxxxxxxxxxxxx...xx',
  '.xxxxxxxxxxxxxxxxxxxxxxx',
  'xxxxxxxxxxxxxxxxxxxxxxx.',
  '.xxxxxxxxxxxxxxxxxxxxxxx',
  '....xxxxxxxxxxxxxxx...xx',
  '..........xxxxx.........',
], { x: '#000' });

// Sombras de pez (miran a la derecha): tres posiciones de cola para nadar
const FISH_FRAMES = [
  ['.....xxxx...', 'x..xxxxxxxx.', 'xxxxxxxxxxxx', 'x..xxxxxxxx.', '.....xxxx...'],
  ['.....xxxx...', '...xxxxxxxx.', '.xxxxxxxxxxx', 'xx.xxxxxxxx.', 'x....xxxx...'],
  ['x....xxxx...', 'xx.xxxxxxxx.', '.xxxxxxxxxxx', '...xxxxxxxx.', '.....xxxx...'],
].map((rows) => sprite(rows, { x: '#000' }));
const FISH = FISH_FRAMES[0];

// Sombra de gaviota (mira hacia arriba): alas arriba / abajo
const GULL_FRAMES = [
  ['x.........x', '.xx.....xx.', '...xx.xx...', '.....x.....', '.....x.....'],
  ['...........', 'xxxx...xxxx', '....xxx....', '.....x.....', '.....x.....'],
].map((rows) => sprite(rows, { x: '#000' }));

// ── Objetos que saca la cucharilla (un proyecto cada uno) ────────────────
export const ITEMS = {
  tfg: sprite([
    '...oooooo...',
    '..oPpPpPpo..',
    '.oPpPpoPpPo.',
    'oPpLpPoPpLpo',
    'oppPppoppPpo',
    'oPpPpPoPpPpo',
    'oppLpPopPpPo',
    '.oPpPpoPpPo.',
    '..oopPPpoo..',
    '....oSSo....',
    '....oSSo....',
    '.....oo.....',
  ], { o: '#5a1f33', P: '#e77fa0', p: '#f4a6bd', L: '#ffd3df', S: '#c76a86' }),
  autohunt: sprite([
    '..o......o..',
    '...o....o...',
    '...oooooo...',
    '..okkkkkko..',
    '.okKrrrrKko.',
    'okrrRrrRrrko',
    'okrrrrorrrko',
    'okrRrrorRrko',
    '.okrrrorrko.',
    '..okrrorko..',
    '...oooooo...',
    '..o.o..o.o..',
  ], { o: '#1d1410', k: '#2b2b2b', K: '#4a4a4a', r: '#e5484d', R: '#1d1410' }),
  spotify: sprite([
    '...oooooo...',
    '..okkkkkko..',
    '.okkKkkkkko.',
    'okkKkggkkkko',
    'okKkgwwgkkko',
    'okkgwoowgkko',
    'okkgwoowgkko',
    'okkkgwwgkKko',
    'okkkkggkKkko',
    '.okkkkkKkko.',
    '..okkkkkko..',
    '...oooooo...',
  ], { o: '#0b0b0b', k: '#26262b', K: '#4a4a55', g: '#1ed760', w: '#bff5d2' }),
  vision: sprite([
    '............',
    '....oooo....',
    '..oowwwwoo..',
    '.owwwbbwwwo.',
    'owwwbBBbwwwo',
    'owwbBkkBbwwo',
    'owwbBklBbwwo',
    'owwwbBBbwwwo',
    '.owwwbbwwwo.',
    '..oowwwwoo..',
    '....oooo....',
    '............',
  ], { o: '#1d1410', w: '#f5f1e8', b: '#2f6fb0', B: '#4fa3e0', k: '#111111', l: '#ffffff' }),
  web: sprite([
    '....oooo....',
    '....oCCo....',
    '....oGGo....',
    '...oGggGo...',
    '..oGgwwgGo..',
    '..oGgwpgGo..',
    '..oGgwwgGo..',
    '..oGgwpgGo..',
    '..oGlwwgGo..',
    '..oGlgggGo..',
    '...oGGGGo...',
    '....oooo....',
  ], { o: '#123a2a', C: '#a8763f', G: '#2f8f6e', g: '#62c9a3', l: '#c8f5e4', w: '#f3e6c4', p: '#8a6a3a' }),
  carrera: sprite([
    '............',
    '..oooooooo..',
    '.oBbbbbbbBo.',
    'oBbbbbbbbbBo',
    'oYYYYyyYYYYo',
    'oBbbbYYbbbBo',
    'oBbbbYkbbbBo',
    'oBbbbbbbbbBo',
    'oBbbbbbbbbBo',
    'oYYYYYYYYYYo',
    '.oooooooooo.',
    '............',
  ], { o: '#2e1c10', B: '#7a4a26', b: '#a8693a', Y: '#e8b33a', y: '#fff1a8', k: '#2e1c10' }),
} satisfies Record<string, Sprite>;
export type ItemId = keyof typeof ITEMS;

/** Dibuja cualquier sprite centrado en un canvas cuadrado de la interfaz. */
export function paintSprite(target: HTMLCanvasElement, s: Sprite, box = 12) {
  target.width = box; target.height = box;
  const g = target.getContext('2d')!;
  g.clearRect(0, 0, box, box);
  g.drawImage(s.c, Math.floor((box - s.w) / 2), Math.floor((box - s.h) / 2));
}

// ── Escena ────────────────────────────────────────────────────────────────
export function startSea(canvas: HTMLCanvasElement, opts: { onCatch?: (lure: LureId, item: ItemId | undefined, at: { x: number; y: number }) => void } = {}) {
  // baraja de proyectos: salen en orden aleatorio y no se repiten hasta haber salido todos
  let deck: ItemId[] = [];
  let item: ItemId | null = null;
  const draw = () => {
    if (!deck.length) {
      deck = (Object.keys(ITEMS) as ItemId[]).sort(() => Math.random() - 0.5);
      if (deck[deck.length - 1] === item && deck.length > 1) deck.unshift(deck.pop()!);
    }
    return deck.pop()!;
  };
  type Dock = { c: HTMLCanvasElement; sh: Sprite; x: number; y: number; posts: [number, number][]; platTop: number; cx: number };
  let dockCache: Dock | null = null; // antes de resize(), que lo invalida
  let lure: LureId = 'mosca'; // el primero de la caja
  let nextLure: LureId = 'mosca';
  let now = 0;
  // Lanzamiento: idle → reel (recoger) → windup (caña atrás) → flight (vuelo) → land (chapoteo) → idle
  type Phase = 'idle' | 'reel' | 'windup' | 'flight' | 'land' | 'bite';
  let phase: Phase = 'idle', phaseAt = 0;
  type Pt = { x: number; y: number };
  let spot: Pt | null = null; // dónde flota el señuelo
  let target: Pt = { x: 0, y: 0 };
  let release: Pt = { x: 0, y: 0 }; // punta de la caña al soltar
  let reelFrom: Pt = { x: 0, y: 0 };
  let flightDur = 0.8;
  let lastTip: Pt = { x: 0, y: 0 };
  let dockTop = 0;
  type Drop = { x: number; y: number; vx: number; vy: number; z: number; vz: number };
  let splash: { x: number; y: number; at: number; drops: Drop[] } | null = null;
  const go = (ph: Phase) => { phase = ph; phaseAt = now; };
  const ease = (p: number) => 1 - (1 - p) * (1 - p);
  const ROD = 36;
  const BITE_WAIT = 1.3; // segundos hasta que pica
  // duración total de la picada de cada señuelo
  const BITE_LEN: Record<LureId, number> = { boya: BITE_WAIT + 0.9, mosca: BITE_WAIT + 0.9, cucharilla: BITE_WAIT + 1.3, gusano: 2.85, pez: 2.2 };
  let lastLure: Pt = { x: 0, y: 0 };
  let struck = false;
  function makeSplash(x: number, y: number, n = 12, power = 1) {
    splash = {
      x, y, at: now,
      drops: Array.from({ length: n }, (_, k) => {
        const a = (k / n) * 6.283 + Math.random() * 0.4, v = (10 + Math.random() * 14) * power;
        return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, z: 0, vz: (18 + Math.random() * 14) * power };
      }),
    };
  }
  const ctx = canvas.getContext('2d')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, img: ImageData, buf: Uint32Array;

  const shadowOf = new Map<Sprite, Sprite>();
  const shadow = (s: Sprite) => {
    if (!shadowOf.has(s)) shadowOf.set(s, silhouette(s, 'rgba(3,70,84,0.55)'));
    return shadowOf.get(s)!;
  };
  const fishShades = FISH_FRAMES.map((f) => silhouette(f, 'rgba(3,60,76,0.55)'));
  const gullShades = GULL_FRAMES.map((f) => silhouette(f, 'rgba(2,50,62,0.32)'));
  const pikeShade = silhouette(PIKE, 'rgba(2,40,52,0.8)');

  // Rocas procedurales: forma, tamaño y sitio cambian en cada visita
  type Rock = { x: number; y: number; r: number; s: Sprite; sh: Sprite };
  let rocks: Rock[] = [];
  const rockSeed = Math.floor(Math.random() * 1e6);
  function placeRocks() {
    rocks = [];
    const free = (x: number, y: number, r: number) =>
      x > r + 4 && x < W - r - 4 && y > 14 + r && y < H - r - 4 &&
      !(x < 95 && y < 48) && // caja de señuelos
      !(Math.abs(x - W / 2) < 50 + r && y > H - 110) && // muelle
      !(Math.abs(x - W / 2) < 70 && y < 14 + r) && // aviso de arriba
      rocks.every((o) => Math.hypot(o.x - x, o.y - y) > o.r + r + 6);
    const add = (x: number, y: number, r: number, k: number) => {
      const s = makeRock(rockSeed + k, r);
      rocks.push({ x, y, r, s, sh: silhouette(s, 'rgba(3,70,84,0.55)') });
    };
    const groups = Math.max(3, Math.min(7, Math.round((W * H) / 9000)));
    let k = 0, placed = 0;
    for (let tries = 0; tries < 400 && placed < groups; tries++) {
      const r = 4 + hash(tries, 1, rockSeed) * 5;
      const x = hash(tries, 2, rockSeed) * W, y = hash(tries, 3, rockSeed) * H;
      if (!free(x, y, r)) continue;
      add(x, y, r, k++);
      placed++;
      // a veces, una o dos piedras pequeñas al lado
      const sat = Math.floor(hash(tries, 4, rockSeed) * 3);
      for (let j = 0; j < sat; j++) {
        const a = hash(tries, 5 + j, rockSeed) * 6.283, rr = 1.8 + hash(tries, 8 + j, rockSeed) * 2;
        const sx = x + Math.cos(a) * (r + rr + 2.5), sy = y + Math.sin(a) * (r + rr + 2.5) * 0.8;
        if (free(sx, sy, rr)) add(sx, sy, rr, k++);
      }
    }
  }

  type Fish = { x: number; y: number; a: number; v: number; turn: number; mode: 'wander' | 'seek' | 'flee'; until: number; tail: number };
  let gull: { x: number; y: number; a: number; flap: number } | null = null;
  let nextGull = 6 + Math.random() * 8;
  let lean = { x: 0, y: 0 };
  let fish: Fish[] = [];

  function resize() {
    W = Math.ceil(innerWidth / PX);
    H = Math.ceil(innerHeight / PX);
    canvas.width = W;
    canvas.height = H;
    ctx.imageSmoothingEnabled = false;
    spot = null;
    dockCache = null;
    placeRocks();
    phase = 'idle';
    img = ctx.createImageData(W, H);
    buf = new Uint32Array(img.data.buffer);
    fish = Array.from({ length: 5 }, (_, i) => ({
      x: W * (0.15 + 0.7 * Math.random()), y: H * (0.1 + 0.55 * Math.random()),
      a: Math.random() * 6.283, v: 3 + Math.random() * 3, turn: i, mode: 'wander' as const, until: 0, tail: Math.random() * 6,
    }));
  }
  resize();
  addEventListener('resize', resize);

  // Puntos de Voronoi precalculados por fotograma (una capa = un array de puntos por celda)
  function layer(cell: number, speed: number, seed: number, t: number, drift: number) {
    const gw = Math.ceil(W / cell) + 4, gh = Math.ceil(H / cell) + 6;
    const pts = new Float32Array(gw * gh * 2);
    const oy = Math.floor((t * drift) / cell);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const cx = i - 2, cy = j - 2 - oy;
      const h1 = hash(cx, cy, seed), h2 = hash(cx, cy, seed + 1), h3 = hash(cx, cy, seed + 2);
      const k = (j * gw + i) * 2;
      pts[k] = (cx + 0.5 + 0.34 * Math.sin(t * speed * (0.6 + h3 * 0.6) + h1 * 6.283)) * cell;
      pts[k + 1] = (cy + 0.5 + 0.34 * Math.cos(t * speed * (0.6 + h1 * 0.6) + h2 * 6.283)) * cell + t * drift;
    }
    return { cell, gw, gh, pts, oy, t, drift };
  }
  type Layer = ReturnType<typeof layer>;
  function edge(L: Layer, x: number, y: number) {
    const gx = Math.floor(x / L.cell) + 2;
    const gy = Math.floor((y - L.t * L.drift) / L.cell) + 2 + L.oy;
    let f1 = 1e9, f2 = 1e9;
    for (let j = gy - 1; j <= gy + 1; j++) {
      if (j < 0 || j >= L.gh) continue;
      for (let i = gx - 1; i <= gx + 1; i++) {
        if (i < 0 || i >= L.gw) continue;
        const k = (j * L.gw + i) * 2;
        const dx = x - L.pts[k], dy = y - L.pts[k + 1];
        const d = dx * dx + dy * dy;
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
    }
    return Math.sqrt(f2) - Math.sqrt(f1);
  }

  function water(t: number) {
    const top = layer(34, 1, 11, t, 1.2);
    const deep = layer(52, 0.5, 31, t, 0.5);
    const tick = Math.floor(t * 3);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const bz = bayer(x, y);
        // profundidad: manchas lentas, con bordes tramados
        const dn = noise(x * 0.018 + 3, y * 0.018 + t * 0.02) - 0.18 * (1 - y / H);
        let idx = BASE;
        if (dn < 0.42 + (bz - 0.5) * 0.06) idx = 3;
        if (dn < 0.32 + (bz - 0.5) * 0.06) idx = 2;
        if (dn < 0.22 + (bz - 0.5) * 0.06) idx = 1;

        // cáusticas profundas: líneas tenues y lentas
        const wx = x + (noise(x * 0.05, y * 0.05 + t * 0.2) - 0.5) * 8;
        const wy = y + (noise(x * 0.05 + 17, y * 0.05 - t * 0.2) - 0.5) * 8;
        if (edge(deep, wx, wy) < 1.1 && idx < 5) idx += 1;

        // capa superior: red de espuma con grosor irregular y sombra
        const e = edge(top, wx, wy);
        const fw = 1.1 + noise(x * 0.07 + 40, y * 0.07 + t * 0.2) * 2.6;
        if (e < fw - 1.1) idx = hash(x, y, tick) < 0.03 ? GLINT : FOAM;
        else if (e < fw) idx = bz < 0.5 ? FOAM : 5; // borde suave tramado
        else if (e < fw + 1.4) { if (hash(x, y, tick) < 0.18) idx = FOAM; }
        else {
          const s = edge(top, wx - 1, wy - 3);
          if (s < fw - 0.6) idx -= 1;
          else if (s < fw + 0.8 && bz < 0.45) idx -= 1;
        }

        // sombras de nubes que pasan, con borde tramado
        if (idx < FOAM) {
          const cl = noise(x * 0.012 - t * 0.12, y * 0.012 + t * 0.05);
          if (cl > 0.68 + (bz - 0.5) * 0.08) idx -= 1;
        }
        if (idx < 0) idx = 0;
        buf[y * W + x] = RAMP[idx];
      }
    }
  }

  // ── dibujo de elementos ──
  const put = (x: number, y: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), 1, 1); };
  const rect = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const blit = (s: Sprite, x: number, y: number) => ctx.drawImage(s.c, Math.round(x), Math.round(y));

  // anillo de espuma pixelado alrededor de algo que toca el agua
  function ring(cx: number, cy: number, rx: number, ry: number, alpha: number) {
    ctx.fillStyle = `rgba(212,249,255,${alpha})`;
    const steps = Math.ceil((rx + ry) * 3);
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * 6.283;
      if (hash(i, Math.round(rx), 5) < 0.25) continue; // anillo roto, más natural
      ctx.fillRect(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), 1, 1);
    }
  }

  function drawRocks(t: number) {
    for (const r of rocks) {
      const x = Math.round(r.x - r.s.w / 2), y = Math.round(r.y - r.s.h / 2);
      const p = (t * 0.8 + r.x * 0.01) % 1;
      ring(r.x, r.y + 1, r.s.w / 2 + 1 + p * 4, r.s.h / 2 + p * 3, 0.8 * (1 - p));
      ring(r.x, r.y + 1, r.s.w / 2, r.s.h / 2 - 0.5, 0.9);
      blit(r.sh, x + 2, y + 2);
      blit(r.s, x, y);
    }
  }

  const angTo = (from: number, to: number, k: number) => {
    let d = to - from;
    while (d > Math.PI) d -= 6.283;
    while (d < -Math.PI) d += 6.283;
    return from + d * k;
  };

  function drawFish(dt: number, t: number) {
    for (const f of fish) {
      if (f.mode !== 'wander' && now > f.until && f.mode === 'flee') f.mode = 'wander';
      let speed = f.v;
      if (f.mode === 'seek' && spot && now > f.until) {
        // acude al señuelo y da vueltas cerca
        const d = Math.hypot(spot.x - f.x, spot.y - f.y);
        const want = Math.atan2(spot.y - f.y, spot.x - f.x) + (d < 7 ? 1.4 : 0);
        f.a = angTo(f.a, want, Math.min(1, dt * 4));
        speed = d < 7 ? 2 : 9;
      } else if (f.mode === 'flee') {
        speed = 16;
      } else if (f.mode === 'wander') {
        f.a += Math.sin(t * 0.5 + f.turn * 1.7) * 0.6 * dt;
      }
      if (f.mode !== 'seek' || now > f.until) {
        f.x += Math.cos(f.a) * speed * dt;
        f.y += Math.sin(f.a) * speed * dt;
      }
      if (f.mode !== 'seek') {
        // se quedan en el agua abierta, lejos del muelle
        if (f.x < 10 || f.x > W - 20) f.a = Math.PI - f.a;
        if (f.y < 10 || f.y > H * 0.7) f.a = -f.a;
        f.x = Math.max(10, Math.min(W - 20, f.x));
        f.y = Math.max(10, Math.min(H * 0.7, f.y));
      }
      f.tail += dt * (3 + speed * 0.8);
      const frameI = [0, 1, 0, 2][Math.floor(f.tail) % 4];
      ctx.save();
      ctx.translate(Math.round(f.x), Math.round(f.y));
      ctx.rotate(Math.round(f.a / (Math.PI / 8)) * (Math.PI / 8)); // 16 direcciones
      ctx.drawImage(fishShades[frameI].c, -6, -2);
      ctx.restore();
    }
  }

  // al caer el señuelo: los cercanos huyen del chapoteo y el más cercano vuelve a picar
  function scareAndAttract(x: number, y: number) {
    let best: Fish | null = null, bd = 1e9;
    for (const f of fish) {
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
      if (d < 45) { f.mode = 'flee'; f.a = Math.atan2(f.y - y, f.x - x); f.until = now + 0.9; }
    }
    if (best && lure !== 'pez') { best.mode = 'seek'; best.until = now + 0.7; }
  }
  // el pez que picó ya no está: reaparece lejos
  function releaseSeeker() {
    for (const f of fish) if (f.mode === 'seek') {
      f.mode = 'wander';
      f.x = Math.random() < 0.5 ? 12 : W - 22;
      f.y = 12 + Math.random() * H * 0.5;
    }
  }

  function drawGull(dt: number) {
    nextGull -= dt;
    if (!gull && nextGull <= 0) {
      const fromLeft = Math.random() < 0.5;
      gull = { x: fromLeft ? -10 : W + 10, y: H * (0.1 + Math.random() * 0.6), a: (fromLeft ? 0 : Math.PI) + (Math.random() - 0.5) * 0.6, flap: 0 };
    }
    if (!gull) return;
    gull.x += Math.cos(gull.a) * 38 * dt;
    gull.y += Math.sin(gull.a) * 38 * dt;
    gull.flap += dt * 4;
    if (gull.x < -20 || gull.x > W + 20) { gull = null; nextGull = 10 + Math.random() * 14; return; }
    ctx.save();
    ctx.translate(Math.round(gull.x), Math.round(gull.y));
    ctx.rotate(Math.round((gull.a + Math.PI / 2) / (Math.PI / 8)) * (Math.PI / 8));
    ctx.drawImage(gullShades[Math.floor(gull.flap) % 2].c, -5, -2);
    ctx.restore();
  }

  // ── Muelle: forma de T, se dibuja una vez y se guarda; solo se animan las ondas ──
  const WOOD = { hi: '#d4a06a', mid: '#b07a46', lo: '#8a5a32', gap: '#3a2416', beam: '#6e4526', beamHi: '#9a6a3e', nail: '#e6d6b4' };

  function buildDock(): Dock {
    const walkW = 26, platW = 54, platH = 26, walkLen = 56;
    const w = platW + 8, h = platH + walkLen + 6;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d')!;
    const R = (x: number, y: number, ww: number, hh: number, col: string) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); };
    const ox = 4; // margen para que los pilotes sobresalgan
    const platX = ox, walkX = ox + (platW - walkW) / 2;

    // tablones con juntas alternas
    const planks = (x: number, y0: number, ww: number, hh: number, seams: number[]) => {
      for (let y = y0, i = 0; y < y0 + hh; y += 4, i++) {
        R(x, y, ww, 3, WOOD.mid);
        R(x, y, ww, 1, WOOD.hi);
        R(x, y + 3, ww, 1, WOOD.gap);
        const sx = seams[i % seams.length];
        R(x + sx, y, 1, 3, WOOD.lo);
      }
    };
    planks(walkX, platH, walkW, walkLen + 6, [9, 17]);
    planks(platX, 0, platW, platH, [18, 36, 27]);

    // vigas laterales con borde de luz y clavos
    const beam = (x: number, y: number, hh: number) => { R(x, y, 2, hh, WOOD.beam); R(x, y, 1, hh, WOOD.beamHi); };
    beam(walkX - 2, platH, walkLen + 6); beam(walkX + walkW, platH, walkLen + 6);
    beam(platX - 2, 0, platH); beam(platX + platW, 0, platH);
    R(platX - 2, 0, platW + 4, 2, WOOD.beam); R(platX - 2, 0, platW + 4, 1, WOOD.beamHi); // borde frontal
    R(platX - 2, platH - 1, platW + 4, 2, WOOD.beam);
    for (let y = platH + 2; y < h; y += 4) { R(walkX + 1, y, 1, 1, WOOD.nail); R(walkX + walkW - 2, y, 1, 1, WOOD.nail); }
    for (let y = 3; y < platH - 2; y += 4) { R(platX + 1, y, 1, 1, WOOD.nail); R(platX + platW - 2, y, 1, 1, WOOD.nail); }

    // pilotes redondos (vistos desde arriba): 6×6 con anillos
    const posts: [number, number][] = [
      [platX - 4, -2], [platX + platW - 2, -2], [platX - 4, platH - 5], [platX + platW - 2, platH - 5],
    ];
    for (let y = platH + 14; y < h - 2; y += 18) posts.push([walkX - 4, y], [walkX + walkW - 2, y]);
    const post = (x: number, y: number) => {
      R(x + 1, y, 4, 6, '#2e1c10'); R(x, y + 1, 6, 4, '#2e1c10');
      R(x + 1, y + 1, 4, 4, '#7a4f2a');
      R(x + 2, y + 1, 2, 1, '#a8733f'); R(x + 1, y + 2, 1, 2, '#a8733f');
      R(x + 2, y + 2, 2, 2, '#5a3a22'); R(x + 3, y + 3, 1, 1, '#a8733f');
    };
    posts.forEach(([x, y]) => post(x, y + 2));

    // cabo enrollado en un pilote trasero
    const [rx, ry] = posts[2];
    const rope = '#e8d9b0', ropeLo = '#b8a578';
    [[-1, 1], [-1, 2], [-1, 3], [-1, 4], [0, 0], [0, 6], [1, -1], [2, -1], [3, -1], [4, -1], [5, 0], [6, 1], [6, 2], [6, 3], [6, 4], [5, 6], [1, 7], [2, 7], [3, 7], [4, 7]]
      .forEach(([dx, dy], i) => R(rx + dx, ry + 2 + dy, 1, 1, i % 3 ? rope : ropeLo));
    R(rx + 6, ry + 9, 1, 1, rope); R(rx + 7, ry + 10, 1, 1, ropeLo); R(rx + 8, ry + 10, 1, 1, rope); // cabo suelto

    // caja de aparejos (izquierda) y cubo con un pez (derecha)
    const bx = platX + 5, by = 13;
    R(bx, by, 10, 7, '#1f3b2c'); R(bx + 1, by + 1, 8, 5, '#3f7a52'); R(bx + 1, by + 1, 8, 1, '#5fa070');
    R(bx + 1, by + 3, 8, 1, '#1f3b2c'); R(bx + 4, by + 2, 2, 2, '#e8b33a'); // cierre
    R(bx + 3, by - 1, 4, 1, '#1f3b2c'); // asa
    const kx = platX + platW - 14, ky = 12;
    R(kx + 1, ky, 6, 8, '#3a4248'); R(kx, ky + 1, 8, 6, '#3a4248');
    R(kx + 1, ky + 1, 6, 6, '#8d99a3'); R(kx + 2, ky + 2, 4, 4, '#2b6f86');
    R(kx + 2, ky + 3, 3, 1, '#c9d8b0'); R(kx + 5, ky + 2, 1, 1, '#c9d8b0'); R(kx + 5, ky + 4, 1, 1, '#c9d8b0'); // pez dentro
    R(kx + 1, ky + 1, 6, 1, '#b8c3cc');

    const x = Math.floor(W / 2 - w / 2), y = H - h + 6;
    const sh = silhouette({ w, h, c }, 'rgba(3,70,84,0.55)');
    return { c, sh, x, y, posts: posts.map(([px, py]) => [x + px + 3, y + py + 5]), platTop: y, cx: x + ox + platW / 2 };
  }

  function dock(t: number) {
    if (!dockCache) dockCache = buildDock();
    const D = dockCache;
    const top = D.platTop;
    // sombra del muelle sobre el agua (silueta desplazada)
    ctx.drawImage(D.sh.c, D.x + 3, D.y + 3);
    // ondas alrededor de los pilotes
    for (const [px, py] of D.posts) {
      const p = (t * 0.8 + py * 0.05) % 1;
      ring(px, py, 4 + p * 4, 3 + p * 3, 0.75 * (1 - p));
      ring(px, py, 4, 3, 0.5);
    }
    ctx.drawImage(D.c, D.x, D.y);

    // pescador al final del muelle
    const fx = Math.floor(D.cx - FISHER.w / 2 + lean.x), fy = Math.floor(top + 4 + lean.y);
    blit(shadow(FISHER), fx + 2, fy + 2);
    blit(FISHER, fx, fy);

    dockTop = top;
    const hx = fx + FISHER.w - 1, hy = fy + 6; // mano
    if (!spot) spot = { x: hx + 38, y: hy - 70 };

    // fase y progreso
    const el = now - phaseAt;
    if (phase === 'reel' && el >= 0.45) { lure = nextLure; go('windup'); }
    else if (phase === 'windup' && el >= 0.38) { release = { ...lastTip }; go('flight'); }
    else if (phase === 'flight' && el >= flightDur) {
      spot = { ...target };
      makeSplash(target.x, target.y);
      scareAndAttract(target.x, target.y);
      go('land');
    } else if (phase === 'land' && el >= 0.5) {
      if (lure === 'cucharilla') item = draw();
      struck = false;
      go('bite');
    }
    else if (phase === 'bite' && el >= BITE_LEN[lure]) {
      if (lure === 'pez') spot = { ...lastLure }; // el pez artificial se quedó más cerca del muelle
      go('idle');
      releaseSeeker();
      opts.onCatch?.(lure, lure === 'cucharilla' ? item! : undefined, { x: lastLure.x * PX, y: lastLure.y * PX });
    }
    const pe = now - phaseAt;

    // tensión (0 = sedal flojo, 1 = el pez tira)
    let tension = 0;
    if (phase === 'reel') tension = 0.6;
    else if (phase === 'bite') {
      const q = pe - BITE_WAIT;
      if (lure === 'boya' && q > 0) tension = Math.max(0, Math.sin((q / 0.9) * Math.PI * 2));
      else if (lure === 'cucharilla' && q > 0) tension = q < 0.45 ? Math.max(0, Math.sin((q / 0.45) * Math.PI * 2)) : 1;
      else if (lure === 'gusano' && pe > 1.6) tension = 1;
      else if (lure === 'pez') tension = pe < 1.6 ? 0.5 : pe < 2.0 ? 1 : 0;
    }
    lean = { x: lean.x + ((tension > 0.5 ? 1 : 0) - lean.x) * 0.3, y: lean.y + ((tension > 0.5 ? -1 : 0) - lean.y) * 0.3 };

    // ángulo de la caña: 0 = tumbada hacia delante, π/2 = vertical, >π/2 = por detrás de la cabeza
    let theta = 0.6;
    if (phase === 'windup') theta = 0.6 + (2.5 - 0.6) * ease(Math.min(1, pe / 0.38));
    else if (phase === 'flight') theta = pe < 0.12 ? 2.5 - (2.5 - 0.3) * ease(pe / 0.12) : 0.3;
    else if (phase === 'land') theta = 0.3 + 0.3 * Math.min(1, pe / 0.5);
    const aim = phase === 'windup' || phase === 'flight' ? target : spot;
    let dx0 = aim.x - hx, dy0 = aim.y - hy;
    const dl = Math.hypot(dx0, dy0) || 1;
    dx0 /= dl; dy0 /= dl;
    const reach = ROD * Math.cos(theta), lift = ROD * Math.sin(theta);
    // con tensión la punta cede hacia el pez
    const tipX = hx + dx0 * (reach + tension * 3), tipY = hy + dy0 * (reach + tension * 3) + tension * 1.5;
    lastTip = { x: tipX, y: tipY };

    // sombra de la caña: se separa cuanto más levantada está
    const so = 1 + lift * 0.22;
    line(hx + 1, hy + 1, tipX + so, tipY + so, 'rgba(3,70,84,0.45)');
    // caña: mango oscuro, carrete y vara clara
    const hdx = dx0 * 4 * Math.cos(theta), hdy = dy0 * 4 * Math.cos(theta);
    line(hx, hy, hx + hdx, hy + hdy, '#5a3a22');
    put(hx + hdx * 0.5 - dy0, hy + hdy * 0.5 + dx0, '#c0c6cc');
    if (tension > 0.05) {
      // caña doblada: dos tramos con el codo desplazado
      const mxr = (hx + hdx + tipX) / 2 - dy0 * tension * 2, myr = (hy + hdy + tipY) / 2 + dx0 * tension * 2;
      line(hx + hdx, hy + hdy, mxr, myr, '#d9c39a');
      line(mxr, myr, tipX, tipY, '#d9c39a');
    } else line(hx + hdx, hy + hdy, tipX, tipY, '#d9c39a');
    put(tipX, tipY, '#e5484d');

    // posición del señuelo según la fase
    const L = LURES[lure];
    let lx = spot.x, ly = spot.y, lz = 0; // lz = altura sobre el agua
    let dip = 0; // cuánto se hunde la boya cuando pica
    if (phase === 'idle' || phase === 'land' || phase === 'bite') {
      lx += Math.sin(now * 0.7) * 1.2;
      ly += Math.sin(now * 1.6) * 1;
      if (phase === 'bite' && lure === 'pez') {
        // se recoge solo hacia el muelle, nadando en zigzag como un crankbait
        const f = ease(Math.min(1, pe / 1.6)) * 0.45;
        const ex = hx, ey = hy - 20;
        let px = -(ey - spot.y), py = ex - spot.x;
        const pl = Math.hypot(px, py) || 1;
        const z = pe < 1.6 ? Math.sin(pe * 11) * 2.5 : 0;
        lx = spot.x + (ex - spot.x) * f + (px / pl) * z;
        ly = spot.y + (ey - spot.y) * f + (py / pl) * z;
        if (pe < 1.6 && hash(Math.floor(pe * 12), 2, 8) < 0.7) ring(lx + 2, ly + 3, 2, 1, 0.8); // estela
      }
      if (phase === 'bite' && lure === 'gusano' && pe < 0.6) dip = (pe / 0.6) * L.h; // el gusano se hunde
      if (phase === 'bite' && pe > BITE_WAIT && (lure === 'boya' || (lure === 'cucharilla' && pe < BITE_WAIT + 0.45))) {
        const q = (pe - BITE_WAIT) / (lure === 'boya' ? 0.9 : 0.45); // tirones
        dip = Math.max(0, Math.sin(q * Math.PI * 2)) * 3;
        lx += Math.sin(q * 40) * 0.8;
      }
    } else if (phase === 'reel') {
      const p = Math.min(1, pe / 0.45);
      const q = p * p;
      lx = reelFrom.x + (tipX - reelFrom.x) * q;
      ly = reelFrom.y + (tipY - reelFrom.y) * q;
      lz = p > 0.75 ? (p - 0.75) * 4 * lift : 0;
      // estela al arrastrarlo
      if (p < 0.8 && hash(Math.round(lx), Math.round(ly), 3) < 0.9) ring(lx + 1, ly + 2, 2, 1, 0.8);
    } else if (phase === 'windup') {
      lx = tipX; ly = tipY; lz = lift; // colgando de la punta
    } else if (phase === 'flight') {
      const p = Math.min(1, pe / flightDur);
      const d = Math.hypot(target.x - release.x, target.y - release.y);
      lx = release.x + (target.x - release.x) * p;
      ly = release.y + (target.y - release.y) * p;
      lz = Math.sin(Math.PI * p) * (12 + d * 0.18) + (1 - p) * lift * 0.6;
    }

    // tirones del pez: anillos fuertes
    if (dip > 0.5) {
      ring(lx + 2, ly + 3, 3 + dip * 2.5, 2 + dip * 1.5, 1);
      ring(lx + 2, ly + 3, 5 + dip * 3.5, 3 + dip * 2, 0.6);
    }
    // ondas del señuelo flotando
    lastLure = { x: lx, y: ly };
    if (phase === 'idle' || (phase === 'bite' && lure !== 'pez' && lure !== 'gusano')) {
      for (let k = 0; k < 2; k++) {
        const p = (now * 0.6 + k * 0.5) % 1;
        ring(lx + 2, ly + 3, 3 + p * 7, 2 + p * 4, 0.85 * (1 - p));
      }
    }
    // chapoteo: anillos y gotas que suben y caen
    if (splash) {
      const p = (now - splash.at) / 0.9;
      if (p >= 1) splash = null;
      else {
        ring(splash.x + 2, splash.y + 3, 2 + p * 14, 1 + p * 8, 1 - p);
        ring(splash.x + 2, splash.y + 3, 1 + p * 8, 1 + p * 5, 1 - p);
        const dt = 1 / 24;
        for (const d of splash.drops) {
          d.x += d.vx * dt; d.y += d.vy * dt; d.vz -= 70 * dt; d.z = Math.max(0, d.z + d.vz * dt);
          if (d.z > 0) {
            put(d.x + 2, d.y + 3 - d.z * 0.6, '#ffffff');
            put(d.x + 3, d.y + 4, 'rgba(3,70,84,0.35)');
          }
        }
      }
    }

    // sedal: de la punta al señuelo, con algo de comba si está flojo
    const sx = lx + 2, sy = ly + 1 - lz * 0.6;
    if (phase === 'flight' || phase === 'windup') line(tipX, tipY, sx, sy, 'rgba(3,70,84,0.9)');
    else {
      const len = Math.hypot(sx - tipX, sy - tipY);
      const sag = (1 - tension) * (3 + len * 0.09);
      curve(tipX, tipY, (tipX + sx) / 2 + sag * 0.6, (tipY + sy) / 2 + sag, sx, sy, 'rgba(3,70,84,0.9)');
    }

    let eaten = false;
    if (phase === 'bite' && lure === 'gusano') {
      eaten = pe >= 0.6;
      // burbujas que suben y revientan
      if (pe > 0.5 && pe < 2.0) for (let k = 0; k < 3; k++) {
        const bp = ((pe - 0.5) * 1.4 + k * 0.33) % 1;
        const bx2 = spot.x + 2 + (k - 1) * 3 + Math.sin(k * 2 + pe * 3) * 1.5, by2 = spot.y + 3 - bp * 4;
        ring(bx2, by2, 0.6 + bp * 1.6, 0.6 + bp * 1.6, 1 - bp * 0.4);
      }
      // tirón
      if (pe > 1.6 && pe < 2.0) {
        const r = (pe - 1.6) / 0.4;
        ring(spot.x + 2, spot.y + 3, 3 + r * 9, 2 + r * 5, 1);
        ring(spot.x + 2, spot.y + 3, 5 + r * 14, 3 + r * 8, 0.6);
      }
    }
    if (phase === 'bite' && lure === 'pez') {
      // la sombra de un lucio se acerca por detrás y embiste
      if (pe > 0.5 && pe < 1.95) {
        let vx = lx - hx, vy = ly - hy;
        const vl = Math.hypot(vx, vy) || 1; vx /= vl; vy /= vl;
        const sx0 = lx + vx * 60 - vy * 22, sy0 = ly + vy * 60 + vx * 22;
        const q = Math.min(1, (pe - 0.5) / 1.1), e3 = q * q * q;
        const kx = sx0 + (lx - sx0) * e3, ky = sy0 + (ly - sy0) * e3;
        const ang = Math.atan2(ly - sy0, lx - sx0) + Math.PI; // el sprite mira a la izquierda
        ctx.save();
        ctx.globalAlpha = pe > 1.6 ? Math.max(0, 1 - (pe - 1.6) / 0.35) : 0.25 + 0.6 * q;
        ctx.translate(Math.round(kx + 2), Math.round(ky + 2));
        ctx.rotate(Math.round(ang / (Math.PI / 4)) * (Math.PI / 4));
        ctx.drawImage(pikeShade.c, -4, -3); // la cabeza llega al señuelo
        ctx.restore();
      }
      if (pe >= 1.6 && !struck) { struck = true; makeSplash(lx, ly, 20, 1.5); }
      eaten = pe >= 1.6;
    }

    // la trucha salta a por la mosca
    if (phase === 'bite' && lure === 'mosca' && pe > BITE_WAIT) {
      const q = Math.min(1, (pe - BITE_WAIT) / 0.9);
      const sx0 = spot.x - 16, sy0 = spot.y + 6, sx1 = spot.x + 18, sy1 = spot.y - 2;
      const fx2 = sx0 + (sx1 - sx0) * q, fy2 = sy0 + (sy1 - sy0) * q;
      const fz = Math.sin(Math.PI * q) * 16;
      eaten = q > 0.5;
      if (q < 0.12) ring(sx0 + 2, sy0 + 2, 2 + q * 40, 1 + q * 24, 1); // sale del agua
      if (q > 0.88) {
        const r = (q - 0.88) / 0.12;
        ring(sx1 + 2, sy1 + 2, 2 + r * 8, 1 + r * 5, 1); // vuelve a entrar
        ring(sx1 + 2, sy1 + 2, 4 + r * 12, 2 + r * 7, 0.6);
      }
      if (q > 0.05 && q < 0.95) {
        // sombra en el agua y pez en el aire, inclinado según la trayectoria (pasos de 45°)
        ctx.fillStyle = 'rgba(3,70,84,0.45)';
        ctx.fillRect(Math.round(fx2 - 6), Math.round(fy2), 13, 3);
        const ang = Math.atan2((sy1 - sy0) - Math.cos(Math.PI * q) * 16 * Math.PI * 0.6, sx1 - sx0);
        ctx.save();
        ctx.translate(Math.round(fx2), Math.round(fy2 - fz * 0.6));
        ctx.rotate(Math.round(ang / (Math.PI / 4)) * (Math.PI / 4));
        ctx.drawImage(TROUT.c, -7, -3);
        ctx.restore();
        // gotas que suelta en el aire
        if (hash(Math.floor(q * 20), 1, 4) < 0.6) put(fx2 - 8, fy2 - fz * 0.6 + 2, '#ffffff');
      }
    }

    // señuelo y su sombra (la sombra se queda en el agua, el señuelo sube)
    const ox = Math.floor(L.w / 2), oy = Math.floor(L.h / 3);
    // la cucharilla saca el objeto del agua: sube girando con destellos
    const riseAt = lure === 'cucharilla' ? BITE_WAIT + 0.45 : lure === 'gusano' ? 2.0 : Infinity;
    if (phase === 'bite' && pe > riseAt && (lure === 'gusano' || item)) {
      const q = Math.min(1, (pe - riseAt) / 0.85);
      const I = lure === 'gusano' ? CRAB : ITEMS[item!];
      const iz = ease(q) * 22;
      const ix = spot.x + 2 - I.w / 2, iy = spot.y + 1 - I.h / 2;
      if (q < 0.2) { ring(spot.x + 2, spot.y + 3, 3 + q * 40, 2 + q * 24, 1); ring(spot.x + 2, spot.y + 3, 2 + q * 25, 1 + q * 15, 0.7); }
      ctx.fillStyle = 'rgba(3,70,84,0.4)';
      ctx.fillRect(Math.round(ix + 1), Math.round(spot.y + 2), I.w - 2, 3);
      line(lastTip.x, lastTip.y, ix + I.w / 2, iy - iz * 0.7, 'rgba(3,70,84,0.9)');
      blit(I, ix, iy - iz * 0.7);
      // destellos alrededor
      for (let k = 0; k < 4; k++) {
        const a = now * 5 + k * 1.57, r = 9 + Math.sin(now * 8 + k) * 2;
        const sx2 = ix + I.w / 2 + Math.cos(a) * r, sy2 = iy - iz * 0.7 + I.h / 2 + Math.sin(a) * r;
        put(sx2, sy2, '#ffffff');
        if (k % 2 === 0) { put(sx2 + 1, sy2, '#fff1a8'); put(sx2 - 1, sy2, '#fff1a8'); put(sx2, sy2 + 1, '#fff1a8'); put(sx2, sy2 - 1, '#fff1a8'); }
      }
      return; // el señuelo va enganchado al objeto
    }

    if (eaten) return;
    blit(shadow(L), lx + 2 - ox + 1 + lz * 0.15, ly + 1 - oy + 1 + lz * 0.15);
    if (dip > 0) {
      // solo se ve la parte de arriba: el resto está bajo el agua
      const vis = Math.max(1, L.h - Math.round(dip));
      ctx.drawImage(L.c, 0, 0, L.w, vis, Math.round(lx + 2 - ox), Math.round(ly + 1 - oy + dip), L.w, vis);
    } else blit(L, lx + 2 - ox, ly + 1 - oy - lz * 0.6);
  }

  // curva cuadrática pixelada (para el sedal)
  function curve(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, c: string) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.4) + 2;
    ctx.fillStyle = c;
    let px = NaN, py = NaN;
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t;
      const x = Math.round(u * u * x0 + 2 * u * t * cx + t * t * x1), y = Math.round(u * u * y0 + 2 * u * t * cy + t * t * y1);
      if (x !== px || y !== py) ctx.fillRect(x, y, 1, 1);
      px = x; py = y;
    }
  }

  // línea pixelada (Bresenham)
  function line(x0: number, y0: number, x1: number, y1: number, c: string) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    ctx.fillStyle = c;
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
    now = ms / 1000;
    if (reduced || ms - last > 1000 / 24) { // 24 fps: estética de juego antiguo y poco consumo
      const dt = Math.min(0.1, (ms - last) / 1000);
      last = ms;
      water(t);
      ctx.putImageData(img, 0, 0);
      drawFish(reduced ? 0 : dt, t);
      drawRocks(t);
      dock(t);
      if (!reduced) drawGull(dt);
    }
    if (!reduced) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function cast(x: number, y: number) {
    if (!spot) return;
    // dentro de la pantalla, por delante del muelle y no pegado al pescador
    target = {
      x: Math.max(6, Math.min(W - 10, x)),
      y: Math.max(8, Math.min(dockTop - 24, y)),
    };
    const d = Math.hypot(target.x - lastTip.x, target.y - lastTip.y);
    flightDur = 0.45 + Math.min(0.6, d / 260);
    if (reduced) { lure = nextLure; spot = { ...target }; phase = 'idle'; frame(0); return; }
    reelFrom = { ...spot };
    go('reel');
  }

  canvas.addEventListener('click', (e) => {
    if (phase !== 'idle' && phase !== 'bite') return;
    cast(e.clientX / PX, e.clientY / PX);
  });

  return {
    setLure(id: LureId) {
      nextLure = id;
      if ((phase === 'idle' || phase === 'bite') && spot) cast(spot.x, spot.y);
      else lure = id;
    },
  };
}
