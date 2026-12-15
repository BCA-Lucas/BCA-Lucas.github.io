// Sprites de las especies del modo arcade, generados por código a partir de species.ts.
// Peces de perfil (cuerpo + aletas + cola + dibujo) y formas especiales (pulpo, calamar, raya, morena…).
import { grid, set, get, outline, toSprite, lit, h2, vnoise, disc, ellipse, seg, type Grid, type Sprite } from '../pixel';
import type { Art, Pattern, Species } from './species';

// ── color ──
const rgb = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const hex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export function shade(c: string, k: number) {
  const [r, g, b] = rgb(c);
  return k <= 1 ? hex(r * k, g * k, b * k) : hex(r + (255 - r) * (k - 1), g + (255 - g) * (k - 1), b + (255 - b) * (k - 1));
}
const ramp = (c: string) => [shade(c, 0.6), shade(c, 0.78), c, shade(c, 1.18)];
const mix = (a: string, b: string, t: number) => { const A = rgb(a), B = rgb(b); return hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bz = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];

function seedOf(id: string) { let s = 7; for (const ch of id) s = (s * 31 + ch.charCodeAt(0)) | 0; return Math.abs(s); }

/** Dibujo de piel: devuelve un color si el patrón cubre este punto (u a lo largo, ny de -1 arriba a 1 abajo). */
function pattern(pats: Pattern[] | undefined, u: number, ny: number, x: number, y: number, seed: number): string | null {
  if (!pats) return null;
  let out: string | null = null;
  for (const p of pats) {
    if (p.t === 'vbands') {
      const a = p.from ?? 0.15, b = p.to ?? 0.85;
      if (u < a || u > b) continue;
      const q = ((u - a) / (b - a)) * p.n * 2 - 0.5; // bandas centradas
      const f = q - Math.floor(q);
      const inBand = Math.floor(q) % 2 === 0 && Math.floor(q) >= 0;
      if (inBand) out = p.edge && (f < 0.14 || f > 0.86) ? p.edge : p.c;
    } else if (p.t === 'hlines') {
      for (const y0 of p.ys) {
        const yy = y0 + (p.wave ? Math.sin(u * 18) * p.wave : 0);
        if (Math.abs(ny - yy) < (p.w ?? 0.08)) out = p.c;
      }
    } else if (p.t === 'spots') {
      if (p.upper && ny > 0.1) continue;
      const sz = p.size ?? 1;
      if (h2(Math.floor(x / sz), Math.floor(y / sz), seed + 3) < p.d) out = p.c;
    } else if (p.t === 'mackerel') {
      if (ny < -0.05 && Math.sin(u * 44 + ny * 10 + Math.sin(u * 9) * 2) > 0.45) out = p.c;
    } else if (p.t === 'dot') {
      if (Math.hypot((u - p.u) * 40, (ny - p.ny) * 9) < p.r) out = p.c;
    } else if (p.t === 'saddle') {
      if (Math.abs(u - p.u) < p.w) out = p.c;
    } else if (p.t === 'bar') {
      if (Math.abs(u - p.u) < 0.03 && ny < -0.2) out = p.c;
    }
  }
  return out;
}

function eye(g: Grid, x: number, y: number, big: boolean) {
  if (big) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) set(g, x + dx, y + dy, '#f4f1e6');
    set(g, x, y, '#111'); set(g, x + 1, y, '#111'); set(g, x, y + 1, '#111'); set(g, x + 1, y + 1, '#111');
    set(g, x - 1, y - 1, '#ffffff');
  } else {
    set(g, x, y, '#f4f1e6'); set(g, x + 1, y, '#111'); set(g, x, y + 1, '#111'); set(g, x + 1, y + 1, '#111');
  }
}

