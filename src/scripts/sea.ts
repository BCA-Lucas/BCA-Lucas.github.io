import { makeRock } from './pixel';
import { createWater } from './water';
import { hourOf, lightAt, pickWeather, cloudTexture, type TimeMode, type Weather, type WeatherMode } from './sky';

// Mar pixel art visto desde arriba.
// Agua: dos capas de cáusticas Voronoi + zonas profundas con dithering Bayer + sombras de nubes.
// Encima: rocas, peces, muelle, pescador, caña y flotador, todos como sprites dibujados a mano.

let PX = 4; // tamaño de cada "píxel" en pantalla (sube solo si el equipo va justo)

const hash = (x: number, y: number, s: number) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

// ── Sprites ───────────────────────────────────────────────────────────────
export type Sprite = { w: number; h: number; c: HTMLCanvasElement };
export function sprite(rows: string[], pal: Record<string, string>): Sprite {
  const h = rows.length, w = rows[0].length;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); }
  }));
  return { w, h, c };
}
export function silhouette(s: Sprite, color: string): Sprite {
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

// Huevo de Pascua: una carpa que salta y chapotea sin conseguir absolutamente nada
const CARP = sprite([
  '.....oooo.......',
  '...ooRRRRoo...oo',
  '..oRrrrrrrRo.oro',
  '.oRrsrsrsrrRorro',
  'owkrrsrsrsrrRrro',
  'oyyrrrrrrrrrrro.',
  '.oyyyyyyyyrRorro',
  '..ooyyyyyyoo.oro',
  '....oooooo....oo',
], { o: OUT, R: '#b8321e', r: '#f06a2a', s: '#ffb04a', y: '#ffe2a8', w: '#ffffff', k: '#111111' });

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

// Gaviota de verdad (de cerca), con contorno para que se lea sobre la espuma: volando y posada
const GULL_PAL = { o: '#3a4248', w: '#e6ebee', W: '#ffffff', g: '#b4bfc6', G: '#8796a0', k: '#1e1e1e' };
const GULL_FLY = [
  ['.kk.......kk.', '.kwo.....owk.', '..owwo.owwo..', '....owWwo....', '.....oWo.....', '.....owo.....', '......o......'],
  ['.............', 'kkwwoo.oowwkk', '.oowwwWwwwoo.', '....ooWoo....', '.....oWo.....', '.....owo.....', '......o......'],
].map((rows) => sprite(rows, GULL_PAL));
const GULL_SIT = sprite([
  '...ooo...',
  '..oWWWo..',
  '..kWWWk..',
  '..oWWWo..',
  '.ogwwwgo.',
  'ogGwwwGgo',
  'ogGwwwGgo',
  'ogGGwGGgo',
  '.oGGwGGo.',
  '..okkko..',
  '...oWo...',
  '....o....',
], GULL_PAL);
// Barca de remos amarrada, vista desde arriba (proa arriba)
const BOAT = sprite([
  '....ooo....',
  '...oHHHo...',
  '..oHwvwHo..',
  '..oHwvwHo..',
  '.oHvwvwvHo.',
  '.oHssssSHo.',
  '.oHvavavHo.',
  'oHwvawavwHo',
  'oHwvawavwHo',
  'oHwvawavwHo',
  'oHsssssssHo',
  'oHwvawavwHo',
  'oHwvawavwHo',
  'oHwvAwAvwHo',
  'oHwvAwAvwHo',
  'oHsssssssHo',
  'oHwvwvwvwHo',
  '.oHvwvwvHo.',
  '.oHHHHHHHo.',
  '..ooooooo..',
], { o: OUT, H: '#e7eef2', w: '#9a6a3c', v: '#86582f', s: '#c99a62', S: '#a87a46', a: '#e0c08a', A: '#c9a26a' });
// Cangrejo de muelle: pinzas, ojos y dos pasos de patas
const DOCK_CRAB = [
  ['.oo.....oo.', 'oCCo...oCCo', '.oCoo.ooCo.', '..oRkRkRo..', '.oRRRRRRRo.', 'o.oRrrrRo.o', '.o.ooooo.o.'],
  ['.oo.....oo.', 'oCCo...oCCo', '.oCoo.ooCo.', '..oRkRkRo..', '.oRRRRRRRo.', '.ooRrrrRoo.', 'o..ooooo..o'],
].map((rows) => sprite(rows, { o: '#5a160a', C: '#ff8a55', R: '#e0552f', r: '#b3341d', k: '#111111' }));
const DOCK_CRAB_SH = DOCK_CRAB.map((f) => silhouette(f, '#2a1a10'));
const BOAT_SH = silhouette(BOAT, 'rgb(3,60,76)');
const GULL_SIT_SH = silhouette(GULL_SIT, '#023a46');
const GULL_FLY_SH = GULL_FLY.map((f) => silhouette(f, 'rgb(2,50,62)'));
// Nota musical con borde oscuro (se ve sobre agua clara y oscura)
const NOTE = sprite(['..oooo', '..oxxo', '..oxoo', '..ox..', '.oox..', 'oxxo..', 'oxxo..', '.oo...'], { o: '#2a1a10', x: '#fff1c4' });
// Radio de la esquina del muelle
const RADIO = sprite([
  '..........a.',
  '..oooooo.a..',
  '..o....oa...',
  'oooooooooooo',
  'ohhhhhhhhhro',
  'oRsSsSRddRro',
  'oRSsSsRkkRro',
  'oRsSsSRRRRro',
  'orrrrrrrrrro',
  'oooooooooooo',
], { o: '#2a1410', h: '#f07a6a', R: '#d0443a', r: '#9a2a22', s: '#3a1a14', S: '#7a3a2c', d: '#f3e2bf', k: '#e8b33a', a: '#c9d2d8' });
// Farol: apagado de día, encendido de noche
const LANTERN_ROWS = ['..o..', '.ooo.', 'oGGGo', 'oGLGo', 'oGGGo', '.ooo.'];
const LANTERN_OFF = sprite(LANTERN_ROWS, { o: '#2a1a10', G: '#b9a47a', L: '#8a7448' });
const LANTERN_ON = sprite(LANTERN_ROWS, { o: '#2a1a10', G: '#ffe07a', L: '#ffffff' });
// Toalla a rayas con flecos, red amontonada con corchos y caña de repuesto
const TOWEL = sprite([
  '.ooooo.', 'oBBBBBo', 'obbbbbo', 'oWWWWWo', 'oWWWWWo', 'oBBBBBo', 'obbbbbo', 'oWWWWWo', 'oWWWWWo', 'oBBBBBo', '.ooooo.', '.f.f.f.',
], { o: '#1f3550', B: '#4a8ad0', b: '#3a70b0', W: '#f4f6f7', f: '#d8dee2' });
const NET = (() => {
  const rows: string[] = [];
  for (let y = 0; y < 11; y++) {
    let r = '';
    for (let x = 0; x < 14; x++) {
      const inside = ((x - 6.5) / 7) ** 2 + ((y - 5) / 5.5) ** 2 < 1;
      const mesh = (x + y) % 3 === 0 || (x - y + 33) % 3 === 0;
      r += !inside ? '.' : mesh ? (y > 6 ? 'M' : 'm') : '.';
    }
    rows.push(r);
  }
  for (const [x, y] of [[1, 4], [11, 2], [6, 9], [12, 7]]) rows[y] = rows[y].slice(0, x) + 'FF' + rows[y].slice(x + 2);
  return sprite(rows, { m: '#6f957d', M: '#4d6e5a', F: '#f0a030' });
})();
const SPARE_ROD = (() => {
  const W = 22, H = 8, rows = Array.from({ length: H }, () => Array(W).fill('.'));
  for (let x = 0; x < W; x++) { const y = Math.round(1 + x * 0.22); rows[y][x] = x < 6 ? 'c' : 'k'; rows[y + 1][x] = x < 6 ? 'C' : 'K'; }
  for (const [x, y] of [[6, 3], [7, 3], [6, 4], [7, 4]]) rows[y][x] = 'r';
  rows[5][6] = 'R'; rows[5][7] = 'R';
  return sprite(rows.map((r) => r.join('')), { c: '#e0b878', C: '#b08850', k: '#f0ece0', K: '#2a1a10', r: '#c9d2d8', R: '#7d8a94' });
})();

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
/** Ganchos del modo arcade: el motor dibuja, el juego (arcade/game.ts) decide. */
export type ArcadeHooks = {
  onLanded(info: { dist: number; nearRock: boolean; x: number; y: number }): void;
  onCancel(): void; // se recogió el señuelo antes de tiempo
  onStrike(): void; // clic durante la picada
  onHold(down: boolean): void; // mantener pulsado durante la pelea
};
export type FightView = { tension: number; progress: number; run: boolean; shade: HTMLCanvasElement; len: number };

export function startSea(canvas: HTMLCanvasElement, opts: { onCatch?: (lure: LureId, item: ItemId | undefined, at: { x: number; y: number }) => void; arcade?: ArcadeHooks } = {}) {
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
  // Agua: se calcula en un Web Worker; el hilo principal solo copia el resultado y dibuja los sprites.
  const waterSeed = Math.floor(Math.random() * 1e9);
  const localWater = createWater(waterSeed); // respaldo y primer fotograma inmediato
  // varios workers, cada uno pinta una franja horizontal; juntos llegan a 24 fps también en pantallas grandes
  type Band = { w: Worker; y0: number; y1: number; buf: ArrayBuffer | null; cost: number };
  let bands: Band[] = [];
  let pending = 0, gen = 0, jobCost = 0;
  let lure: LureId = 'mosca'; // el primero de la caja
  let nextLure: LureId = 'mosca';
  let now = 0;
  // Lanzamiento: idle → reel (recoger) → windup (caña atrás) → flight (vuelo) → land (chapoteo) → idle
  // arcade: land → wait (mordisqueos) → hook (¡!) → fight (pelea) → jump (sale del agua) → idle
  type Phase = 'idle' | 'reel' | 'windup' | 'flight' | 'land' | 'bite' | 'wait' | 'hook' | 'fight' | 'jump';
  let mode: 'portfolio' | 'arcade' = 'portfolio';
  let aLure: Sprite | null = null; // sprite del señuelo arcade en el agua
  let fightV: FightView | null = null;
  let fightPos: { x: number; y: number } = { x: 0, y: 0 };
  let jumpV: { c: HTMLCanvasElement; len: number; from: { x: number; y: number }; done: () => void } | null = null;
  let nibbleAt = -9, busyUntil = 0;
  // huevos de Pascua
  let boxTaps: number[] = [], boxShake = 0, carpHop = -1;
  let carp: { x: number; y: number; at: number } | null = null;
  let smokeUntil = 0, nextSmokeAt = 14 + Math.random() * 16, lastPuff = 0;
  let puffs: { x: number; y: number; at: number }[] = [];
  let party = false;
  let confetti: { x: number; y: number; vx: number; vy: number; c: string }[] = [];
  const egg = (id: string) => dispatchEvent(new CustomEvent('sea:egg', { detail: { id } }));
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
  const sfx = (n: string, p = 1) => dispatchEvent(new CustomEvent('sea:sfx', { detail: { n, p } }));
  const PHASE_SFX: Partial<Record<Phase, string>> = { reel: 'reel', flight: 'cast', hook: 'hook', jump: 'jump' };
  const go = (ph: Phase) => { phase = ph; phaseAt = now; if (PHASE_SFX[ph]) sfx(PHASE_SFX[ph]!); };
  const ease = (p: number) => 1 - (1 - p) * (1 - p);
  const ROD = 36;
  const BITE_WAIT = 1.3; // segundos hasta que pica
  // duración total de la picada de cada señuelo
  const BITE_LEN: Record<LureId, number> = { boya: BITE_WAIT + 0.9, mosca: BITE_WAIT + 0.9, cucharilla: BITE_WAIT + 1.3, gusano: 2.85, pez: 2.2 };
  let lastLure: Pt = { x: 0, y: 0 };
  let struck = false;
  function makeSplash(x: number, y: number, n = 12, power = 1) {
    sfx('splash', power);
    if (nightCur > 0.5) for (let k = 0; k < 10; k++) sparks.push({ x: x + (Math.random() - 0.5) * 12, y: y + (Math.random() - 0.5) * 8, at: now + Math.random() * 0.3 });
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

  type Fish = { x: number; y: number; a: number; v: number; turn: number; mode: 'wander' | 'seek' | 'flee'; until: number; tail: number; guest?: boolean; leaving?: boolean };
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
    localWater.resize(W, H);
    localWater.render(performance.now() / 1000, buf); // primer fotograma sin esperar a los workers
    gen++; pending = 0; // lo que esté en vuelo es de antes del resize: se descarta
    splitBands();
    fish = Array.from({ length: 5 }, (_, i) => ({
      x: W * (0.15 + 0.7 * Math.random()), y: H * (0.1 + 0.55 * Math.random()),
      a: Math.random() * 6.283, v: 3 + Math.random() * 3, turn: i, mode: 'wander' as const, until: 0, tail: Math.random() * 6,
    }));
  }
  resize();
  addEventListener('resize', resize);
  function splitBands() {
    const n = bands.length;
    bands.forEach((bd, i) => {
      bd.y0 = Math.floor((H * i) / n); bd.y1 = Math.floor((H * (i + 1)) / n);
      bd.buf = new ArrayBuffer(W * (bd.y1 - bd.y0) * 4);
      bd.w.postMessage({ type: 'resize', W, H });
    });
  }
  if (!reduced && typeof Worker !== 'undefined') {
    try {
      const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
      for (let i = 0; i < n; i++) {
        const w = new Worker(new URL('./water.worker.ts', import.meta.url), { type: 'module' });
        w.postMessage({ type: 'init', seed: waterSeed, W, H });
        const bd: Band = { w, y0: 0, y1: 0, buf: null, cost: 0 };
        w.onmessage = (e) => {
          const m = e.data;
          if (m.gen !== gen) return; // de antes de un resize
          bd.buf = m.buf; bd.cost += (m.cost - bd.cost) * 0.2;
          jobCost = Math.max(jobCost, m.cost);
          if (--pending === 0) {
            // franjas completas del mismo instante: se vuelcan juntas, sin cortes
            const px = new Uint32Array(img.data.buffer);
            for (const b of bands) if (b.buf) px.set(new Uint32Array(b.buf), b.y0 * W);
            adapt(jobCost);
          }
        };
        w.onerror = () => { bands.forEach((b) => b.w.terminate()); bands = []; }; // respaldo: hilo principal
        bands.push(bd);
      }
      splitBands();
    } catch { bands = []; }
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
        const food = nearestCrumb(f.x, f.y);
        if (food) {
          const d = Math.hypot(food.x - f.x, food.y - f.y);
          f.a = angTo(f.a, Math.atan2(food.y - f.y, food.x - f.x), Math.min(1, dt * 5));
          speed = d < 6 ? 4 : 12;
          if (d < 2.5) eat(food);
        } else if (f.leaving) speed = 14;
        else f.a += Math.sin(t * 0.5 + f.turn * 1.7) * 0.6 * dt;
      }
      if (f.mode !== 'seek' || now > f.until) {
        f.x += Math.cos(f.a) * speed * dt;
        f.y += Math.sin(f.a) * speed * dt;
      }
      if (f.mode !== 'seek' && !f.leaving) {
        // se quedan en el agua abierta, lejos del muelle (salvo para ir a por cebo)
        const maxY = crumbs.length ? dockTop - 8 : H * 0.7;
        if ((f.x < 10 && Math.cos(f.a) < 0) || (f.x > W - 20 && Math.cos(f.a) > 0)) f.a = Math.PI - f.a;
        if ((f.y < 10 && Math.sin(f.a) < 0) || (f.y > maxY && Math.sin(f.a) > 0)) f.a = -f.a;
        f.x = Math.max(4, Math.min(W - 8, f.x));
        f.y = Math.max(4, Math.min(dockTop - 4, f.y));
      }
      if (nightCur > 0.5 && Math.random() < dt * 4) sparks.push({ x: f.x - Math.cos(f.a) * 5, y: f.y - Math.sin(f.a) * 5, at: now });
      f.tail += dt * (3 + speed * 0.8);
      const frameI = [0, 1, 0, 2][Math.floor(f.tail) % 4];
      ctx.save();
      ctx.translate(Math.round(f.x), Math.round(f.y));
      ctx.rotate(Math.round(f.a / (Math.PI / 8)) * (Math.PI / 8)); // 16 direcciones
      ctx.drawImage(fishShades[frameI].c, -6, -2);
      ctx.restore();
    }
    // con cebo en el agua acuden más peces; cuando se acaba, se van
    const guests = fish.filter((f) => f.guest).length;
    if (crumbs.some((c) => c.landed) && guests < 4 && Math.random() < dt * 0.9) {
      const left = Math.random() < 0.5;
      fish.push({ x: left ? -8 : W + 8, y: 14 + Math.random() * H * 0.55, a: left ? 0 : Math.PI, v: 7 + Math.random() * 3, turn: Math.random() * 9, mode: 'wander', until: 0, tail: 0, guest: true });
    }
    if (!crumbs.length && now - lastCrumbAt > 18) for (const f of fish) if (f.guest && !f.leaving) { f.leaving = true; f.a = f.x < W / 2 ? Math.PI : 0; }
    fish = fish.filter((f) => !(f.leaving && (f.x < -16 || f.x > W + 16)));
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
    if (!gull && nextGull <= 0 && (wx === 'clear' || wI < 0.3) && nightCur < 0.6) {
      if (Math.random() < 0.6) sfx('gull');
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

  // ── Cielo: hora real (o fijada) y tiempo ──
  let timeMode: TimeMode = 'auto', weatherMode: WeatherMode = 'auto';
  let wx: Weather = reduced ? 'clear' : pickWeather(), wxWant: Weather = wx, wI = wx === 'clear' ? 0 : 1, nextWx = 240 + Math.random() * 180;
  let nightCur = -1, warmCur = 0; // -1: primer fotograma, sin transición
  let lastRain = -1;
  let ripples: { x: number; y: number; at: number }[] = [];
  let sparks: { x: number; y: number; at: number }[] = [];
  let shadeTex: HTMLCanvasElement | null = null;
  const LANTERN = { x: 50, y: 3 }; // en el muelle, esquina delantera derecha
  const inDock = (x: number, y: number) => !!dockCache && x > dockCache.x - 2 && x < dockCache.x + dockCache.c.width + 2 && y > dockCache.y - 2;

  function updateSky(dt: number) {
    const L = lightAt(hourOf(timeMode));
    if (nightCur < 0 || reduced) { nightCur = L.night; warmCur = L.warm; }
    const k = Math.min(1, dt * 1.2);
    nightCur += (L.night - nightCur) * k; warmCur += (L.warm - warmCur) * k;
    if (weatherMode === 'auto' && now > nextWx) { wxWant = pickWeather(); nextWx = now + 240 + Math.random() * 180; }
    if (reduced) { wx = wxWant; wI = wx === 'clear' ? 0 : 1; }
    else if (wxWant !== wx) { wI -= dt * 0.35; if (wI <= 0) { wI = 0; wx = wxWant; } }
    else wI = wx === 'clear' ? 0 : Math.min(1, wI + dt * 0.35);
    const rain = reduced ? 0 : wx === 'rain' ? wI * 0.6 : 0;
    if (Math.abs(rain - lastRain) > 0.04 || (rain === 0 && lastRain !== 0)) { lastRain = rain; dispatchEvent(new CustomEvent('sea:rain', { detail: { level: rain } })); }
  }
  // gotas que caen en el agua: un punto y una onda que se abre
  function drawRainWater(dt: number) {
    const rate = wx === 'rain' ? 22 * wI : 0;
    for (let n = rate * dt + Math.random(); rate > 0 && n >= 1; n--) {
      const x = Math.random() * W, y = Math.random() * H;
      if (!inDock(x, y)) ripples.push({ x, y, at: now });
    }
    ripples = ripples.filter((r) => now - r.at < 0.5);
    for (const r of ripples) {
      const q = (now - r.at) / 0.5;
      if (q < 0.25) put(r.x, r.y, `rgba(240,252,255,${0.95 - q})`);
      else ring(r.x, r.y, 1 + q * 3, 0.7 + q * 2, 0.9 * (1 - q));
      if (nightCur > 0.5 && q < 0.05 && Math.random() < 0.25) sparks.push({ x: r.x, y: r.y, at: now });
    }
  }
  // sombras de nubes, tinte de la hora y niebla
  function drawSkyOver() {
    if (!shadeTex) shadeTex = cloudTexture(128, 32, '#0c2f40', 0.5, 3);
    const tile = (tex: HTMLCanvasElement, ox: number, oy: number, alpha: number, sc: number) => {
      const tw = tex.width * sc;
      ctx.globalAlpha = alpha;
      const x0 = -(((ox % tw) + tw) % tw), y0 = -(((oy % tw) + tw) % tw);
      for (let y = y0; y < H; y += tw) for (let x = x0; x < W; x += tw) ctx.drawImage(tex, x, y, tw, tw);
      ctx.globalAlpha = 1;
    };
    const cloudy = wx === 'rain' ? wI : 0;
    if (cloudy > 0) tile(shadeTex, now * 4, now * 1.5, cloudy * 0.25, 2);
    const n = nightCur * 0.72, st = wx === 'rain' ? wI * 0.22 : 0, wm = warmCur * 0.5;
    if (n > 0.01 || st > 0.01 || wm > 0.01) {
      const ch = (night: number, rain: number, warm: number) => Math.round(255 * (1 - n * (1 - night / 255)) * (1 - st * (1 - rain / 255)) * (1 - wm * (1 - warm / 255)));
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = `rgb(${ch(38, 150, 255)},${ch(58, 160, 170)},${ch(118, 175, 120)})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (warmCur > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,105,45,${warmCur * 0.13})`; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  // de noche: reflejo de la luna, el farol del muelle, plancton que brilla y polillas
  function drawNight() {
    if (nightCur < 0.05 || !dockCache) return;
    const a = nightCur, D = dockCache;
    ctx.globalCompositeOperation = 'lighter';
    const mx = W * 0.74;
    for (let k = 0; k < 46; k++) {
      const y = hash(k, 3, 11) * H * 0.8, spread = 4 + y * 0.09;
      const x = mx + (hash(k, 5, 13) - 0.5) * 2 * spread;
      if (inDock(x, y) || Math.sin(now * 2.2 + k * 1.7) < 0.35) continue;
      ctx.fillStyle = `rgba(200,220,255,${0.5 * a})`;
      ctx.fillRect(Math.round(x), Math.round(y), 2 + (k % 3), 1);
    }
    const lx = D.x + LANTERN.x + 1, ly = D.y + LANTERN.y + 2.5, fl = 1 + Math.sin(now * 9) * 0.04 + Math.sin(now * 23) * 0.03;
    for (const [r, al] of [[30, 0.05], [20, 0.07], [12, 0.1], [6, 0.14]] as const) {
      ctx.fillStyle = `rgba(255,180,80,${al * a})`;
      ctx.beginPath(); ctx.ellipse(lx, ly, r * fl, r * 0.8 * fl, 0, 0, 6.283); ctx.fill();
    }
    sparks = sparks.filter((sp) => now - sp.at < 1.4);
    for (const sp of sparks) {
      if (sp.at > now) continue;
      ctx.fillStyle = `rgba(110,250,255,${(1 - (now - sp.at) / 1.4) * 0.85 * a})`;
      ctx.fillRect(Math.round(sp.x), Math.round(sp.y), 1, 1);
    }
    ctx.globalCompositeOperation = 'source-over';
    if (!reduced) for (let k = 0; k < 3; k++) {
      const an = now * (1.8 + k * 0.6) + k * 2;
      put(lx + Math.cos(an) * (4 + k * 2) + Math.sin(now * 7 + k), ly - 2 + Math.sin(an * 1.3) * (3 + k), `rgba(255,240,200,${0.8 * a})`);
    }
  }
  // lluvia en el aire: rayitas sueltas, distintas en cada fotograma
  function drawRainAir() {
    const n = wx === 'rain' ? 70 * wI : 0;
    if (n <= 0) return;
    ctx.fillStyle = `rgba(225,240,255,${0.45 + 0.15 * (1 - nightCur)})`;
    for (let k = 0; k < n; k++) {
      const x = Math.round(Math.random() * (W + 20)), y = Math.round(Math.random() * H);
      ctx.fillRect(x, y, 1, 2); ctx.fillRect(x - 1, y + 2, 1, 2); ctx.fillRect(x - 2, y + 4, 1, 1);
    }
  }

  // ── Vida en el muelle: barca, gaviota posada, cangrejo y radio ──
  const BOAT_AT = { x: 1, y: 34 }; // esquina de la barca en el muelle (a la izquierda de la pasarela)
  function drawBoat() {
    const D = dockCache; if (!D) return;
    const cx = D.x + BOAT_AT.x + BOAT.w / 2, cy = D.y + BOAT_AT.y + BOAT.h / 2;
    const sway = reduced ? 0 : Math.sin(now * 0.9) * 0.05, dx = reduced ? 0 : Math.sin(now * 0.6) * 0.7;
    // cabo de la proa al pilote, con la comba según se aleja
    const bowX = cx + dx + Math.sin(sway) * 9, bowY = cy - 9, px = D.x + 17, py = D.y + 46;
    for (let i = 0; i <= 10; i++) { const q = i / 10; put(bowX + (px - bowX) * q, bowY + (py - bowY) * q + Math.sin(Math.PI * q) * (1.5 - dx * 0.5), i % 3 ? '#e8d9b0' : '#b8a578'); }
    ctx.save();
    ctx.translate(Math.round(cx + dx), Math.round(cy));
    ctx.rotate(sway);
    ctx.globalAlpha = 0.5; ctx.drawImage(BOAT_SH.c, -BOAT.w / 2 + 2, -BOAT.h / 2 + 2); ctx.globalAlpha = 1;
    ctx.drawImage(BOAT.c, -BOAT.w / 2, -BOAT.h / 2);
    ctx.restore();
    if (!reduced && Math.sin(now * 0.9) > 0.97) ring(cx + dx - 7, cy + 4, 2, 1.4, 0.4);
  }

  // gaviota que se posa en un pilote, mira alrededor y a veces roba un pez del cubo o una miga
  type Perch = { st: 'in' | 'sit' | 'steal' | 'swoop' | 'out'; x: number; y: number; fx: number; fy: number; tx: number; ty: number; at: number; dur: number; look: number; lookAt: number; carry: boolean; crumb: Crumb | null };
  let pg: Perch | null = null, nextPerch = 20 + Math.random() * 25;
  const flyTo = (g: Perch, tx: number, ty: number, st: Perch['st'], speed = 34) => {
    g.fx = g.x; g.fy = g.y; g.tx = tx; g.ty = ty; g.st = st; g.at = now; g.dur = Math.max(0.5, Math.hypot(tx - g.x, ty - g.y) / speed);
  };
  function scareGull() {
    if (!pg || pg.st === 'out' || pg.st === 'in') return;
    sfx('gull');
    flyTo(pg, pg.x < W / 2 ? -20 : W + 20, -20, 'out', 48);
  }
  function drawPerch(dt: number) {
    const D = dockCache; if (!D) return;
    if (!pg && now > nextPerch && nightCur < 0.5 && wx === 'clear') {
      const post = Math.random() < 0.5 ? D.posts[0] : D.posts[1];
      const left = Math.random() < 0.5;
      pg = { st: 'in', x: left ? -14 : W + 14, y: -10, fx: 0, fy: 0, tx: 0, ty: 0, at: now, dur: 1, look: 0, lookAt: now, carry: false, crumb: null };
      flyTo(pg, post[0], post[1] - 2, 'in');
    }
    const g = pg; if (!g) return;
    const q = Math.min(1, (now - g.at) / g.dur), e = q * q * (3 - 2 * q);
    const flying = g.st === 'in' || g.st === 'out' || g.st === 'swoop' || (g.st === 'steal' && q < 1);
    if (flying || g.st === 'steal') { g.x = g.fx + (g.tx - g.fx) * e; g.y = g.fy + (g.ty - g.fy) * e; }
    if (g.st === 'in' && q >= 1) { g.st = 'sit'; g.at = now; g.dur = 8 + Math.random() * 10; if (Math.random() < 0.5) sfx('gull'); }
    else if (g.st === 'sit' && now - g.at > g.dur) {
      const food = nearestCrumb(g.x, g.y);
      if (food && Math.hypot(food.x - g.x, food.y - g.y) < 110) { g.crumb = food; flyTo(g, food.x, food.y, 'swoop', 40); }
      else if (Math.random() < 0.55) flyTo(g, D.x + 48, D.y + 13, 'steal', 26);
      else flyTo(g, g.x < W / 2 ? -20 : W + 20, -20, 'out');
    } else if (g.st === 'steal' && q >= 1) {
      if (now - g.at > g.dur + 1.4) { g.carry = true; sfx('gull'); flyTo(g, g.x < W / 2 ? -20 : W + 20, -20, 'out', 40); }
    } else if (g.st === 'swoop' && q >= 1) {
      if (g.crumb && crumbs.includes(g.crumb)) { crumbs = crumbs.filter((c) => c !== g.crumb); ring(g.x, g.y, 2.5, 1.6, 0.7); }
      flyTo(g, g.x < W / 2 ? -20 : W + 20, -20, 'out', 44);
    } else if (g.st === 'out' && q >= 1) { pg = null; nextPerch = now + 40 + Math.random() * 50; return; }

    const z = flying ? Math.sin(Math.PI * q) * (g.st === 'swoop' ? 8 : g.st === 'steal' ? 5 : 14) + (g.st === 'out' ? q * 20 : g.st === 'in' ? (1 - q) * 20 : 0) : 0;
    if (flying) {
      const a = Math.atan2(g.ty - g.fy, g.tx - g.fx);
      const fr = Math.floor(now * 8) % 2;
      for (const [img, ox, oy, al] of [[GULL_FLY_SH[fr].c, 0, 0, 0.35], [GULL_FLY[fr].c, -z * 0.3, -z * 0.6, 1]] as const) {
        ctx.save(); ctx.globalAlpha = al; ctx.translate(Math.round(g.x + ox), Math.round(g.y + oy));
        ctx.rotate(Math.round((a + Math.PI / 2) / (Math.PI / 4)) * (Math.PI / 4)); // 8 direcciones: el sprite no se deforma
        ctx.drawImage(img, -6, -3); ctx.restore();
      }
      if (g.carry) { const cx = g.x - z * 0.3, cy = g.y - z * 0.6 - 5; rect(cx - 1, cy, 3, 1, '#c9d8b0'); put(cx + 2, cy - 1, '#c9d8b0'); put(cx + 2, cy + 1, '#c9d8b0'); }
      return;
    }
    // posada: mira a un lado y a otro, y picotea si está en el cubo
    if (now > g.lookAt) { g.look = Math.floor(Math.random() * 3) - 1; g.lookAt = now + 0.8 + Math.random() * 1.6; }
    const peck = g.st === 'steal' && q >= 1 && Math.sin(now * 14) > 0.3 ? 1 : 0;
    const x = Math.round(g.x - 4), y = Math.round(g.y - 9 - z + peck);
    ctx.globalAlpha = 0.45; ctx.drawImage(GULL_SIT_SH.c, x + 1, y + 1 + z); ctx.globalAlpha = 1;
    ctx.drawImage(GULL_SIT.c, x, y);
    // pico amarillo con la punta roja, hacia donde mira
    if (g.look === 0) { put(x + 4, y - 1, '#f2b02e'); put(x + 4, y - 2, '#d8402a'); }
    else { const bx = g.look < 0 ? x + 1 : x + 7, d = g.look < 0 ? -1 : 1; put(bx, y + 1, '#f2b02e'); put(bx + d, y + 1, '#d8402a'); }
  }

  // cangrejo que sale del agua por un pilote, cruza la pasarela y vuelve al agua
  let crab: { x: number; y: number; from: number; to: number; at: number; dur: number; pause: number } | null = null, nextCrab = 15 + Math.random() * 25;
  function drawCrab(dt: number) {
    const D = dockCache; if (!D) return;
    if (!crab && now > nextCrab) {
      const row = [40, 58, 76].filter((r) => D.y + r + 6 < H)[Math.floor(Math.random() * 2)] ?? 40;
      const l = D.x + 15, r = D.x + 47, ltr = Math.random() < 0.5;
      crab = { x: ltr ? l : r, y: D.y + row + 4, from: ltr ? l : r, to: ltr ? r : l, at: now, dur: 5 + Math.random() * 3, pause: 0.35 + Math.random() * 0.3 };
      ring(crab.x, crab.y + 2, 2, 1.4, 0.5);
    }
    const c = crab; if (!c) return;
    const q = Math.min(1, (now - c.at) / c.dur);
    // anda de lado a tirones y se para un momento a mitad, con las pinzas en alto
    const stop = Math.abs(q - c.pause) < 0.08;
    const prog = q < c.pause - 0.08 ? q : q > c.pause + 0.08 ? q - 0.16 : c.pause - 0.08;
    c.x = c.from + (c.to - c.from) * Math.min(1, prog / 0.84);
    const fr = stop ? 0 : Math.floor(now * 10) % 2;
    const x = Math.round(c.x - 5), y = Math.round(c.y - 3 - (stop && Math.sin(now * 12) > 0 ? 1 : 0));
    ctx.globalAlpha = 0.4; ctx.drawImage(DOCK_CRAB_SH[fr].c, x + 1, y + 1); ctx.globalAlpha = 1;
    ctx.drawImage(DOCK_CRAB[fr].c, x, y);
    if (q >= 1) { ring(c.x, c.y + 2, 2, 1.4, 0.5); sfx('plip'); crab = null; nextCrab = now + 30 + Math.random() * 40; }
  }

  // radio: notas que salen mientras suena (se apaga y enciende tocándola)
  let radioOn = true, notes: { x: number; y: number; at: number }[] = [], lastNote = 0;
  function drawRadio() {
    const D = dockCache; if (!D) return;
    const rx = D.x + 7, ry = D.y + 1;
    put(rx + 9, ry + 5, radioOn ? (Math.sin(now * 6) > 0 ? '#9dff8a' : '#3f9a52') : '#3a1a14'); // piloto
    if (radioOn && now - lastNote > 0.9) { notes.push({ x: rx + 7, y: ry - 6, at: now }); lastNote = now; }
    notes = notes.filter((n) => now - n.at < 2.6);
    for (const n of notes) {
      const a = now - n.at;
      ctx.globalAlpha = Math.max(0, 1 - a / 2.6);
      ctx.drawImage(NOTE.c, Math.round(n.x - a * 4 + Math.sin(a * 4) * 1.5), Math.round(n.y - a * 7));
      ctx.globalAlpha = 1;
    }
  }
  function setRadio(on: boolean) { radioOn = on; dispatchEvent(new CustomEvent('sea:radio', { detail: { on } })); }

  // ── Cebo: el cubo del muelle da migas; los peces acuden a comérselas ──
  let feeding = false, hand = { x: 0, y: 0 };
  type Crumb = { x0: number; y0: number; x: number; y: number; at: number; dur: number; landed: boolean; bob: number };
  let crumbs: Crumb[] = [], fedAt = { t: -99, x: 0, y: 0 }, lastCrumbAt = -99;
  function setFeeding(on: boolean) {
    if (feeding === on) return;
    feeding = on; canvas.style.cursor = on ? 'cell' : '';
    sfx('ui');
    dispatchEvent(new CustomEvent('sea:feed', { detail: { on } }));
  }
  function throwBait(tx: number, ty: number) {
    const x = Math.max(6, Math.min(W - 6, tx)), y = Math.max(8, Math.min(dockTop - 12, ty));
    for (let k = 0; k < 6; k++) crumbs.push({ x0: hand.x, y0: hand.y, x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 7, at: now + k * 0.03, dur: 0.5 + Math.random() * 0.15, landed: false, bob: Math.random() * 6 });
    if (crumbs.length > 60) crumbs.splice(0, crumbs.length - 60);
    lastCrumbAt = now; fedAt = { t: now, x, y };
    sfx('toss');
  }
  function nearestCrumb(x: number, y: number) {
    let best: Crumb | null = null, bd = 120;
    for (const c of crumbs) if (c.landed) { const d = Math.hypot(c.x - x, c.y - y); if (d < bd) { bd = d; best = c; } }
    return best;
  }
  function eat(c: Crumb) {
    crumbs = crumbs.filter((o) => o !== c);
    ring(c.x, c.y, 2, 1.4, 0.7);
    sfx('nom');
    if (nightCur > 0.5) for (let k = 0; k < 3; k++) sparks.push({ x: c.x + (Math.random() - 0.5) * 4, y: c.y + (Math.random() - 0.5) * 3, at: now });
  }
  function drawBait(dt: number) {
    for (const c of crumbs) {
      const e = now - c.at;
      if (e < 0) continue;
      if (!c.landed) {
        const q = Math.min(1, e / c.dur);
        put(c.x0 + (c.x - c.x0) * q, c.y0 + (c.y - c.y0) * q - Math.sin(Math.PI * q) * 14, '#f0d9a0');
        if (q >= 1) {
          c.landed = true; c.at = now; ring(c.x, c.y, 1.5, 1, 0.6); sfx('plip');
          if (nightCur > 0.5) sparks.push({ x: c.x, y: c.y, at: now });
        }
        continue;
      }
      c.x += Math.sin(now * 0.8 + c.bob) * 0.6 * dt; // flota y se mece
      if (Math.sin(now * 3 + c.bob) > -0.6) {
        ctx.globalAlpha = Math.max(0, Math.min(1, (16 - e) / 3)); // se deshace poco a poco
        put(c.x, c.y, '#e9cf8e');
        ctx.globalAlpha = 1;
      }
    }
    crumbs = crumbs.filter((c) => !c.landed || now - c.at < 16);
  }

  // ── Huevos de Pascua ──
  // Carpa: salta tres veces junto al muelle, cae de lado y se va
  function drawCarp() {
    if (!carp) return;
    const el = now - carp.at, hop = 0.75, n = 4;
    if (el > hop * n) { makeSplash(carp.x, carp.y, 14, 1); carp = null; return; }
    const i = Math.floor(el / hop), q = (el % hop) / hop;
    if (i !== carpHop) { carpHop = i; sfx('boing'); }
    const x = carp.x + Math.sin(i * 2.1) * 4, z = Math.sin(Math.PI * q) * (12 + (i % 2) * 6);
    if (q < 0.08) ring(x + 2, carp.y + 2, 2 + q * 60, 1 + q * 36, 1);
    ctx.fillStyle = 'rgba(3,70,84,0.45)';
    ctx.fillRect(Math.round(x - 6), Math.round(carp.y + 1), 12, 2);
    ctx.save();
    ctx.translate(Math.round(x), Math.round(carp.y - z));
    ctx.rotate(Math.round(((i % 2 ? 1 : -1) * Math.sin(q * Math.PI * 2) * 0.9) / (Math.PI / 8)) * (Math.PI / 8));
    if (i % 2) ctx.scale(-1, 1);
    ctx.drawImage(CARP.c, -8, -5);
    ctx.restore();
    if (q > 0.9) ring(x + 2, carp.y + 2, 4 + (q - 0.9) * 60, 2 + (q - 0.9) * 36, 1);
  }
  // Fiesta: confeti de colores que cae por toda la pantalla
  function drawParty(dt: number) {
    if (party && confetti.length < 160) for (let k = 0; k < 4; k++) confetti.push({ x: Math.random() * W, y: -4, vx: (Math.random() - 0.5) * 14, vy: 18 + Math.random() * 22, c: ['#ff5d8f', '#ffd166', '#5fd3df', '#7ee081', '#b388ff', '#ff8a3d'][Math.floor(Math.random() * 6)] });
    for (const c of confetti) { c.x += (c.vx + Math.sin(now * 3 + c.y) * 6) * dt; c.y += c.vy * dt; put(c.x, c.y, c.c); if ((Math.floor(now * 8) + Math.round(c.x)) % 2) put(c.x + 1, c.y, c.c); }
    confetti = confetti.filter((c) => c.y < H + 4);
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

    // mejillones (racimos oscuros con brillo) y algas en los pilotes, donde toca el agua
    posts.forEach(([px, py], i) => {
      const yy = py + 2;
      const mussel = (mx: number, my: number) => { R(mx, my, 2, 1, '#1a2230'); R(mx, my + 1, 1, 1, '#1a2230'); R(mx + 1, my + 1, 1, 1, '#4a6a8a'); };
      mussel(px - 2, yy + 4); mussel(px + 5, yy + 5);
      const alga = i % 2 ? px - 2 : px + 6;
      R(alga, yy + 1, 1, 1, '#7ec08a'); R(alga, yy + 2, 1, 2, '#3f8a52'); R(alga + (i % 2 ? -1 : 1), yy + 3, 1, 1, '#3f8a52');
    });
    // radio (izquierda, delante), toalla, red y caña de repuesto
    g.drawImage(RADIO.c, platX + 3, 1);
    g.drawImage(TOWEL.c, walkX + walkW - 10, platH + 4);
    g.drawImage(NET.c, walkX + 2, platH + 22);
    g.drawImage(SPARE_ROD.c, walkX + 2, platH + 35);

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
    // la caja de aparejos tiembla al tocarla
    if (now < boxShake) {
      const sx = Math.sin(now * 60) > 0 ? 1 : -1;
      ctx.fillStyle = WOOD.mid; ctx.fillRect(D.x + 8, D.y + 11, 12, 10);
      ctx.drawImage(D.c, 8, 11, 12, 10, D.x + 8 + sx, D.y + 11, 12, 10);
    }
    const dance = party ? Math.round(Math.sin(now * 10)) : 0;
    const fx = Math.floor(D.cx - FISHER.w / 2 + lean.x + dance), fy = Math.floor(top + 4 + lean.y - (party ? Math.abs(Math.sin(now * 10)) * 1.5 : 0));
    blit(shadow(FISHER), fx + 2, fy + 2);
    blit(FISHER, fx, fy);
    // de vez en cuando se fuma una pipa: cazoleta bajo el ala del sombrero y humo que se lleva el viento
    if (!reduced && now > nextSmokeAt && phase === 'idle') { smokeUntil = now + 6; nextSmokeAt = now + 30 + Math.random() * 30; }
    if (now < smokeUntil) {
      const px = fx + 4, py = fy + 11;
      put(px, py, '#5a3a22'); put(px - 1, py, '#5a3a22'); put(px - 2, py - 1, '#3a2416'); put(px - 2, py, '#3a2416');
      const glow = Math.sin(now * 3) > 0.3;
      put(px - 2, py - 1, glow ? '#ff7a3d' : '#3a2416');
      if (now - lastPuff > 0.7 && smokeUntil - now > 1) { puffs.push({ x: px - 2, y: py - 2, at: now }); lastPuff = now; }
    }
    puffs = puffs.filter((p) => now - p.at < 2.2);
    for (const p of puffs) {
      const a = now - p.at, r = 0.8 + a * 1.3;
      const x = p.x - a * 5 + Math.sin(a * 3) * 1.2, y = p.y - a * 7;
      // nubecilla redonda: filas de ancho circular, más clara en el centro
      ctx.globalAlpha = Math.max(0, 0.7 - a * 0.32);
      const R = Math.max(1, Math.round(r));
      for (let dy = -R; dy <= R; dy++) {
        const w = Math.round(Math.sqrt(Math.max(0, R * R - dy * dy)));
        ctx.fillStyle = dy < 0 && Math.abs(dy) < R ? '#f4f8f9' : '#c9d6da';
        ctx.fillRect(Math.round(x - w), Math.round(y + dy), w * 2 + 1, 1);
      }
      ctx.globalAlpha = 1;
    }

    dockTop = top;
    const hx = fx + FISHER.w - 1, hy = fy + 6; // mano
    hand = { x: hx, y: hy };
    // farol: de día apagado, de noche encendido
    {
      ctx.drawImage((nightCur > 0.3 ? LANTERN_ON : LANTERN_OFF).c, D.x + LANTERN.x - 1, D.y + LANTERN.y - 1);
    }
    if (feeding && Math.sin(now * 6) > -0.2) {
      const bx = D.x + 43, by = D.y + 11, c = '#ffd166';
      rect(bx, by, 10, 1, c); rect(bx, by + 9, 10, 1, c); rect(bx, by, 1, 10, c); rect(bx + 9, by, 1, 10, c);
    }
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
    } else if (phase === 'land' && el >= 0.5 && mode === 'arcade') {
      go('wait');
      const far = Math.hypot(Math.max(lastTip.x, W - lastTip.x), lastTip.y) || 1;
      const dist = Math.min(1, Math.hypot(spot.x - lastTip.x, spot.y - lastTip.y) / (far * 0.85));
      const nearRock = rocks.some((r) => Math.hypot(r.x - spot!.x, r.y - spot!.y) < r.s.w / 2 + 14);
      opts.arcade?.onLanded({ dist, nearRock, x: spot.x * PX, y: spot.y * PX });
    } else if (phase === 'jump' && el >= 0.95) {
      const j = jumpV; jumpV = null; busyUntil = now + 0.3;
      go('idle');
      j?.done();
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
    if (phase === 'hook') tension = 0.7;
    else if (phase === 'wait' && now - nibbleAt < 0.35) tension = 0.25;
    else if (phase === 'fight' && fightV) tension = Math.min(1, 0.35 + fightV.tension * 0.65);
    else if (phase === 'jump') tension = 0.4;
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
    const L = mode === 'arcade' && aLure ? aLure : LURES[lure];
    let lx = spot.x, ly = spot.y, lz = 0; // lz = altura sobre el agua
    let dip = 0; // cuánto se hunde la boya cuando pica
    if (phase === 'fight' && fightV) {
      // el pez tira: el señuelo se acerca al muelle según el progreso y da tirones de lado
      const ex = hx, ey = hy - 16;
      const f = fightV.progress * 0.85;
      let px = -(ey - spot.y), py = ex - spot.x;
      const pl = Math.hypot(px, py) || 1; px /= pl; py /= pl;
      const amp = fightV.run ? 4 : 1.5;
      const z = Math.sin(now * (fightV.run ? 9 : 3)) * amp + Math.sin(now * 2.3) * 1.5;
      lx = spot.x + (ex - spot.x) * f + px * z;
      ly = spot.y + (ey - spot.y) * f + py * z;
      fightPos = { x: lx, y: ly };
    } else if (phase === 'jump' && jumpV) {
      lx = jumpV.from.x; ly = jumpV.from.y;
    } else if (phase === 'idle' || phase === 'land' || phase === 'bite' || phase === 'wait' || phase === 'hook') {
      lx += Math.sin(now * 0.7) * 1.2;
      ly += Math.sin(now * 1.6) * 1;
      if (phase === 'wait' && now - nibbleAt < 0.35) { dip = Math.sin(((now - nibbleAt) / 0.35) * Math.PI) * 2.2; lx += Math.sin(now * 50) * 0.5; }
      if (phase === 'hook') { dip = 2.6 + Math.sin(pe * 28) * 0.9; lx += Math.sin(pe * 40) * 0.9; }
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
    if (phase === 'idle' || phase === 'wait' || phase === 'hook' || (phase === 'bite' && lure !== 'pez' && lure !== 'gusano')) {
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
    if (phase === 'fight' && fightV) {
      // sombra del pez bajo el agua, mirando hacia fuera (huye del muelle)
      eaten = true;
      const ang = Math.atan2(ly - hy, lx - hx);
      const sh = fightV.shade, k = fightV.len / sh.width;
      ctx.save();
      ctx.translate(Math.round(lx + 2), Math.round(ly + 2));
      ctx.rotate(Math.round(ang / (Math.PI / 4)) * (Math.PI / 4));
      ctx.globalAlpha = 0.85;
      ctx.drawImage(sh, Math.round(-fightV.len * 0.15), Math.round((-sh.height * k) / 2), Math.round(fightV.len), Math.max(2, Math.round(sh.height * k)));
      ctx.restore();
      const p = (now * (fightV.run ? 2.2 : 0.9)) % 1;
      ring(lx + 2, ly + 2, 3 + p * (fightV.run ? 12 : 6), 2 + p * (fightV.run ? 7 : 4), 1 - p);
      if (fightV.run && hash(Math.floor(now * 12), 5, 1) < 0.5) {
        for (let k2 = 0; k2 < 3; k2++) put(lx + 2 + (hash(Math.floor(now * 12), k2, 2) - 0.5) * 10, ly - 1 - hash(Math.floor(now * 12), k2, 3) * 5, '#ffffff');
      }
    }
    if (phase === 'jump' && jumpV) {
      // sale del agua en arco hasta la mano del pescador, girando
      eaten = true;
      const q = Math.min(1, pe / 0.95), e2 = ease(q);
      const x2 = jumpV.from.x + (hx - jumpV.from.x) * e2, y2 = jumpV.from.y + (hy - 2 - jumpV.from.y) * e2;
      const z = Math.sin(Math.PI * q) * (18 + jumpV.len * 0.3);
      if (q < 0.15) { ring(jumpV.from.x + 2, jumpV.from.y + 2, 3 + q * 50, 2 + q * 30, 1); ring(jumpV.from.x + 2, jumpV.from.y + 2, 2 + q * 30, 1 + q * 18, 0.7); }
      ctx.fillStyle = 'rgba(3,70,84,0.45)';
      ctx.fillRect(Math.round(x2 - jumpV.len / 3), Math.round(y2 + 2), Math.round((jumpV.len * 2) / 3), 2);
      line(lastTip.x, lastTip.y, x2, y2 - z * 0.6, 'rgba(3,70,84,0.9)');
      const k = jumpV.len / jumpV.c.width;
      ctx.save();
      ctx.translate(Math.round(x2), Math.round(y2 - z * 0.6));
      ctx.rotate(Math.round((Math.sin(q * 9) * 0.6) / (Math.PI / 8)) * (Math.PI / 8));
      ctx.drawImage(jumpV.c, Math.round(-jumpV.len / 2), Math.round((-jumpV.c.height * k) / 2), Math.round(jumpV.len), Math.max(2, Math.round(jumpV.c.height * k)));
      ctx.restore();
      for (let k2 = 0; k2 < 4; k2++) {
        const a = now * 6 + k2 * 1.57, r = jumpV.len * 0.6 + 3;
        put(x2 + Math.cos(a) * r, y2 - z * 0.6 + Math.sin(a) * r * 0.6, k2 % 2 ? '#fff1a8' : '#ffffff');
      }
    }
    if (phase === 'hook') {
      // bocadillo con exclamación sobre el señuelo
      const bx = Math.round(lx - 2), by = Math.round(ly - 14 - Math.abs(Math.sin(pe * 10)) * 2);
      ctx.fillStyle = '#1d1410'; ctx.fillRect(bx - 1, by - 1, 9, 11);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, 7, 9);
      ctx.fillStyle = '#e5484d'; ctx.fillRect(bx + 3, by + 1, 2, 5); ctx.fillRect(bx + 3, by + 7, 2, 1);
      ctx.fillStyle = '#1d1410'; ctx.fillRect(bx + 3, by + 10, 2, 1);
    }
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

  let last = 0, tickN = 0, waterCost = 0;
  // calidad adaptativa: si el agua tarda demasiado, píxeles más grandes (hasta 5 px)
  function adapt(cost: number) {
    waterCost = waterCost * 0.9 + cost * 0.1;
    // objetivo: 30 fps de agua (≈ 33 ms por fotograma en los workers; en el hilo principal, más estricto)
    if (++tickN > 30 && waterCost > (bands.length ? 30 : 20) && PX < 5) { PX++; waterCost = 0; tickN = 0; resize(); }
  }
  function frame(ms: number) {
    const t = reduced ? 0 : ms / 1000;
    now = ms / 1000;
    const paused = !reduced && document.hidden; // pestaña oculta: no se gasta nada
    // 30 fps (un fotograma de cada dos en pantallas de 60 Hz): fluido sin perder el aire de juego antiguo
    if (!paused && (reduced || ms - last > 1000 / 30 - 3)) {
      const dt = Math.min(0.1, (ms - last) / 1000);
      last = ms;
      // agua a 24 fps: si los workers terminaron, se les pide el siguiente instante
      if (reduced) localWater.render(t, buf);
      else if (bands.length) {
        if (pending === 0) {
          pending = bands.length; jobCost = 0;
          for (const bd of bands) {
            const b = bd.buf!; bd.buf = null;
            bd.w.postMessage({ type: 'frame', t, y0: bd.y0, y1: bd.y1, buf: b, gen }, [b]);
          }
        }
      } else {
        const t0 = performance.now();
        localWater.render(t, buf);
        adapt(performance.now() - t0);
      }
      ctx.putImageData(img, 0, 0);
      updateSky(reduced ? 0 : dt);
      drawFish(reduced ? 0 : dt, t);
      if (!reduced) drawBait(dt);
      drawRocks(t);
      drawBoat();
      dock(t);
      if (!reduced) { drawRadio(); drawCrab(dt); drawRainWater(dt); drawCarp(); drawPerch(dt); drawGull(dt); }
      drawSkyOver();
      drawNight();
      if (!reduced) { drawRainAir(); drawParty(dt); }
    } else if (paused) last = ms;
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
    if (reduced) {
      lure = nextLure; spot = { ...target }; lastLure = { ...target }; phase = 'idle'; frame(0);
      if (mode === 'portfolio') { if (lure === 'cucharilla') item = draw(); opts.onCatch?.(lure, lure === 'cucharilla' ? item! : undefined, { x: target.x * PX, y: target.y * PX }); }
      return;
    }
    if (mode === 'arcade' && (phase === 'wait' || phase === 'hook')) opts.arcade?.onCancel();
    reelFrom = { ...spot };
    go('reel');
  }

  // ¿el clic ha sido sobre un huevo de Pascua? (coordenadas de pixel art)
  function eggClick(x: number, y: number) {
    const D = dockCache;
    if (pg && (pg.st === 'sit' || pg.st === 'steal') && Math.hypot(x - pg.x, y - (pg.y - 4)) < 8) { scareGull(); return true; }
    if (crab && Math.hypot(x - crab.x, y - crab.y) < 8) { crab.dur = Math.max(0.3, (now - crab.at) + 0.6); crab.pause = -1; return true; }
    if (D && x >= D.x + 6 && x <= D.x + 19 && y >= D.y - 1 && y <= D.y + 10) { setRadio(!radioOn); sfx('ui'); return true; }
    if (D && x >= D.x + 42 && x <= D.x + 54 && y >= D.y + 10 && y <= D.y + 22) { setFeeding(!feeding); return true; }
    if (D && x >= D.x + 5 && x <= D.x + 23 && y >= D.y + 11 && y <= D.y + 24) {
      boxShake = now + 0.25; sfx('knock');
      boxTaps = [...boxTaps.filter((t) => now - t < 2.5), now];
      if (boxTaps.length >= 6 && !carp) {
        boxTaps = [];
        carp = { x: Math.max(12, D.x - 12), y: D.platTop + 34, at: now }; carpHop = -1;
        egg('carp');
      }
      return true;
    }
    return false;
  }

  canvas.addEventListener('click', (e) => {
    if (eggClick(e.clientX / PX, e.clientY / PX)) return;
    if (feeding && !(mode === 'arcade' && phase === 'hook')) { throwBait(e.clientX / PX, e.clientY / PX); return; }
    if (mode === 'arcade') {
      if (now < busyUntil) return; // el clic que cierra una pelea no relanza
      if (phase === 'hook') { opts.arcade?.onStrike(); return; }
      if (phase === 'idle' || phase === 'wait') cast(e.clientX / PX, e.clientY / PX);
      return;
    }
    if (phase !== 'idle' && phase !== 'bite') return;
    cast(e.clientX / PX, e.clientY / PX);
  });
  // pelea: mantener pulsado en el agua para recoger
  canvas.addEventListener('pointerdown', () => { if (mode === 'arcade' && phase === 'fight') opts.arcade?.onHold(true); });
  const letGo = () => { if (mode === 'arcade' && phase === 'fight') opts.arcade?.onHold(false); };
  addEventListener('pointerup', letGo);
  addEventListener('pointercancel', letGo);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    /** Para la demo de «Cómo está hecha»: qué franja de pantalla pinta cada worker y cuánto tarda. */
    workers() {
      return { px: PX, w: W, h: H, bands: bands.map((b) => ({ y0: b.y0 * PX, y1: b.y1 * PX, ms: b.cost })), main: bands.length ? null : waterCost };
    },
    setTime(m: TimeMode) { timeMode = m; if (reduced) frame(0); },
    setWeather(m: WeatherMode) {
      weatherMode = m; wxWant = m === 'auto' ? pickWeather() : m; nextWx = now + 240 + Math.random() * 180;
      if (reduced) frame(0);
    },
    sky() { return { night: Math.max(0, nightCur), hour: hourOf(timeMode), weather: wxWant, timeMode, weatherMode }; },
    setFeeding(on: boolean) { setFeeding(on); },
    /** Cuándo y dónde (px de pantalla) se echó cebo por última vez. */
    fed() { return { ago: now - fedAt.t, x: fedAt.x * PX, y: fedAt.y * PX }; },
    setParty(on: boolean) { party = on; if (!on) confetti = []; },
    setMode(m: 'portfolio' | 'arcade') {
      mode = m; fightV = null; jumpV = null; aLure = null;
      if (phase !== 'idle') go('idle');
      releaseSeeker();
    },
    get phase() { return phase; },
    /** Señuelo del arcade: sprite en el agua; relanza al mismo sitio si estaba esperando. */
    setArcadeLure(sp: Sprite) {
      aLure = sp;
      if (phase === 'wait' && spot) cast(spot.x, spot.y);
    },
    /** Pide un lanzamiento (para jugar con teclado): a un punto aleatorio por delante. */
    castRandom() {
      if (phase !== 'idle' && phase !== 'wait') return;
      cast(W * (0.15 + Math.random() * 0.7), Math.max(10, dockTop - 30 - Math.random() * (dockTop - 40)));
    },
    nibble() { if (phase === 'wait') nibbleAt = now; },
    hook() { if (phase === 'wait') { go('hook'); scareAndAttract(spot!.x, spot!.y); } },
    fight(v: FightView) { if (phase === 'hook' || phase === 'fight') { if (phase === 'hook') go('fight'); fightV = v; } },
    caught(c: HTMLCanvasElement, len: number, done: () => void) {
      jumpV = { c, len, from: { ...fightPos }, done };
      spot = { x: fightPos.x, y: Math.min(fightPos.y, dockTop - 24) };
      fightV = null; makeSplash(fightPos.x, fightPos.y, 16, 1.3); releaseSeeker();
      go('jump');
    },
    /** El pez se escapa (o rompe el sedal): chapoteo y el señuelo vuelve a flotar. */
    escape(snap: boolean) {
      const at = phase === 'fight' ? fightPos : spot!;
      fightV = null; busyUntil = now + 0.3;
      makeSplash(at.x, at.y, snap ? 18 : 10, snap ? 1.4 : 0.8);
      spot = { x: at.x, y: Math.min(at.y, dockTop - 24) };
      releaseSeeker();
      go('idle');
    },
    setLure(id: LureId) {
      nextLure = id;
      if ((phase === 'idle' || phase === 'bite') && spot) cast(spot.x, spot.y);
      else lure = id;
    },
  };
}
