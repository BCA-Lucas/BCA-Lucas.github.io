// Agua del mar: dos capas de cáusticas Voronoi, zonas profundas con dithering Bayer y sombras de nubes.
// Módulo sin DOM: se ejecuta en un Web Worker (water.worker.ts) y, como respaldo, en el hilo principal.

// ── Paleta ────────────────────────────────────────────────────────────────
const hex = (h: number) => (255 << 24) | ((h & 0xff) << 16) | (h & 0xff00) | (h >> 16);
// rampa del agua, de lo más profundo a la espuma
const RAMP = [0x04415a, 0x05607a, 0x067a8f, 0x048d9f, 0x11aec1, 0x5fd3df, 0xd4f9ff, 0xffffff].map(hex);
const BASE = 4; // agua normal (#11aec1, el color de la referencia)
const FOAM = 6;
const GLINT = 7;

// Matriz Bayer 4×4 para degradados tramados
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

// ── Ruido ─────────────────────────────────────────────────────────────────
const N = 64;
const grid = new Float32Array(N * N);

const smooth = (t: number) => t * t * (3 - 2 * t);
function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = smooth(x - xi), yf = smooth(y - yi);
  const x0 = xi & 63, y0 = yi & 63; // N = 64: la máscara sustituye a los módulos
  const x1 = (x0 + 1) & 63, y1 = (y0 + 1) & 63;
  const a = grid[y0 * N + x0], b = grid[y0 * N + x1];
  const c = grid[y1 * N + x0], d = grid[y1 * N + x1];
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}
const hash = (x: number, y: number, s: number) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