// ── pez de perfil ──
function sideFish(a: Art, seed: number): Sprite {
  const L = a.len ?? 32, hh = Math.max(3, Math.round((L * (a.hgt ?? 0.3)) / 2));
  const front = a.bill ? Math.round(L * 0.32) : 1;
  const padT = Math.ceil(hh * (a.dorsal === 'sail' ? 1.3 : 0.8)) + (a.lure ? 6 : 2), padB = Math.ceil(hh * (a.fan ? 1.2 : 0.7)) + 2;
  const W = front + L + 3, H = padT + hh * 2 + padB;
  const g = grid(W, H);
  const cy = padT + hh, x0 = front + 1, xb = 0.8, peak = a.peak ?? 0.38;
  const top = a.top ?? '#557', side = a.side ?? '#99a', belly = a.belly ?? '#eee', fin = a.fin ?? side;
  const finR = ramp(fin);
  const prof = (u: number) => (u < peak ? Math.sqrt(Math.max(0, 1 - ((peak - u) / peak) ** 2)) : 1 - ((u - peak) / (1 - peak)) ** 1.6 * 0.72);
  const edgeAt = (x: number) => { const u = (x - x0) / (L * xb); return u >= 0 && u <= 1 ? prof(u) * hh : 0; };

  // aletas detrás del cuerpo
  const fins = (u0: number, u1: number, hgt: number, up: boolean, spiny: boolean) => {
    for (let x = Math.floor(x0 + L * xb * u0); x <= x0 + L * xb * u1; x++) {
      const t = (x - (x0 + L * xb * u0)) / (L * xb * (u1 - u0));
      const h = hgt * (a.dorsal === 'long' || a.dorsal === 'crest' ? 0.75 + 0.25 * Math.sin(t * Math.PI) : Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5) * (1 - t * 0.55));
      const base = edgeAt(x);
      for (let k = 0; k < h; k++) {
        const y = up ? cy - base - k : cy + base + k;
        if (spiny && x % 3 !== 0 && k > h * 0.55) continue; // espinas
        const c = a.fan && (x + k) % 3 === 0 ? '#f6ece2' : finR[k > h * 0.6 ? 3 : 2];
        set(g, x, y, c);
      }
    }
  };
  const dh = hh * (a.dorsal === 'sail' ? 1.25 : a.dorsal === 'crest' ? 0.5 : 0.65);
  if (a.dorsal === 'two') { fins(0.3, 0.48, dh * 0.9, true, true); fins(0.58, 0.74, dh * 0.6, true, false); }
  else if (a.dorsal === 'long') fins(0.25, 0.92, dh * 0.45, true, false);
  else if (a.dorsal === 'sail') fins(0.18, 0.55, dh, true, !!a.fan);
  else if (a.dorsal === 'spiny') { fins(0.28, 0.6, dh, true, true); fins(0.6, 0.8, dh * 0.55, true, false); }
  else fins(0.32, 0.6, dh * 0.85, true, false);
  fins(0.6, 0.78, hh * 0.45, false, false); // anal
  if (a.lobes) { fins(0.66, 0.78, hh * 0.6, true, false); fins(0.62, 0.74, hh * 0.6, false, false); }

  // cola
  const t0 = x0 + L * xb, tl = L * (1 - xb);
  for (let x = Math.floor(t0); x <= x0 + L; x++) {
    const t = (x - t0) / tl;
    let spread = hh * (0.28 + t * 0.85), notch = 0;
    if (a.tail === 'fork') notch = Math.max(0, t - 0.3) * hh * 1.1;
    else if (a.tail === 'lunate') { spread = hh * (0.2 + t * 1.25); notch = Math.max(0, t - 0.15) * hh * 1.5; }
    else if (a.tail === 'round') {
      // abanico: se abre desde el pedúnculo y el borde final es un arco
      spread = hh * (0.26 + 0.42 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5));
      if (t > 0.72) spread *= Math.sqrt(Math.max(0, 1 - ((t - 0.72) / 0.3) ** 2));
    }
    else if (a.tail === 'pointed') spread = hh * 0.6 * Math.sin((1 - t * 0.9) * Math.PI * 0.5);
    else if (a.tail === 'tri') { spread = hh * (0.3 + t * 0.6); notch = t > 0.5 ? hh * 0.25 : 0; }
    for (let dy = -Math.ceil(spread); dy <= spread; dy++) {
      if (Math.abs(dy) < notch && !(a.tail === 'tri' && Math.abs(dy) < 2)) continue;
      const ray = Math.abs(dy) / Math.max(1, spread) * 4;
      set(g, x, cy + dy, finR[Math.abs(ray - Math.round(ray)) < 0.18 && t > 0.2 ? 1 : t > 0.75 ? 3 : 2]);
    }
  }

  // cuerpo
  for (let x = x0; x < t0 + 1; x++) {
    const u = (x - x0) / (L * xb), e = edgeAt(x);
    if (e < 0.5) continue;
    for (let y = Math.floor(cy - e); y <= cy + e; y++) {
      const ny = (y + 0.5 - cy) / e;
      if (Math.abs(ny) > 1) continue;
      const d = bz(x, y) * 0.3 - 0.15;
      let c = ny + d < -0.3 ? top : ny + d < 0.35 ? side : belly;
      const p = pattern(a.pat, u, ny, x, y, seed);
      if (p) c = p;
      c = lit(ramp(c), -0.25, ny * 0.95, Math.sqrt(Math.max(0, 1 - ny * ny)), x, y);
      // escamas: un punteado suave
      if (!p && ((x * 3 + y * 5) % 7 === 0) && ny < 0.5) c = shade(c, 1.08);
      set(g, x, y, c);
    }
  }
  // opérculo (línea de las agallas)
  const gx = Math.round(x0 + L * 0.2);
  for (let y = Math.round(cy - edgeAt(gx) * 0.7); y <= cy + edgeAt(gx) * 0.7; y++) if (get(g, gx, y)) set(g, gx + Math.round(Math.abs(y - cy) * 0.25), y, shade(side, 0.7));
  // aleta pectoral
  const px0 = Math.round(x0 + L * 0.24), py0 = Math.round(cy + hh * 0.2);
  const pl = a.fan ? hh * 1.6 : hh * 0.6;
  for (let i = 0; i < pl; i++) for (let k = 0; k <= Math.min(i * 0.5, a.fan ? 5 : 2); k++) set(g, px0 + i, py0 + k + (a.fan ? i * 0.5 : i * 0.15), a.fan && (i + k) % 2 ? '#f6ece2' : finR[1]);
  // pínulas del atún / caballa
  if (a.finlets) for (let x = Math.round(t0 - L * 0.14); x < t0; x += 2) { set(g, x, Math.round(cy - edgeAt(x) - 1), '#f2c94c'); set(g, x, Math.round(cy + edgeAt(x) + 1), '#f2c94c'); }
  // pico del pez espada
  if (a.bill) seg(g, 1, cy - 1, x0 + 1, cy - 1, shade(top, 1.1)), seg(g, 2, cy, x0 + 1, cy, shade(top, 0.8));
  // ojo y boca
  const ex = Math.round(x0 + Math.max(2, L * 0.1)), ey = Math.round(cy - hh * 0.3);
  eye(g, ex, ey, !!a.bigEye || L > 40);
  set(g, x0, Math.round(cy + hh * 0.1), shade(top, 0.4));
  if (a.teeth) for (let i = 0; i < 4; i++) set(g, x0 + 1 + i, Math.round(cy + hh * 0.15) + (i % 2), '#ffffff');
  if (a.barbels) { const by = Math.round(cy + hh * 0.35); set(g, x0 + 1, by + 1, '#f6e6c8'); set(g, x0, by + 2, '#f6e6c8'); set(g, x0 + 3, by + 1, '#f6e6c8'); set(g, x0 + 2, by + 2, '#f6e6c8'); }
  // farolillo del rape
  if (a.lure) {
    const lx = x0 + 4;
    for (let i = 0; i < 7; i++) set(g, lx + Math.sin(i * 0.5) * 1.5, cy - hh - i + 1, shade(top, 0.8));
    disc(g, lx + 2, cy - hh - 7, 1.6, () => ['#a8e86a', '#d4ff7a', '#f2ffb8', '#ffffff']);
  }
  outline(g, shade(top, 0.35));
  return toSprite(g);
}

