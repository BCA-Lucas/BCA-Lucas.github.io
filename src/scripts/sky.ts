// Cielo: hora del día (la real del visitante, o fijada) y tiempo (despejado, lluvia, tormenta, niebla).
// Aquí solo está la lógica y las texturas; sea.ts lo dibuja encima del mar.

export type TimeMode = 'auto' | 'day' | 'dusk' | 'night';
export type Weather = 'clear' | 'rain' | 'storm' | 'fog';
export type WeatherMode = 'auto' | Weather;

const FIXED_H: Record<Exclude<TimeMode, 'auto'>, number> = { day: 13, dusk: 20.1, night: 23.5 };

export function hourOf(mode: TimeMode) {
  if (mode !== 'auto') return FIXED_H[mode];
  const d = new Date();
  return d.getHours() + d.getMinutes() / 60;
}

const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Cuánta noche (0–1) y cuánta luz cálida de amanecer/atardecer (0–1) hay a una hora. */
export function lightAt(h: number) {
  const night = h < 12 ? 1 - smooth(5.5, 7.2, h) : smooth(19.6, 21.6, h);
  const warm = Math.max(Math.exp(-(((h - 20.1) / 0.9) ** 2)), Math.exp(-(((h - 6.6) / 0.8) ** 2)) * 0.8);
  return { night, warm };
}

/** Tiempo al azar, casi siempre bueno. */
export function pickWeather(): Weather {
  const r = Math.random();
  return r < 0.55 ? 'clear' : r < 0.75 ? 'rain' : r < 0.85 ? 'storm' : 'fog';
}

/** Ruido de valor periódico (enlosable), cuantizado a 4 niveles con tramado Bayer: nubes con aire de pixel art. */
export function cloudTexture(size: number, cell: number, color: string, cover: number, seed = 1, levels = 4) {
  const n = size / cell;
  const rnd = (i: number, j: number, o: number) => {
    const s = Math.sin(((i % o + o) % o) * 127.1 + ((j % o + o) % o) * 311.7 + seed * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const vn = (x: number, y: number, o: number) => {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = rnd(i, j, o), b = rnd(i + 1, j, o), c = rnd(i, j + 1, o), d = rnd(i + 1, j + 1, o);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const im = g.createImageData(size, size);
  const [r, gg, b] = [1, 3, 5].map((k) => parseInt(color.slice(k, k + 2), 16));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = vn(x / cell, y / cell, n) * 0.65 + vn((x / cell) * 2, (y / cell) * 2, n * 2) * 0.35;
    const a = Math.max(0, Math.min(1, (v - (1 - cover)) / 0.35));
    const q = Math.floor(a * levels + BAYER[(y & 3) * 4 + (x & 3)] / 16) / levels; // niveles discretos
    const k = (y * size + x) * 4;
    im.data[k] = r; im.data[k + 1] = gg; im.data[k + 2] = b; im.data[k + 3] = Math.min(1, q) * 255;
  }
  g.putImageData(im, 0, 0);
  return c;
}
