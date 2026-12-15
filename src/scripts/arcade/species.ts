// Datos del modo arcade: especies, señuelos, mejoras y basura.
// Cada especie dice dónde vive (zona y rocas), qué señuelos muerde y cómo se dibuja (ver fishart.ts).

export type Rarity = 'c' | 'u' | 'r' | 'e' | 'l';
export type Zone = 'n' | 'm' | 'f'; // cerca, media distancia, lejos del muelle
export type LureKey = 'gusano' | 'boya' | 'cucharilla' | 'mosca' | 'pez' | 'jig' | 'calamar' | 'dorado';

/** Cómo se dibuja: una forma base y unos cuantos rasgos. */
export type Art = {
  kind?: 'fish' | 'flat' | 'ray' | 'manta' | 'eel' | 'octo' | 'squid' | 'cuttle' | 'jelly' | 'seahorse' | 'crab' | 'lobster' | 'puffer' | 'mola' | 'hammer';
  len?: number; hgt?: number; peak?: number;
  top?: string; side?: string; belly?: string; fin?: string;
  tail?: 'fork' | 'round' | 'truncate' | 'lunate' | 'pointed' | 'tri';
  dorsal?: 'tri' | 'long' | 'spiny' | 'sail' | 'two' | 'crest';
  pat?: Pattern[];
  bigEye?: boolean; teeth?: boolean; barbels?: boolean; bill?: boolean; lure?: boolean; finlets?: boolean; lobes?: boolean; fan?: boolean;
};
export type Pattern =
  | { t: 'vbands'; n: number; c: string; edge?: string; from?: number; to?: number }
  | { t: 'hlines'; ys: number[]; c: string; w?: number; wave?: number }
  | { t: 'spots'; c: string; d: number; upper?: boolean; size?: number }
  | { t: 'mackerel'; c: string }
  | { t: 'dot'; u: number; ny: number; r: number; c: string }
  | { t: 'saddle'; u: number; w: number; c: string }
  | { t: 'bar'; u: number; c: string };

export type Species = {
  id: string; es: string; en: string; rar: Rarity;
  cm: [number, number]; zones: Zone[]; rock?: 'likes' | 'only';
  lures: LureKey[]; art: Art;
  hint?: [string, string]; // pista extra (es, en)
  when?: 'night' | 'storm'; // solo sale de noche o con tormenta
};

export const RARITY: Record<Rarity, { es: string; en: string; color: string; weight: number; coins: number; hp: number; str: number }> = {
  c: { es: 'Común', en: 'Common', color: '#9aa7ad', weight: 60, coins: 4, hp: 1, str: 0.2 },
  u: { es: 'Poco común', en: 'Uncommon', color: '#4fb86a', weight: 24, coins: 12, hp: 1.4, str: 0.35 },
  r: { es: 'Rara', en: 'Rare', color: '#3f8fe0', weight: 9, coins: 35, hp: 2, str: 0.55 },
  e: { es: 'Épica', en: 'Epic', color: '#b05be0', weight: 3, coins: 100, hp: 2.8, str: 0.75 },
  l: { es: 'Legendaria', en: 'Legendary', color: '#f2a516', weight: 1, coins: 400, hp: 3.6, str: 0.95 },
};