// ── formas especiales ──
function flat(a: Art, seed: number): Sprite {
  const L = a.len ?? 34, R = Math.round((L * (a.hgt ?? 0.45)) / 2);
  const W = L + 6, H = R * 2 + 8, cx = W / 2 - 2, cy = H / 2;
  const g = grid(W, H);
  const top = a.top ?? '#876', fr = ramp(a.fin ?? top);
  // aleta continua alrededor (franja de 2 px)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const nx = (x + 0.5 - cx) / (L / 2 - 1), ny = (y + 0.5 - cy) / R;
    const q = nx * nx + ny * ny;
    if (q <= 1.25 && q > 1 && nx < 0.92) set(g, x, y, fr[(x + y) % 3 === 0 ? 3 : 1]);
    if (q > 1) continue;
    let c = pattern(a.pat, (nx + 1) / 2, ny, x, y, seed) ?? top;
    c = lit(ramp(c), nx * 0.5, ny * 0.8, Math.sqrt(1 - q), x, y);
    set(g, x, y, c);
  }
  // cola pequeña
  const tx0 = Math.round(cx + L / 2 - 2);
  for (let x = tx0; x < W - 1; x++) {
    const k = x - tx0, w = 1.5 + k * 0.9 - (k > 3 ? (k - 3) * 0.6 : 0);
    for (let dy = -w; dy <= w; dy++) set(g, x, cy + dy, fr[Math.abs(dy) % 2 < 1 ? 2 : 1]);
  }
  // los dos ojos en el mismo lado
  eye(g, Math.round(cx - L * 0.3), Math.round(cy - R * 0.45), false);
  eye(g, Math.round(cx - L * 0.22), Math.round(cy - R * 0.1), false);
  outline(g, shade(top, 0.35));
  return toSprite(g);
}