/** Crea un renderizador de agua. Con la misma semilla, el worker y el hilo principal pintan lo mismo. */
export function createWater(seed: number) {
  // rejilla de ruido determinista a partir de la semilla
  for (let i = 0; i < grid.length; i++) grid[i] = hash(i, 7, seed);
  let W = 0, H = 0;
  let buf = new Uint32Array(0);
  // Buffers: valores por píxel y una rejilla a media resolución para el ruido lento
  let E = new Float32Array(0), FWp = new Float32Array(0);
  let cw = 0, chh = 0;
  let DN = new Float32Array(0), CL = new Float32Array(0), WX = new Float32Array(0), WY = new Float32Array(0), FWc = new Float32Array(0);
  let ET = new Float32Array(0), ED = new Float32Array(0); // Voronoi en la rejilla gruesa
  let qw = 0, qh = 0; // rejilla de 4×4 para lo más lento
  let Q = new Float32Array(0); // 6 valores por nodo: profundidad, nubes, grosor, ondulación x/y, Voronoi profundo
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
    const cell = L.cell, gw = L.gw, gh = L.gh, pts = L.pts;
    const gx = Math.floor(x / cell) + 2;
    const gy = Math.floor((y - L.t * L.drift) / cell) + 2 + L.oy;
    let f1 = 1e9, f2 = 1e9;
    for (let j = gy - 1; j <= gy + 1; j++) {
      if (j < 0 || j >= gh) continue;
      for (let i = gx - 1; i <= gx + 1; i++) {
        if (i < 0 || i >= gw) continue;
        const k = (j * gw + i) * 2;
        const dx = x - pts[k], dy = y - pts[k + 1];
        const d = dx * dx + dy * dy;
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
      }
    }
    return Math.sqrt(f2) - Math.sqrt(f1);
  }

  function allocWater() {
    E = new Float32Array(W * H); FWp = new Float32Array(W * H);
    cw = (W >> 1) + 2; chh = (H >> 1) + 2;
    DN = new Float32Array(cw * chh); CL = new Float32Array(cw * chh);
    WX = new Float32Array(cw * chh); WY = new Float32Array(cw * chh); FWc = new Float32Array(cw * chh);
    ET = new Float32Array(cw * chh); ED = new Float32Array(cw * chh);
    qw = (W >> 2) + 3; qh = (H >> 2) + 3; Q = new Float32Array(qw * qh * 6);
  }

  function water(t: number) {
    const top = layer(34, 1, 11, t, 1.2);
    const deep = layer(52, 0.5, 31, t, 0.5);
    const tick = Math.floor(t * 3);
    // 1a) lo más lento (profundidad, nubes, grosor de espuma, ondulación, Voronoi profundo) cada 4×4 píxeles
    for (let qy = 0; qy < qh; qy++) {
      const y = qy * 4;
      for (let qx = 0; qx < qw; qx++) {
        const x = qx * 4, o = (qy * qw + qx) * 6;
        const wxv = (noise(x * 0.05, y * 0.05 + t * 0.2) - 0.5) * 8, wyv = (noise(x * 0.05 + 17, y * 0.05 - t * 0.2) - 0.5) * 8;
        Q[o] = noise(x * 0.018 + 3, y * 0.018 + t * 0.02) - 0.18 * (1 - y / H);
        Q[o + 1] = noise(x * 0.012 - t * 0.12, y * 0.012 + t * 0.05);
        Q[o + 2] = 1.1 + noise(x * 0.07 + 40, y * 0.07 + t * 0.2) * 2.6;
        Q[o + 3] = wxv; Q[o + 4] = wyv;
        Q[o + 5] = edge(deep, x + wxv, y + wyv);
      }
    }
    // 1b) rejilla de 2×2: interpola lo anterior y calcula el Voronoi de la espuma, que sí necesita detalle
    for (let cy = 0; cy < chh; cy++) {
      const y = cy * 2, qy = cy >> 1, fy = (cy & 1) * 0.5;
      for (let cx = 0; cx < cw; cx++) {
        const x = cx * 2, k = cy * cw + cx, qx = cx >> 1, fx = (cx & 1) * 0.5;
        const o00 = (qy * qw + qx) * 6, o10 = o00 + 6, o01 = o00 + qw * 6, o11 = o01 + 6;
        const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
        DN[k] = Q[o00] * w00 + Q[o10] * w10 + Q[o01] * w01 + Q[o11] * w11;
        CL[k] = Q[o00 + 1] * w00 + Q[o10 + 1] * w10 + Q[o01 + 1] * w01 + Q[o11 + 1] * w11;
        FWc[k] = Q[o00 + 2] * w00 + Q[o10 + 2] * w10 + Q[o01 + 2] * w01 + Q[o11 + 2] * w11;
        WX[k] = Q[o00 + 3] * w00 + Q[o10 + 3] * w10 + Q[o01 + 3] * w01 + Q[o11 + 3] * w11;
        WY[k] = Q[o00 + 4] * w00 + Q[o10 + 4] * w10 + Q[o01 + 4] * w01 + Q[o11 + 4] * w11;
        ED[k] = Q[o00 + 5] * w00 + Q[o10 + 5] * w10 + Q[o01 + 5] * w01 + Q[o11 + 5] * w11;
        ET[k] = edge(top, x + WX[k], y + WY[k]);
      }
    }
    // 2) píxel a píxel: solo los dos Voronoi y la decisión de color
    for (let y = 0; y < H; y++) {
      const row = (y >> 1) * cw, fy = (y & 1) * 0.5;
      for (let x = 0; x < W; x++) {
        const k = row + (x >> 1), i = y * W + x, fx = (x & 1) * 0.5;
        // interpolación bilineal entre los 4 nodos de la rejilla
        const a0 = ET[k] + (ET[k + 1] - ET[k]) * fx, a1 = ET[k + cw] + (ET[k + cw + 1] - ET[k + cw]) * fx;
        const e = a0 + (a1 - a0) * fy;
        const b0 = ED[k] + (ED[k + 1] - ED[k]) * fx, b1 = ED[k + cw] + (ED[k + cw + 1] - ED[k + cw]) * fx;
        const ed = b0 + (b1 - b0) * fy;
        const bz = BAYER[(y & 3) * 4 + (x & 3)];
        const dither = (bz - 0.5) * 0.06;
        const dn = DN[k];
        let idx = BASE;
        if (dn < 0.42 + dither) idx = 3;
        if (dn < 0.32 + dither) idx = 2;
        if (dn < 0.22 + dither) idx = 1;

        if (ed < 1.1 && idx < 5) idx += 1; // cáusticas profundas
        const fw = FWc[k];
        E[i] = e; FWp[i] = fw;
        if (e < fw - 1.1) idx = hash(x, y, tick) < 0.03 ? GLINT : FOAM;
        else if (e < fw) idx = bz < 0.5 ? FOAM : 5;
        else if (e < fw + 1.4) { if (hash(x, y, tick) < 0.18) idx = FOAM; }
        else if (y >= 3 && x >= 1) {
          // sombra de la espuma: se lee el valor ya calculado arriba a la izquierda
          const j = i - 3 * W - 1, s = E[j], fs = FWp[j];
          if (s < fs - 0.6) idx -= 1;
          else if (s < fs + 0.8 && bz < 0.45) idx -= 1;
        }

        if (idx < FOAM && CL[k] > 0.68 + (bz - 0.5) * 0.08) idx -= 1; // nubes
        if (idx < 0) idx = 0;
        buf[i] = RAMP[idx];
      }
    }
  }


  return {
    /** Reserva los buffers para un tamaño nuevo (en píxeles de pixel art). */
    resize(w: number, h: number) { W = w; H = h; allocWater(); },
    /** Pinta el agua del instante t en `out` (RGBA empaquetado en Uint32). */
    render(t: number, out: Uint32Array) { buf = out; water(t); },
  };
}