export const SPECIES: Species[] = [
  // ── Comunes ──
  { id: 'sardina', es: 'Sardina', en: 'Sardine', rar: 'c', cm: [12, 20], zones: ['n', 'm'], lures: ['boya', 'mosca', 'gusano'],
    art: { len: 30, hgt: 0.26, top: '#2f5f8a', side: '#9fb7c9', belly: '#eef3f6', fin: '#b9c8d2', tail: 'fork', pat: [{ t: 'spots', c: '#1f3f5e', d: 0.12, upper: true }] } },
  { id: 'boqueron', es: 'Boquerón', en: 'Anchovy', rar: 'c', cm: [9, 15], zones: ['n'], lures: ['boya', 'mosca'],
    art: { len: 26, hgt: 0.2, top: '#3c6f86', side: '#b9cdd8', belly: '#f2f6f8', fin: '#c9d8e0', tail: 'fork', pat: [{ t: 'hlines', ys: [0.05], c: '#eef6fa', w: 0.14 }] } },
  { id: 'caballa', es: 'Caballa', en: 'Mackerel', rar: 'c', cm: [20, 35], zones: ['m'], lures: ['cucharilla', 'boya', 'pez'],
    art: { len: 36, hgt: 0.24, top: '#1f6b5c', side: '#a8c4c0', belly: '#f1f4ef', fin: '#7fa39c', tail: 'fork', dorsal: 'two', finlets: true, pat: [{ t: 'mackerel', c: '#14332e' }] } },
  { id: 'jurel', es: 'Jurel', en: 'Horse mackerel', rar: 'c', cm: [18, 35], zones: ['m'], lures: ['cucharilla', 'gusano'],
    art: { len: 34, hgt: 0.26, top: '#3f6a7e', side: '#b7c9cf', belly: '#e9eff1', fin: '#9fb3bb', tail: 'fork', bigEye: true, pat: [{ t: 'hlines', ys: [-0.05], c: '#2c3e48', w: 0.08, wave: 0.18 }] } },
  { id: 'boga', es: 'Boga', en: 'Bogue', rar: 'c', cm: [15, 30], zones: ['n'], lures: ['gusano', 'boya'],
    art: { len: 30, hgt: 0.22, top: '#7d8f5e', side: '#c9cfa2', belly: '#eeeed8', fin: '#c8c69a', tail: 'fork', bigEye: true, pat: [{ t: 'hlines', ys: [-0.3, 0, 0.3], c: '#d8c86a', w: 0.07 }] } },
  { id: 'oblada', es: 'Oblada', en: 'Saddled bream', rar: 'c', cm: [15, 25], zones: ['n'], lures: ['boya', 'gusano', 'mosca'],
    art: { len: 30, hgt: 0.33, top: '#6d7f8c', side: '#c7d0d6', belly: '#eef2f4', fin: '#a9b6be', tail: 'fork', bigEye: true, pat: [{ t: 'saddle', u: 0.97, w: 0.06, c: '#15181a' }, { t: 'hlines', ys: [-0.4, -0.15, 0.1], c: '#9aa8b1', w: 0.05 }] } },
  { id: 'salmonete', es: 'Salmonete', en: 'Red mullet', rar: 'c', cm: [12, 25], zones: ['n', 'm'], lures: ['gusano'],
    art: { len: 32, hgt: 0.28, peak: 0.3, top: '#c9474b', side: '#e88a7c', belly: '#f6dcc8', fin: '#eaa08a', tail: 'fork', dorsal: 'two', barbels: true, pat: [{ t: 'hlines', ys: [0.0, 0.22], c: '#f2c94c', w: 0.08 }] } },
  { id: 'sargo', es: 'Sargo', en: 'White seabream', rar: 'c', cm: [20, 40], zones: ['n'], rock: 'likes', lures: ['gusano'],
    art: { len: 32, hgt: 0.42, top: '#7b8a8f', side: '#c9d1d1', belly: '#eef0ee', fin: '#9aa5a8', tail: 'fork', dorsal: 'spiny', pat: [{ t: 'vbands', n: 5, c: '#3d4547', from: 0.2, to: 0.8 }, { t: 'saddle', u: 0.97, w: 0.05, c: '#1d2224' }] } },
  { id: 'mojarra', es: 'Mojarra', en: 'Two-banded bream', rar: 'c', cm: [15, 25], zones: ['n'], rock: 'likes', lures: ['gusano', 'mosca'],
    art: { len: 30, hgt: 0.44, top: '#8f9a8c', side: '#d2d8cc', belly: '#f1f2ea', fin: '#b6bfae', tail: 'fork', dorsal: 'spiny', pat: [{ t: 'saddle', u: 0.3, w: 0.07, c: '#202522' }, { t: 'saddle', u: 0.97, w: 0.06, c: '#202522' }] } },
  { id: 'gobio', es: 'Gobio', en: 'Goby', rar: 'c', cm: [6, 12], zones: ['n'], rock: 'likes', lures: ['gusano'],
    art: { len: 24, hgt: 0.26, peak: 0.25, top: '#6b5a3e', side: '#a58e62', belly: '#e2d3ae', fin: '#b69c6c', tail: 'round', dorsal: 'two', bigEye: true, pat: [{ t: 'spots', c: '#4a3b26', d: 0.25, size: 2 }] } },
  { id: 'doncella', es: 'Doncella', en: 'Rainbow wrasse', rar: 'c', cm: [12, 20], zones: ['n'], rock: 'likes', lures: ['gusano', 'mosca'],
    art: { len: 30, hgt: 0.25, top: '#3b8a6a', side: '#5fb7a0', belly: '#f6e7c8', fin: '#e8a04a', tail: 'round', dorsal: 'long', pat: [{ t: 'hlines', ys: [-0.05], c: '#f08a3c', w: 0.16, wave: 0.12 }, { t: 'hlines', ys: [0.25], c: '#3f8fe0', w: 0.06 }] } },
  { id: 'castanuela', es: 'Castañuela', en: 'Damselfish', rar: 'c', cm: [8, 14], zones: ['n'], rock: 'only', lures: ['gusano', 'mosca'],
    art: { len: 24, hgt: 0.42, top: '#30344c', side: '#454a68', belly: '#5a6080', fin: '#3a3f5a', tail: 'fork', dorsal: 'spiny', pat: [{ t: 'spots', c: '#6a72a0', d: 0.08 }] } },
  { id: 'lisa', es: 'Lisa', en: 'Grey mullet', rar: 'c', cm: [25, 50], zones: ['n'], lures: ['boya', 'mosca'],
    art: { len: 40, hgt: 0.22, top: '#56656e', side: '#a9b4ba', belly: '#eef1f2', fin: '#8f9ba2', tail: 'fork', dorsal: 'two', pat: [{ t: 'hlines', ys: [-0.45, -0.2, 0.05, 0.3], c: '#7e8b93', w: 0.06 }] } },
  { id: 'cangrejo', es: 'Cangrejo verde', en: 'Shore crab', rar: 'c', cm: [5, 9], zones: ['n'], rock: 'likes', lures: ['gusano'],
    art: { kind: 'crab', top: '#3f7a3a', side: '#5e9a4a', belly: '#c9b36a' } },

  // ── Poco comunes ──
  { id: 'dorada', es: 'Dorada', en: 'Gilt-head bream', rar: 'u', cm: [25, 50], zones: ['m'], lures: ['gusano', 'cucharilla'],
    art: { len: 34, hgt: 0.42, top: '#5d6f7c', side: '#c4ccd2', belly: '#eef0f2', fin: '#8e9aa3', tail: 'fork', dorsal: 'spiny', pat: [{ t: 'bar', u: 0.12, c: '#f2c94c' }, { t: 'dot', u: 0.24, ny: -0.35, r: 1.6, c: '#2a2f33' }, { t: 'hlines', ys: [-0.3, -0.05, 0.2], c: '#a9b4bb', w: 0.05 }] } },
  { id: 'lubina', es: 'Lubina', en: 'Sea bass', rar: 'u', cm: [30, 70], zones: ['m'], lures: ['pez', 'cucharilla'],
    art: { len: 42, hgt: 0.27, top: '#4a5a66', side: '#b4c0c8', belly: '#f1f3f4', fin: '#8795a0', tail: 'truncate', dorsal: 'two', pat: [{ t: 'dot', u: 0.22, ny: -0.2, r: 1.3, c: '#39454f' }] } },
  { id: 'besugo', es: 'Besugo', en: 'Blackspot seabream', rar: 'u', cm: [25, 45], zones: ['m', 'f'], lures: ['gusano', 'jig'],
    art: { len: 32, hgt: 0.38, top: '#c46a5a', side: '#e8a48e', belly: '#f6e1d4', fin: '#e39a86', tail: 'fork', dorsal: 'spiny', bigEye: true, pat: [{ t: 'dot', u: 0.24, ny: -0.4, r: 2.2, c: '#2a1a18' }] } },
  { id: 'pargo', es: 'Pargo', en: 'Red porgy', rar: 'u', cm: [30, 60], zones: ['m'], lures: ['jig', 'gusano'],
    art: { len: 36, hgt: 0.4, top: '#d0686a', side: '#f0a7a0', belly: '#f9e3dc', fin: '#e88a86', tail: 'fork', dorsal: 'spiny', pat: [{ t: 'spots', c: '#7fc6ea', d: 0.07, upper: true }] } },
  { id: 'corvina', es: 'Corvina', en: 'Meagre', rar: 'u', cm: [40, 90], zones: ['m'], lures: ['pez', 'jig'],
    art: { len: 44, hgt: 0.28, top: '#6f6f5c', side: '#b4ae94', belly: '#e9e4d2', fin: '#9a8e6a', tail: 'pointed', dorsal: 'two', pat: [{ t: 'hlines', ys: [-0.1], c: '#8a8468', w: 0.05 }] } },
  { id: 'lenguado', es: 'Lenguado', en: 'Sole', rar: 'u', cm: [20, 45], zones: ['m'], lures: ['gusano', 'jig'],
    art: { kind: 'flat', len: 34, hgt: 0.42, top: '#8a6e4e', fin: '#a3865f', pat: [{ t: 'spots', c: '#5c452e', d: 0.12, size: 2 }] } },
  { id: 'pulpo', es: 'Pulpo', en: 'Octopus', rar: 'u', cm: [30, 80], zones: ['m'], rock: 'likes', lures: ['jig', 'calamar', 'gusano'],
    art: { kind: 'octo', top: '#b5523b', side: '#d9805e', belly: '#f2c4a8' } },
  { id: 'calamar', es: 'Calamar', en: 'Squid', rar: 'u', cm: [20, 40], zones: ['m', 'f'], lures: ['calamar', 'cucharilla'],
    art: { kind: 'squid', len: 36, top: '#e7b3a6', side: '#f2d2c8', fin: '#e7b3a6', pat: [{ t: 'spots', c: '#b05a4a', d: 0.16 }] } },
  { id: 'sepia', es: 'Sepia', en: 'Cuttlefish', rar: 'u', cm: [15, 30], zones: ['m'], lures: ['calamar', 'jig'],
    art: { kind: 'cuttle', len: 34, top: '#9a7a5a', side: '#c9a882', fin: '#e8d6b8' } },
  { id: 'raya', es: 'Raya', en: 'Thornback ray', rar: 'u', cm: [40, 80], zones: ['m'], lures: ['gusano', 'jig'],
    art: { kind: 'ray', top: '#9b8261', fin: '#c4a77c', pat: [{ t: 'spots', c: '#6b563c', d: 0.12, size: 2 }] } },
  { id: 'medusa', es: 'Medusa', en: 'Jellyfish', rar: 'u', cm: [10, 30], zones: ['n', 'm'], lures: ['boya', 'mosca'],
    art: { kind: 'jelly', top: '#d9a6e8', side: '#f2d6fa', fin: '#b57ad0' } },
  { id: 'caballito', es: 'Caballito de mar', en: 'Seahorse', rar: 'u', cm: [8, 15], zones: ['n'], rock: 'likes', lures: ['mosca'],
    art: { kind: 'seahorse', top: '#e8a03c', side: '#f2c46a', fin: '#f7dc9a' } },

  // ── Raras ──
  { id: 'morena', es: 'Morena', en: 'Moray eel', rar: 'r', cm: [60, 130], zones: ['m', 'f'], rock: 'only', lures: ['jig', 'calamar', 'gusano'],
    art: { kind: 'eel', len: 52, top: '#5e5220', side: '#7a6a2a', fin: '#6b5d24', teeth: true, pat: [{ t: 'spots', c: '#d8c26a', d: 0.3, size: 2 }] } },
  { id: 'rape', es: 'Rape', en: 'Anglerfish', rar: 'r', cm: [50, 100], zones: ['f'], lures: ['jig'],
    art: { len: 38, hgt: 0.55, peak: 0.2, top: '#5b4a3a', side: '#7a6650', belly: '#b39c7a', fin: '#6b5844', tail: 'round', dorsal: 'tri', teeth: true, lure: true, pat: [{ t: 'spots', c: '#3e3226', d: 0.22, size: 2 }] } },
  { id: 'globo', es: 'Pez globo', en: 'Pufferfish', rar: 'r', cm: [15, 35], zones: ['m'], lures: ['cucharilla', 'mosca'],
    art: { kind: 'puffer', top: '#c9b36a', side: '#e8d898', belly: '#f6f0d8', fin: '#d8c27a', pat: [{ t: 'spots', c: '#5a4a24', d: 0.1 }] } },
  { id: 'payaso', es: 'Pez payaso', en: 'Clownfish', rar: 'r', cm: [7, 11], zones: ['n'], rock: 'only', lures: ['mosca'],
    art: { len: 26, hgt: 0.42, top: '#e8641c', side: '#f07a2a', belly: '#f6a050', fin: '#f07a2a', tail: 'round', dorsal: 'two', pat: [{ t: 'vbands', n: 3, c: '#ffffff', edge: '#141414', from: 0.08, to: 0.92 }] },
    hint: ['Vive entre las rocas más cercanas.', 'Lives among the closest rocks.'] },
  { id: 'denton', es: 'Dentón', en: 'Common dentex', rar: 'r', cm: [40, 90], zones: ['m', 'f'], lures: ['pez', 'jig'],
    art: { len: 40, hgt: 0.36, top: '#a6767e', side: '#d8b4b8', belly: '#f1e2e4', fin: '#c08a92', tail: 'fork', dorsal: 'spiny', teeth: true, pat: [{ t: 'spots', c: '#5a8fd0', d: 0.06, upper: true }] } },
  { id: 'rodaballo', es: 'Rodaballo', en: 'Turbot', rar: 'r', cm: [40, 80], zones: ['f'], lures: ['jig', 'gusano'],
    art: { kind: 'flat', len: 36, hgt: 0.62, top: '#6b5f4a', fin: '#857660', pat: [{ t: 'spots', c: '#9a8a6a', d: 0.1 }, { t: 'spots', c: '#433a2a', d: 0.08, size: 2 }] } },
  { id: 'langosta', es: 'Langosta', en: 'Spiny lobster', rar: 'r', cm: [25, 50], zones: ['f'], rock: 'only', lures: ['jig', 'gusano'],
    art: { kind: 'lobster', top: '#b5532f', side: '#d9784a', fin: '#f2c46a' } },
  { id: 'ballesta', es: 'Pez ballesta', en: 'Triggerfish', rar: 'r', cm: [25, 45], zones: ['m'], rock: 'likes', lures: ['cucharilla', 'gusano'],
    art: { len: 32, hgt: 0.5, peak: 0.35, top: '#5c5b4c', side: '#8a8670', belly: '#b8b298', fin: '#7a765e', tail: 'truncate', dorsal: 'tri', pat: [{ t: 'spots', c: '#7fb0d8', d: 0.06 }] } },
  { id: 'barracuda', es: 'Barracuda', en: 'Barracuda', rar: 'r', cm: [60, 140], zones: ['f'], lures: ['pez', 'cucharilla'],
    art: { len: 50, hgt: 0.16, peak: 0.5, top: '#4c6a72', side: '#c2d0d4', belly: '#eef3f4', fin: '#8aa0a6', tail: 'fork', dorsal: 'two', teeth: true, pat: [{ t: 'vbands', n: 9, c: '#7f979e', from: 0.2, to: 0.8 }] } },

  // ── Épicas ──
  { id: 'atun', es: 'Atún rojo', en: 'Bluefin tuna', rar: 'e', cm: [120, 250], zones: ['f'], lures: ['pez', 'calamar'],
    art: { len: 46, hgt: 0.32, peak: 0.42, top: '#1d3d6b', side: '#8aa2b8', belly: '#eef2f6', fin: '#2a4a78', tail: 'lunate', dorsal: 'two', finlets: true } },
  { id: 'espada', es: 'Pez espada', en: 'Swordfish', rar: 'e', cm: [150, 300], zones: ['f'], lures: ['calamar'],
    art: { len: 48, hgt: 0.22, top: '#2c3b52', side: '#8c9aa8', belly: '#dfe4ea', fin: '#3c4b62', tail: 'lunate', dorsal: 'sail', bill: true } },
  { id: 'luna', es: 'Pez luna', en: 'Ocean sunfish', rar: 'e', cm: [100, 250], zones: ['f'], lures: ['boya', 'calamar'],
    art: { kind: 'mola', top: '#7d8a92', side: '#aab6bd', belly: '#dbe2e6', fin: '#8c98a0' },
    hint: ['Come medusas: flota cerca de la superficie, lejos.', 'Eats jellyfish: floats near the surface, far out.'] },
  { id: 'martillo', es: 'Tiburón martillo', en: 'Hammerhead', rar: 'e', cm: [200, 400], zones: ['f'], lures: ['calamar', 'pez'],
    art: { kind: 'hammer', top: '#7d8c94', side: '#a3b0b6', fin: '#66747c' } },
  { id: 'manta', es: 'Manta', en: 'Manta ray', rar: 'e', cm: [300, 600], zones: ['f'], lures: ['boya'],
    art: { kind: 'manta', top: '#23272f', side: '#3a404c', belly: '#e8ecef' },
    hint: ['Filtra plancton en superficie: nada de señuelos que se hundan.', 'Filters plankton at the surface: no sinking lures.'] },
  { id: 'leon', es: 'Pez león', en: 'Lionfish', rar: 'e', cm: [20, 38], zones: ['m'], rock: 'only', lures: ['mosca', 'cucharilla'],
    art: { len: 30, hgt: 0.36, top: '#a8432c', side: '#c9573a', belly: '#f2c4a8', fin: '#e8a08a', tail: 'round', dorsal: 'sail', fan: true, pat: [{ t: 'vbands', n: 7, c: '#f6ece2', from: 0.05, to: 0.95 }] } },

  // ── Legendarias ──
  { id: 'celacanto', es: 'Celacanto', en: 'Coelacanth', rar: 'l', cm: [150, 200], zones: ['f'], rock: 'only', lures: ['jig'],
    art: { len: 44, hgt: 0.32, peak: 0.4, top: '#22385e', side: '#2f4a7a', belly: '#46679a', fin: '#2a4270', tail: 'tri', dorsal: 'two', lobes: true, bigEye: true, pat: [{ t: 'spots', c: '#e8eef6', d: 0.05, size: 2 }] },
    hint: ['Un fósil viviente: rocas lejanas y un señuelo que baje al fondo.', 'A living fossil: far rocks and a lure that sinks to the bottom.'] },
  { id: 'kraken', es: 'Calamar gigante', en: 'Giant squid', rar: 'l', cm: [600, 1200], zones: ['f'], lures: ['calamar'],
    art: { kind: 'squid', len: 52, top: '#a3242c', side: '#c94a4a', fin: '#a3242c', pat: [{ t: 'spots', c: '#6e1218', d: 0.14 }] },
    hint: ['Solo se fía de los de su especie. Lejos, muy lejos.', 'Only trusts its own kind. Far, far out.'] },
  { id: 'remo', es: 'Pez remo', en: 'Oarfish', rar: 'l', cm: [300, 800], zones: ['f'], lures: ['dorado'],
    art: { kind: 'eel', len: 60, top: '#aeb9c2', side: '#d6dee4', fin: '#d8343a', dorsal: 'crest', pat: [{ t: 'spots', c: '#6b7a86', d: 0.05 }] },
    hint: ['Dicen que solo aparece ante algo que brille como el oro.', 'They say it only shows up for something that shines like gold.'] },
  // ── Según el cielo ──
  { id: 'congrio', es: 'Congrio', en: 'Conger eel', rar: 'u', cm: [50, 180], zones: ['n', 'm'], rock: 'likes', lures: ['gusano', 'pez', 'calamar'], when: 'night',
    art: { kind: 'eel', len: 58, top: '#2a2f36', side: '#4a525c', fin: '#3a4048' },
    hint: ['Solo sale de noche, entre las rocas', 'Only comes out at night, among the rocks'] },
  { id: 'linterna', es: 'Pez linterna', en: 'Lanternfish', rar: 'r', cm: [6, 15], zones: ['m', 'f'], lures: ['mosca', 'jig', 'calamar'], when: 'night',
    art: { len: 28, hgt: 0.24, top: '#1b2a4a', side: '#2f4a78', belly: '#8fa8c8', fin: '#3a5a8a', tail: 'fork', bigEye: true, pat: [{ t: 'spots', c: '#7ff6ff', d: 0.16 }] },
    hint: ['Sube a la superficie solo de noche', 'Rises to the surface only at night'] },
  { id: 'volador', es: 'Pez volador', en: 'Flying fish', rar: 'r', cm: [20, 40], zones: ['f'], lures: ['cucharilla', 'mosca'], when: 'storm',
    art: { len: 34, hgt: 0.22, top: '#1f4f8a', side: '#4f8fd0', belly: '#dfe9f2', fin: '#7fb6e6', tail: 'fork', dorsal: 'tri' },
    hint: ['Solo con tormenta, lejos del muelle', 'Only in a storm, far from the dock'] },
];