function ray(a: Art, seed: number, manta = false): Sprite {
  const S = manta ? 48 : 40, g = grid(S, S), c0 = S / 2, cy = S * 0.42;
  const top = a.top ?? '#987';
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (x + 0.5 - c0) / (S * 0.46), dy = (y + 0.5 - cy) / (S * 0.3);
    // rombo con alas curvas
    const r = Math.abs(dx) + Math.abs(dy) * (manta ? 1.1 : 0.9) - (manta ? 0.25 * (1 - Math.abs(dx)) * Math.max(0, -dy) : 0);
    if (r > 1 || (manta && dy > 0.75)) continue;
    let c = pattern(a.pat, dx, dy, x, y, seed) ?? top;
    if (manta && r > 0.85) c = a.belly ?? '#eee';
    c = lit(ramp(c), dx * 0.6, dy * 0.6, Math.max(0.2, 1 - r), x, y);
    set(g, x, y, c);
  }
  // cola larga
  for (let i = 0; i < S * 0.45; i++) set(g, c0 + Math.sin(i * 0.25) * 1.2, cy + S * 0.28 + i, shade(top, 0.8));
  if (!manta) for (let i = 0; i < 6; i++) set(g, c0 + (i % 2 ? 1 : -1), cy - 4 + i * 3, '#e8d8b0'); // espinas
  if (manta) { for (const d of [-1, 1]) { set(g, c0 + d * 4, cy - S * 0.3, top); set(g, c0 + d * 4, cy - S * 0.3 - 1, top); set(g, c0 + d * 5, cy - S * 0.3 - 2, top); } }
  eye(g, Math.round(c0 - 4), Math.round(cy - S * 0.12), false); eye(g, Math.round(c0 + 3), Math.round(cy - S * 0.12), false);
  outline(g, shade(top, 0.35));
  return toSprite(g);
}

function eel(a: Art, seed: number): Sprite {
  const L = a.len ?? 52, W = L + 4, H = 22, g = grid(W, H);
  const top = a.top ?? '#665', side = a.side ?? top, fr = ramp(a.fin ?? side);
  const yAt = (x: number) => H / 2 + Math.sin(x * 0.17) * 3.5;
  const rAt = (x: number) => { const u = x / L; return 3.2 * Math.min(1, u * 5) * (1 - Math.max(0, u - 0.6) * 1.4); };
  // cresta / aleta dorsal continua
  for (let x = 6; x < L; x++) {
    const h = a.dorsal === 'crest' ? (x < 12 ? 6 : 2) : 1.5;
    for (let k = 0; k < h; k++) set(g, x + 2, yAt(x) - rAt(x) - 1 - k, fr[k > 1 ? 3 : 2]);
  }
  for (let x = 0; x < L; x++) {
    const r = rAt(x), yc = yAt(x);
    for (let y = Math.floor(yc - r); y <= yc + r; y++) {
      const ny = (y + 0.5 - yc) / (r || 1);
      if (Math.abs(ny) > 1) continue;
      let c = pattern(a.pat, x / L, ny, x, y, seed) ?? (ny < 0 ? top : side);
      c = lit(ramp(c), 0, ny, Math.sqrt(Math.max(0, 1 - ny * ny)), x, y);
      set(g, x + 2, y, c);
    }
  }
  eye(g, 5, Math.round(yAt(3) - 2), false);
  if (a.teeth) { set(g, 3, Math.round(yAt(3) + 1), '#fff'); set(g, 5, Math.round(yAt(4) + 1), '#fff'); set(g, 2, Math.round(yAt(2) + 1), shade(top, 0.3)); }
  outline(g, shade(top, 0.35));
  return toSprite(g);
}

function octo(a: Art): Sprite {
  const g = grid(40, 40), top = a.top ?? '#b55';
  const R = ramp(top);
  // brazos ondulados
  for (let k = 0; k < 8; k++) {
    const a0 = Math.PI * 0.15 + (k / 7) * Math.PI * 0.7;
    let x = 20, y = 18;
    for (let i = 0; i < 18; i++) {
      const ang = a0 + Math.sin(i * 0.35 + k) * 0.6;
      x += Math.cos(ang) * 1; y += Math.sin(ang) * 1;
      const w = 2.4 - i * 0.12;
      for (let d = -w / 2; d <= w / 2; d += 0.5) set(g, x - Math.sin(ang) * d, y + Math.cos(ang) * d, R[(i + k) % 5 === 0 ? 1 : 2]);
      if (i % 3 === 1) set(g, x + Math.sin(ang) * w * 0.5, y - Math.cos(ang) * w * 0.5, a.belly ?? '#fcd');
    }
  }
  // cabeza (manto)
  ellipse(g, 20, 11, 7, 9, (x, y) => (h2(x, y, 4) < 0.12 ? [shade(top, 0.5), shade(top, 0.65), shade(top, 0.8), top] : R));
  eye(g, 16, 16, false); eye(g, 22, 16, false);
  outline(g, shade(top, 0.35));
  return toSprite(g);
}

