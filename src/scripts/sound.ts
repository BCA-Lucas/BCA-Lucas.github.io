// Sonido opcional, sintetizado con Web Audio (sin archivos): olas de fondo y efectos cortos.
// Apagado por defecto. El motor y el juego piden sonidos con el evento 'sea:sfx' { n: nombre, p: potencia }.

const KEY = 'sound-on';
let ac: AudioContext | null = null;
let master: GainNode;
let noiseBuf: AudioBuffer;
let on = false;
let rainGain: GainNode | null = null, rainLevel = 0;
const last: Record<string, number> = {};

function ensure() {
  if (ac) return;
  ac = new AudioContext();
  master = ac.createGain();
  master.gain.value = 0;
  master.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let b = 0;
  for (let i = 0; i < d.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3.5 + (Math.random() * 2 - 1) * 0.02; } // ruido marrón
  waves();
  // lluvia: ruido agudo y suave cuyo volumen marca el motor
  const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1400;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500;
  rainGain = ac.createGain(); rainGain.gain.value = rainLevel * 0.5;
  src.connect(hp).connect(lp).connect(rainGain).connect(master); src.start();
}

/** Olas: ruido grave filtrado cuyo volumen sube y baja despacio, como la resaca. */
function waves() {
  const src = ac!.createBufferSource();
  src.buffer = noiseBuf; src.loop = true;
  const lp = ac!.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
  const g = ac!.createGain(); g.gain.value = 0.05;
  const lfo = ac!.createOscillator(); lfo.frequency.value = 0.11;
  const depth = ac!.createGain(); depth.gain.value = 0.035;
  lfo.connect(depth).connect(g.gain);
  src.connect(lp).connect(g).connect(master);
  src.start(); lfo.start();
}