export const JUNK = [
  { id: 'bota', es: 'Bota vieja', en: 'Old boot' },
  { id: 'lata', es: 'Lata oxidada', en: 'Rusty can' },
  { id: 'botella', es: 'Botella con mensaje', en: 'Message in a bottle' },
] as const;

export type LureDef = { id: LureKey; es: string; en: string; cost: number; need: number; descEs: string; descEn: string; rareBoost?: number };
export const ARCADE_LURES: LureDef[] = [
  { id: 'gusano', es: 'Gusano', en: 'Worm', cost: 0, need: 0, descEs: 'Peces de fondo, cerca de las rocas.', descEn: 'Bottom fish, near the rocks.' },
  { id: 'boya', es: 'Boya', en: 'Bobber', cost: 15, need: 0, descEs: 'Peces de superficie y bancos.', descEn: 'Surface fish and schools.' },
  { id: 'cucharilla', es: 'Cucharilla', en: 'Spoon', cost: 40, need: 0, descEs: 'Brilla: atrae a los cazadores rápidos.', descEn: 'It flashes: draws fast hunters.' },
  { id: 'mosca', es: 'Mosca', en: 'Fly', cost: 80, need: 6, descEs: 'Ligera: peces pequeños y curiosos.', descEn: 'Light: small, curious fish.' },
  { id: 'pez', es: 'Pez artificial', en: 'Crankbait', cost: 150, need: 10, descEs: 'Imita a una presa: depredadores grandes.', descEn: 'Mimics prey: big predators.' },
  { id: 'jig', es: 'Jig', en: 'Jig', cost: 260, need: 16, descEs: 'Plomo que baja al fondo: lo que vive abajo.', descEn: 'Lead that sinks: what lives down there.' },
  { id: 'calamar', es: 'Calamar artificial', en: 'Squid lure', cost: 420, need: 24, descEs: 'Para los gigantes de mar abierto.', descEn: 'For the giants of the open sea.' },
  { id: 'dorado', es: 'Señuelo dorado', en: 'Golden lure', cost: 900, need: 34, rareBoost: 2.5, descEs: 'Todo pica y lo raro, más. Y algo más…', descEn: 'Everything bites, rare things more. And something else…' },
];

export type UpgradeKey = 'carrete' | 'sedal' | 'suerte';
export const UPGRADES: { id: UpgradeKey; es: string; en: string; descEs: string; descEn: string; costs: number[] }[] = [
  { id: 'carrete', es: 'Carrete', en: 'Reel', descEs: 'Recoges más rápido.', descEn: 'Reel in faster.', costs: [60, 180, 400] },
  { id: 'sedal', es: 'Sedal', en: 'Line', descEs: 'Aguanta más tensión antes de romper.', descEn: 'Takes more tension before it snaps.', costs: [50, 150, 350] },
  { id: 'suerte', es: 'Suerte', en: 'Luck', descEs: 'Más especies raras y más margen al picar.', descEn: 'More rare species and a longer bite window.', costs: [80, 240, 520] },
];

export const ZONE_NAME: Record<Zone, [string, string]> = { n: ['cerca', 'near'], m: ['media distancia', 'mid-range'], f: ['lejos', 'far out'] };