function squid(a: Art, seed: number): Sprite {
  const L = a.len ?? 36, W = L + 6, H = Math.round(L * 0.5), g = grid(W, H), cy = H / 2;
  const top = a.top ?? '#eaa', R = ramp(top);
  // tentáculos (a la izquierda)
  for (let k = 0; k < 6; k++) {
    for (let i = 0; i < L * 0.38 + (k < 2 ? L * 0.15 : 0); i++) set(g, L * 0.42 - i, cy + (k - 2.5) * 1.3 + Math.sin(i * 0.4 + k) * 1.2 * (i / 10), R[k % 2 ? 1 : 2]);
  }
  // manto
  for (let x = 0; x < L * 0.62; x++) {
    const u = x / (L * 0.62), r = (H * 0.32) * (u < 0.2 ? 0.7 + u * 1.5 : 1 - (u - 0.2) * 0.9);
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      const ny = (y + 0.5 - cy) / r;
      if (Math.abs(ny) > 1) continue;
      const c = pattern(a.pat, u, ny, x, y, seed) ?? top;
      set(g, L * 0.38 + x, y, lit(ramp(c), 0, ny, Math.sqrt(1 - ny * ny), x, y));
    }
  }
  // aletas en la punta
  const fx = L * 0.38 + L * 0.5;
  for (let i = 0; i < L * 0.14; i++) for (let k = 0; k < (L * 0.14 - i) * 0.7; k++) { set(g, fx + i, cy - H * 0.16 - k, R[3]); set(g, fx + i, cy + H * 0.16 + k, R[1]); }
  eye(g, Math.round(L * 0.42), Math.round(cy - 2), true);
  outline(g, shade(top, 0.35));
  return toSprite(g);
}

function cuttle(a: Art): Sprite {
  const g = grid(40, 26), top = a.top ?? '#975', cx = 22, cy = 13, rx = 13, ry = 7;
  const FIN = ramp(a.fin ?? '#eee');
  // brazos cortos y gruesos hacia la izquierda
  for (let k = 0; k < 5; k++) for (let i = 0; i < 8 - Math.abs(k - 2); i++) {
    set(g, cx - rx + 2 - i, cy + (k - 2) * 1.2 + Math.sin(i * 0.6 + k) * 0.6, i > 4 ? shade(top, 1.2) : shade(top, 1.05));
  }
  // faldón: aleta fina y ondulada que rodea todo el manto
  for (let y = 0; y < 26; y++) for (let x = 0; x < 40; x++) {
    const nx = (x + 0.5 - cx) / (rx + 2.2), ny = (y + 0.5 - cy) / (ry + 2.2 + Math.sin(x * 0.9) * 0.5);
    if (nx * nx + ny * ny <= 1 && nx > -0.9) set(g, x, y, FIN[(x % 3 === 0) ? 1 : 2]);
  }
  // manto con rayas de cebra suaves
  ellipse(g, cx, cy, rx, ry, (x, y, nx, ny) => {
    const z = Math.sin(x * 0.9 + ny * 3 + Math.sin(y * 0.7) * 0.8) > 0.5 && ny < 0.5;
    return ramp(z ? shade(top, 0.7) : ny > 0.5 ? shade(a.side ?? top, 1.1) : a.side ?? top);
  });
  // ojo grande con pupila en W
  disc(g, cx - rx + 4, cy - 2, 2, () => ['#d8d0b0', '#efe8cc', '#ffffff', '#ffffff']);
  set(g, cx - rx + 3, cy - 2, '#111'); set(g, cx - rx + 4, cy - 1, '#111'); set(g, cx - rx + 5, cy - 2, '#111');
  outline(g, shade(top, 0.35));
  return toSprite(g);
}

function jelly(a: Art): Sprite {
  const g = grid(30, 36), top = a.top ?? '#daf';
  for (let k = 0; k < 7; k++) for (let i = 0; i < 18; i++) set(g, 6 + k * 3 + Math.sin(i * 0.45 + k) * 1.4, 14 + i, k % 2 ? shade(top, 0.85) : a.fin ?? top);
  for (let k = 0; k < 4; k++) for (let i = 0; i < 10; i++) set(g, 11 + k * 2.5 + Math.sin(i * 0.6 + k) * 0.8, 14 + i, shade(a.fin ?? top, 1.15));
  for (let y = 2; y <= 15; y++) for (let x = 2; x <= 27; x++) {
    const nx = (x + 0.5 - 15) / 12.5, ny = (y + 0.5 - 15) / 12.5;
    if (nx * nx + ny * ny > 1 || ny > 0) continue;
    set(g, x, y, lit(ramp(nx * nx + ny * ny < 0.25 ? a.side ?? top : top), nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), x, y));
  }
  for (const [x, y] of [[11, 9], [15, 8], [19, 9]]) set(g, x, y, a.fin ?? '#a6c');
  outline(g, shade(top, 0.45));
  return toSprite(g);
}

