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

const ROCK = sprite([
  '....ooooo.....',
  '..oommmLLoo...',
  '.ommmmLLLllo..',
  'omgmmLLlllllo.',
  'omggLLllllllo.',
  'oggrrlllllrro.',
  'ogrrrrlrrrrro.',
  '.odrrrrrrrrdo.',
  '..oddddddddo..',
  '...oooooooo...',
], { o: '#20302f', m: '#4f8a4a', g: '#3c6e3d', L: '#9aa7a0', l: '#7e8c86', r: '#626f6b', d: '#465250' });

const ROCK_S = sprite([
  '..oooo..',
  '.omLLlo.',
  'omgllllo',
  'ogrrlrro',
  '.odrrdo.',
  '..oooo..',
], { o: '#20302f', m: '#4f8a4a', g: '#3c6e3d', L: '#9aa7a0', l: '#7e8c86', r: '#626f6b', d: '#465250' });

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

const FISH = sprite([
  '..xxxx....',
  '.xxxxxxx.x',
  'xxxxxxxxxx',
  '.xxxxxxx.x',
  '..xxxx....',
], { x: '#000' });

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
export function startSea(canvas: HTMLCanvasElement, opts: { onCatch?: (lure: LureId, item?: ItemId) => void } = {}) {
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
  let lure: LureId = 'boya';
  let nextLure: LureId = 'boya';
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
  const fishShade = silhouette(FISH, 'rgba(3,60,76,0.55)');
  const pikeShade = silhouette(PIKE, 'rgba(2,40,52,0.8)');

  type Rock = { fx: number; fy: number; s: Sprite };
  const rocks: Rock[] = [
    { fx: 0.12, fy: 0.42, s: ROCK }, { fx: 0.16, fy: 0.5, s: ROCK_S },
    { fx: 0.86, fy: 0.66, s: ROCK }, { fx: 0.74, fy: 0.16, s: ROCK_S },
  ];

  type Fish = { x: number; y: number; a: number; v: number; turn: number };
  let fish: Fish[] = [];

  function resize() {
    W = Math.ceil(innerWidth / PX);
    H = Math.ceil(innerHeight / PX);
    canvas.width = W;
    canvas.height = H;
    ctx.imageSmoothingEnabled = false;
    spot = null;
    phase = 'idle';
    img = ctx.createImageData(W, H);
    buf = new Uint32Array(img.data.buffer);
    fish = Array.from({ length: 5 }, (_, i) => ({
      x: W * (0.15 + 0.7 * Math.random()), y: H * (0.1 + 0.55 * Math.random()),
      a: Math.random() * 6.283, v: 3 + Math.random() * 3, turn: i,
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
      const x = Math.round(W * r.fx), y = Math.round(H * r.fy);
      const cx = x + r.s.w / 2, cy = y + r.s.h / 2 + 1;
      const p = (t * 0.8) % 1;
      ring(cx, cy, r.s.w / 2 + 2 + p * 4, r.s.h / 2 + 2 + p * 3, 0.8 * (1 - p));
      ring(cx, cy, r.s.w / 2 + 1, r.s.h / 2 + 1, 0.9);
      blit(shadow(r.s), x + 2, y + 2);
      blit(r.s, x, y);
    }
  }

  function drawFish(dt: number, t: number) {
    for (const f of fish) {
      f.a += Math.sin(t * 0.5 + f.turn * 1.7) * 0.6 * dt;
      f.x += Math.cos(f.a) * f.v * dt;
      f.y += Math.sin(f.a) * f.v * dt;
      // se quedan en el agua abierta, lejos del muelle
      if (f.x < 10 || f.x > W - 20) f.a = Math.PI - f.a;
      if (f.y < 10 || f.y > H * 0.7) f.a = -f.a;
      f.x = Math.max(10, Math.min(W - 20, f.x));
      f.y = Math.max(10, Math.min(H * 0.7, f.y));
      ctx.save();
      ctx.translate(Math.round(f.x), Math.round(f.y));
      // 8 direcciones, como en un juego antiguo
      ctx.rotate(Math.round(f.a / (Math.PI / 4)) * (Math.PI / 4));
      ctx.drawImage(fishShade.c, -5, -2);
      ctx.restore();
    }
  }

  function dock(t: number) {
    const dw = 34, dh = 62;
    const dx = Math.floor(W / 2 - dw / 2), top = H - dh;
    // sombra del muelle sobre el agua
    rect(dx + 3, top + 3, dw, dh, 'rgba(3,70,84,0.5)');
    // postes con ondas
    const posts: [number, number][] = [];
    for (let py = top + 2; py < H + 6; py += 16) posts.push([dx - 2, py], [dx + dw - 2, py]);
    for (const [px, py] of posts) {
      const p = (t * 0.9 + py * 0.05) % 1;
      ring(px + 2, py + 2, 3 + p * 3, 2 + p * 2, 0.7 * (1 - p));
      rect(px, py, 4, 4, '#3a2416');
      rect(px + 1, py, 2, 1, '#6b4429');
    }
    // tablones: cada uno con su tono, veta, borde iluminado y clavos
    const tones = [['#a87545', '#8e5f36', '#6a4426'], ['#9c6b3f', '#845731', '#633f22'], ['#b07d4c', '#93633a', '#6e4829']];
    let i = 0;
    for (let py = top; py < H; py += 5, i++) {
      const [hi, mid, lo] = tones[Math.floor(hash(i, 3, 9) * 3)];
      rect(dx, py, dw, 4, mid);
      rect(dx, py, dw, 1, hi);
      rect(dx, py + 3, dw, 1, lo);
      rect(dx, py + 4, dw, 1, '#2e1c10');
      // veta
      const vx = dx + 3 + Math.floor(hash(i, 7, 9) * (dw - 12));
      rect(vx, py + 2, 5 + Math.floor(hash(i, 8, 9) * 5), 1, lo);
      // clavos
      put(dx + 2, py + 2, '#d8c9a8');
      put(dx + dw - 3, py + 2, '#d8c9a8');
    }
    // vigas laterales
    rect(dx - 1, top, 1, dh, '#2e1c10');
    rect(dx + dw, top, 1, dh, '#2e1c10');

    // pescador al final del muelle
    const fx = Math.floor(W / 2 - FISHER.w / 2), fy = top - 6;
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
      go('land');
    } else if (phase === 'land' && el >= 0.5) {
      if (lure === 'cucharilla') item = draw();
      struck = false;
      go('bite');
    }
    else if (phase === 'bite' && el >= BITE_LEN[lure]) {
      if (lure === 'pez') spot = { ...lastLure }; // el pez artificial se quedó más cerca del muelle
      go('idle');
      opts.onCatch?.(lure, lure === 'cucharilla' ? item! : undefined);
    }
    const pe = now - phaseAt;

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
    const tipX = hx + dx0 * reach, tipY = hy + dy0 * reach;
    lastTip = { x: tipX, y: tipY };

    // sombra de la caña: se separa cuanto más levantada está
    const so = 1 + lift * 0.22;
    line(hx + 1, hy + 1, tipX + so, tipY + so, 'rgba(3,70,84,0.45)');
    // caña: mango oscuro, carrete y vara clara
    const hdx = dx0 * 4 * Math.cos(theta), hdy = dy0 * 4 * Math.cos(theta);
    line(hx, hy, hx + hdx, hy + hdy, '#5a3a22');
    put(hx + hdx * 0.5 - dy0, hy + hdy * 0.5 + dx0, '#c0c6cc');
    line(hx + hdx, hy + hdy, tipX, tipY, '#d9c39a');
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
      const mx = (tipX + sx) / 2 + 2, my = (tipY + sy) / 2 + 3;
      line(tipX, tipY, mx, my, 'rgba(3,70,84,0.9)');
      line(mx, my, sx, sy, 'rgba(3,70,84,0.9)');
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