function tone(f: number, dur: number, type: OscillatorType, vol: number, fEnd?: number, at = 0) {
  const t = ac!.currentTime + at;
  const o = ac!.createOscillator(), g = ac!.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (fEnd) o.frequency.exponentialRampToValueAtTime(fEnd, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(dur: number, type: BiquadFilterType, f: number, vol: number, fEnd?: number, q = 1, at = 0) {
  const t = ac!.currentTime + at;
  const s = ac!.createBufferSource(); s.buffer = noiseBuf;
  const fl = ac!.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
  if (fEnd) fl.frequency.exponentialRampToValueAtTime(fEnd, t + dur);
  const g = ac!.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl).connect(g).connect(master);
  s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
}

const arp = (notes: number[], step: number, type: OscillatorType, vol: number) => notes.forEach((f, i) => tone(f, step * 1.6, type, vol, undefined, i * step));

const SFX: Record<string, (p: number) => void> = {
  reel: () => { for (let i = 0; i < 7; i++) tone(1900, 0.012, 'square', 0.03, undefined, i * 0.055); },
  reelTick: () => tone(2100 + Math.random() * 200, 0.01, 'square', 0.025),
  cast: () => noise(0.32, 'bandpass', 700, 0.5, 3200, 2.5),
  splash: (p) => { noise(0.45 + p * 0.2, 'lowpass', 2200, 0.5 * Math.min(1.6, p), 260); tone(170, 0.14, 'sine', 0.12 * p, 60); },
  hook: () => { tone(880, 0.09, 'triangle', 0.14); tone(1320, 0.12, 'triangle', 0.1, undefined, 0.07); },
  jump: () => noise(0.3, 'bandpass', 500, 0.35, 2600, 1.5),
  catch: () => arp([523, 659, 784, 1047], 0.08, 'triangle', 0.1),
  newsp: () => arp([523, 659, 784, 1047, 1319, 1568], 0.07, 'square', 0.05),
  coin: () => { tone(988, 0.07, 'square', 0.05); tone(1319, 0.16, 'square', 0.05, undefined, 0.07); },
  snap: () => { tone(320, 0.28, 'sawtooth', 0.07, 70); noise(0.06, 'highpass', 3000, 0.2); },
  escape: () => tone(220, 0.22, 'sine', 0.1, 90),
  knock: () => { tone(150, 0.07, 'sine', 0.22, 90); noise(0.04, 'bandpass', 1800, 0.15, undefined, 3); },
  boing: () => { tone(260, 0.35, 'sine', 0.12, 520); tone(520, 0.3, 'sine', 0.06, 260, 0.18); },
  gull: () => { tone(1500, 0.16, 'triangle', 0.035, 950); tone(1450, 0.2, 'triangle', 0.03, 850, 0.2); },
  party: () => { arp([392, 523, 659, 784, 1047], 0.06, 'square', 0.05); noise(0.4, 'highpass', 4000, 0.08); },
  ui: () => tone(660, 0.04, 'triangle', 0.05),
  toss: () => noise(0.18, 'bandpass', 1800, 0.15, 900, 2),
  plip: () => tone(1100 + Math.random() * 400, 0.05, 'sine', 0.05, 1800),
  nom: () => { tone(520, 0.05, 'sine', 0.09, 260); tone(700, 0.04, 'sine', 0.05, 350, 0.06); },
};
const MIN_GAP: Record<string, number> = { splash: 0.08, reelTick: 0.06, gull: 2, plip: 0.05, nom: 0.08 };

export function play(n: string, p = 1) {
  if (!on || !ac || !SFX[n]) return;
  const now = ac.currentTime;
  if (now - (last[n] ?? -9) < (MIN_GAP[n] ?? 0.03)) return;
  last[n] = now;
  SFX[n](p);
}

// ── Radio del muelle: una cancioncilla tranquila (Do–Lam–Fa–Sol) que suena como por un altavoz pequeño ──
let radioOn = true, radioBus: GainNode | null = null, radioTimer = 0, nextStep = 0, step = 0;
const STEP = 60 / 88 / 4; // semicorcheas a 88 ppm
const _ = -1;
const MELODY = [
  76, _, 79, _, 81, _, 79, 76, _, 74, _, 72, _, _, _, _,
  72, _, 76, _, 81, _, 79, _, 76, _, 74, _, 76, _, _, _,
  77, _, 76, _, 72, _, 69, _, 72, _, _, _, 74, _, 72, _,
  74, _, 79, _, 74, _, 71, _, 74, _, 76, _, 79, _, _, _,
];
const CHORDS = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]];
const BASS = [48, 45, 41, 43];
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
function note(t: number, f: number, dur: number, type: OscillatorType, vol: number) {
  const o = ac!.createOscillator(), g = ac!.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(radioBus!); o.start(t); o.stop(t + dur + 0.02);
}
function radioTick() {
  if (!ac || !radioBus) return;
  while (nextStep < ac.currentTime + 0.25) {
    const i = step % 64, bar = Math.floor(i / 16), t = nextStep;
    if (MELODY[i] > 0) note(t, hz(MELODY[i]), STEP * 1.8, 'triangle', 0.09);
    if (i % 16 === 0 || i % 16 === 8) note(t, hz(BASS[bar]), STEP * 6, 'sine', 0.14);
    if (i % 8 === 4) CHORDS[bar].forEach((m) => note(t, hz(m), STEP * 2.5, 'square', 0.012));
    step++; nextStep += STEP;
  }
}
function syncRadio() {
  const play = on && radioOn && !!ac;
  if (play && !radioTimer) {
    if (!radioBus) {
      // altavoz pequeño: se cortan graves y agudos
      radioBus = ac!.createGain(); radioBus.gain.value = 0.5;
      const hp = ac!.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 200;
      const lp = ac!.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
      radioBus.connect(hp).connect(lp).connect(master);
    }
    nextStep = ac!.currentTime + 0.1;
    radioTimer = window.setInterval(radioTick, 60);
  } else if (!play && radioTimer) { clearInterval(radioTimer); radioTimer = 0; }
}
addEventListener('sea:radio', (e) => { radioOn = (e as CustomEvent).detail.on; syncRadio(); });

export function setSound(v: boolean) {
  on = v;
  try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* sin almacenamiento */ }
  if (v) { ensure(); void ac!.resume(); }
  if (ac) master.gain.setTargetAtTime(v ? 0.55 : 0, ac.currentTime, 0.15);
  syncRadio();
}
export const soundOn = () => on;
/** ¿Lo dejó encendido la última vez? (el navegador exige un gesto antes de sonar) */
export const soundSaved = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

addEventListener('sea:rain', (e) => {
  rainLevel = (e as CustomEvent).detail.level;
  if (ac && rainGain) rainGain.gain.setTargetAtTime(rainLevel * 0.5, ac.currentTime, 0.8);
});
addEventListener('sea:sfx', (e) => { const d = (e as CustomEvent).detail; play(d.n, d.p ?? 1); });