function seahorse(a: Art): Sprite {
  const g = grid(24, 38), top = a.top ?? '#e93', R = ramp(top);
  // tronco curvado y cola en espiral
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= 22; i++) { const t = i / 22; pts.push([12 + Math.sin(t * 3) * 3, 8 + t * 20, 4.2 - t * 2.4]); }
  for (let i = 0; i < 26; i++) { const a0 = i * 0.32; pts.push([11 + Math.cos(a0) * (4 - i * 0.13) , 31 + Math.sin(a0) * (4 - i * 0.13), 1.2]); }
  for (const [px, py, r] of pts) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) set(g, px + dx, py + dy, lit(R, dx / (r || 1), dy / (r || 1), 0.6, Math.round(px + dx), Math.round(py + dy)));
  // anillos del cuerpo
  for (let i = 0; i < 22; i += 3) { const [px, py, r] = pts[i]; seg(g, px - r, py, px + r, py, shade(top, 0.75)); }
  // cabeza con hocico
  ellipse(g, 11, 6, 3.5, 3, () => R);
  seg(g, 7, 7, 2, 8, shade(top, 0.9)); seg(g, 7, 8, 2, 9, shade(top, 0.8));
  for (const [x, y] of [[11, 2], [12, 1], [13, 2], [10, 2]]) set(g, x, y, shade(top, 1.15)); // corona
  // aleta dorsal
  for (let k = 0; k < 4; k++) seg(g, 16, 14 + k, 19, 13 + k * 1.3, a.fin ?? '#fd9');
  eye(g, 10, 5, false);
  outline(g, shade(top, 0.35));
  return toSprite(g);
}

function crab(a: Art): Sprite {
  const g = grid(40, 28), top = a.top ?? '#474', cx = 20, cy = 16;
  const LEG = shade(top, 0.75), LEG2 = shade(top, 0.55);
  // cuatro patas por lado, en zigzag (codo hacia arriba y punta hacia abajo)
  for (const d of [-1, 1]) for (let k = 0; k < 4; k++) {
    const bx = cx + d * 8, by = cy - 1 + k * 1.8;
    const kx = bx + d * (5 + k * 0.5), ky = by - 2 + k * 0.6;
    const ex = kx + d * 4, ey = ky + 4 + k * 0.6;
    seg(g, bx, by, kx, ky, LEG); seg(g, bx, by + 1, kx, ky + 1, LEG2);
    seg(g, kx, ky, ex, ey, LEG); set(g, ex, ey + 1, LEG2);
  }
  // pinzas grandes hacia delante
  for (const d of [-1, 1]) {
    seg(g, cx + d * 6, cy - 4, cx + d * 10, cy - 9, LEG); seg(g, cx + d * 6, cy - 3, cx + d * 10, cy - 8, LEG2);
    ellipse(g, cx + d * 11, cy - 12, 3.4, 2.8, () => ramp(a.side ?? top));
    seg(g, cx + d * 10, cy - 15, cx + d * 9, cy - 17, shade(a.side ?? top, 0.9)); // dedo móvil
    seg(g, cx + d * 13, cy - 14, cx + d * 13, cy - 17, shade(a.side ?? top, 1.1));
  }
  // caparazón ancho y plano, con borde dentado delante
  ellipse(g, cx, cy, 10.5, 6.5, (x, y, nx, ny) => ramp(ny > 0.5 ? a.belly ?? top : h2(x, y, 2) < 0.12 ? shade(top, 0.8) : top));
  for (let i = -3; i <= 3; i++) set(g, cx + i * 3, cy - 7, shade(top, 1.1));
  // ojos sobre pedúnculos
  for (const d of [-1, 1]) { set(g, cx + d * 3, cy - 7, LEG); set(g, cx + d * 3, cy - 8, '#111'); set(g, cx + d * 3 + (d < 0 ? -1 : 1), cy - 8, '#111'); }
  outline(g, shade(top, 0.3));
  return toSprite(g);
}

function lobster(a: Art): Sprite {
  const g = grid(48, 26), top = a.top ?? '#b53', cy = 14, R = ramp(top);
  // antenas largas
  for (const d of [-1, 1]) for (let i = 0; i < 26; i++) set(g, 12 - i * 0.45, cy - 3 + d - i * (d < 0 ? 0.42 : 0.1) - Math.sin(i * 0.3), shade(a.fin ?? top, 0.9));
  // patas
  for (let k = 0; k < 4; k++) for (let i = 0; i < 5; i++) { set(g, 14 + k * 3 - i * 0.4, cy + 3 + i, shade(top, 0.7)); }
  // cefalotórax y abdomen segmentado
  ellipse(g, 17, cy, 8, 4.5, (x, y) => (h2(x, y, 9) < 0.15 ? ramp(a.fin ?? '#fc6') : R));
  for (let s = 0; s < 6; s++) ellipse(g, 26 + s * 3.2, cy + s * 0.2, 2.6, 3.8 - s * 0.35, () => (s % 2 ? ramp(a.side ?? top) : R));
  // abanico de la cola
  for (let i = 0; i < 5; i++) for (let k = -4; k <= 4; k++) if (Math.abs(k) <= 1 + i * 0.8) set(g, 44 + i * 0.6, cy + 1 + k, shade(top, 1.1));
  eye(g, 11, cy - 3, false);
  outline(g, shade(top, 0.3));
  return toSprite(g);
}

function puffer(a: Art, seed: number): Sprite {
  const g = grid(34, 32), cx = 15, cy = 16, r = 11, top = a.top ?? '#cb6';
  // espinas
  for (let k = 0; k < 22; k++) { const an = (k / 22) * 6.283; seg(g, cx + Math.cos(an) * r, cy + Math.sin(an) * r, cx + Math.cos(an) * (r + 2.5), cy + Math.sin(an) * (r + 2.5), shade(top, 0.7)); }
  // cola
  for (let i = 0; i < 6; i++) for (let k = -i * 0.6 - 1; k <= i * 0.6 + 1; k++) set(g, cx + r + 1 + i, cy + k, a.fin ?? top);
  disc(g, cx, cy, r, (x, y) => {
    const ny = (y - cy) / r;
    const p = pattern(a.pat, (x - cx) / r, ny, x, y, seed);
    return ramp(p ?? (ny > 0.25 ? a.belly ?? '#fff' : ny > -0.3 ? a.side ?? top : top));
  });
  eye(g, cx - 6, cy - 4, true);
  set(g, cx - r + 1, cy + 2, shade(top, 0.4)); set(g, cx - r + 1, cy + 3, shade(top, 0.4));
  outline(g, shade(top, 0.35));
  return toSprite(g);
}

function mola(a: Art): Sprite {
  const g = grid(40, 52), cx = 18, cy = 26, top = a.top ?? '#889';
  // aletas dorsal y anal altas
  for (let i = 0; i < 16; i++) { const w = 4 - i * 0.18; for (let d = -w; d <= w; d++) { set(g, cx + 6 + d - i * 0.15, cy - 13 - i, ramp(a.fin ?? top)[2]); set(g, cx + 6 + d - i * 0.15, cy + 13 + i, ramp(a.fin ?? top)[1]); } }
  ellipse(g, cx, cy, 14, 15, (_x, _y, _nx, ny) => ramp(ny > 0.4 ? a.belly ?? '#ddd' : ny > -0.2 ? a.side ?? top : top));
  // clavus (la "cola" ondulada)
  for (let y = cy - 10; y <= cy + 10; y++) for (let x = cx + 12; x < cx + 16 + Math.sin(y * 0.8) * 1.5; x++) set(g, x, y, ramp(a.fin ?? top)[3]);
  eye(g, cx - 9, cy - 4, true);
  set(g, cx - 14, cy + 1, shade(top, 0.4));
  for (let y = cy - 3; y <= cy + 3; y++) set(g, cx - 4, y, shade(top, 0.75));
  outline(g, shade(top, 0.35));
  return toSprite(g);
}

function hammer(a: Art): Sprite {
  // tiburón martillo visto desde arriba, nadando hacia la izquierda
  const g = grid(60, 30), cy = 15, top = a.top ?? '#789', R = ramp(top);
  // aletas pectorales
  for (let i = 0; i < 9; i++) for (let k = 0; k <= i * 0.8; k++) { set(g, 18 + i, cy - 3 - k - i * 0.3, R[2]); set(g, 18 + i, cy + 3 + k + i * 0.3, R[1]); }
  // cuerpo fusiforme
  for (let x = 6; x < 50; x++) {
    const u = (x - 6) / 44, r = 4.5 * Math.sin(Math.min(1, u * 1.6 + 0.12) * Math.PI * 0.62) * (1 - Math.max(0, u - 0.55) * 1.6);
    for (let y = Math.floor(cy - r); y <= cy + r; y++) { const ny = (y + 0.5 - cy) / (r || 1); if (Math.abs(ny) <= 1) set(g, x, y, lit(R, 0, ny, Math.sqrt(1 - ny * ny), x, y)); }
  }
  // cola
  for (let i = 0; i < 9; i++) { set(g, 49 + i, cy - 1 - i * 0.9, R[2]); set(g, 49 + i, cy - i * 0.9, R[2]); set(g, 49 + i * 0.6, cy + 1 + i * 0.5, R[1]); }
  // martillo
  for (let y = cy - 11; y <= cy + 11; y++) for (let x = 3; x <= 7 - Math.abs(y - cy) * 0.1; x++) set(g, x, y, R[y < cy ? 3 : 2]);
  set(g, 4, cy - 11, '#111'); set(g, 4, cy + 11, '#111');
  // aleta dorsal (vista desde arriba: una franja oscura)
  for (let x = 22; x < 28; x++) set(g, x, cy, shade(top, 0.6));
  outline(g, shade(top, 0.35));
  return toSprite(g);
}

// ── basura ──
function junkArt(id: string): Sprite {
  const g = grid(28, 28);
  if (id === 'bota') {
    for (let y = 4; y < 20; y++) for (let x = 12; x < 20; x++) set(g, x, y, lit(ramp('#5a3a22'), (x - 16) / 4, 0, 0.7, x, y));
    for (let y = 18; y < 24; y++) for (let x = 4; x < 20; x++) set(g, x, y, lit(ramp('#5a3a22'), 0, (y - 21) / 3, 0.7, x, y));
    seg(g, 4, 24, 20, 24, '#2a1a10');
    for (let y = 6; y < 16; y += 3) seg(g, 12, y, 15, y + 1, '#c9a46a');
    set(g, 8, 19, '#3f7a3a'); set(g, 9, 18, '#5e9a4a'); set(g, 9, 17, '#3f7a3a'); // algas
  } else if (id === 'lata') {
    for (let y = 6; y < 23; y++) for (let x = 8; x < 20; x++) set(g, x, y, lit(ramp(y > 10 && y < 18 ? '#b5332f' : '#a8a8a0'), (x - 14) / 6, 0, 0.7, x, y));
    for (let x = 9; x < 19; x++) set(g, x, 14, '#e8e0c8');
    for (const [x, y] of [[10, 8], [17, 20], [12, 21], [18, 9]]) set(g, x, y, '#8a4a1a'); // óxido
  } else {
    for (let y = 9; y < 25; y++) for (let x = 9; x < 19; x++) set(g, x, y, lit(ramp('#4f9a6a'), (x - 14) / 5, 0, 0.7, x, y));
    for (let y = 3; y < 9; y++) for (let x = 12; x < 16; x++) set(g, x, y, lit(ramp('#4f9a6a'), (x - 14) / 2, 0, 0.7, x, y));
    for (let y = 1; y < 4; y++) for (let x = 12; x < 16; x++) set(g, x, y, '#b08a5a');
    for (let y = 12; y < 22; y++) for (let x = 11; x < 17; x++) set(g, x, y, (y + x) % 5 ? '#f2e6c4' : '#d8c8a0'); // papel enrollado
  }
  outline(g, '#1d1410');
  return toSprite(g);
}

const cache = new Map<string, Sprite>();
/** Sprite de una especie (o de basura), cacheado. */
export function speciesArt(s: Species | { id: string }): Sprite {
  if (cache.has(s.id)) return cache.get(s.id)!;
  let sp: Sprite;
  if (!('art' in s)) sp = junkArt(s.id);
  else {
    const a = s.art, seed = seedOf(s.id);
    switch (a.kind) {
      case 'flat': sp = flat(a, seed); break;
      case 'ray': sp = ray(a, seed); break;
      case 'manta': sp = ray(a, seed, true); break;
      case 'eel': sp = eel(a, seed); break;
      case 'octo': sp = octo(a); break;
      case 'squid': sp = squid(a, seed); break;
      case 'cuttle': sp = cuttle(a); break;
      case 'jelly': sp = jelly(a); break;
      case 'seahorse': sp = seahorse(a); break;
      case 'crab': sp = crab(a); break;
      case 'lobster': sp = lobster(a); break;
      case 'puffer': sp = puffer(a, seed); break;
      case 'mola': sp = mola(a); break;
      case 'hammer': sp = hammer(a); break;
      default: sp = sideFish(a, seed);
    }
  }
  cache.set(s.id, sp);
  return sp;
}

/** Silueta de un sprite en un color (para la sombra bajo el agua o las especies sin descubrir). */
export function silhouetteOf(sp: Sprite, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = sp.w; c.height = sp.h;
  const g = c.getContext('2d')!;
  g.drawImage(sp.c, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, sp.w, sp.h);
  return c;
}

/** Pinta un sprite en un canvas de la interfaz, escalado a múltiplos enteros para que el pixel art no se emborrone. */
export function paintArt(target: HTMLCanvasElement, src: HTMLCanvasElement, maxW: number, maxH: number) {
  const k = Math.max(1, Math.floor(Math.min(maxW / src.width, maxH / src.height)));
  target.width = src.width * k; target.height = src.height * k;
  const g = target.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, target.width, target.height);
  g.drawImage(src, 0, 0, target.width, target.height);
}
void mix; void vnoise;
