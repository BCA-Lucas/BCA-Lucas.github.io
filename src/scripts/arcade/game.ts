// Modo arcade: el motor del mar (sea.ts) dibuja; aquí se decide qué pica, la pelea, el dinero y el progreso.
import { SPECIES, JUNK, RARITY, ARCADE_LURES, UPGRADES, ZONE_NAME, type Species, type LureKey, type Zone, type UpgradeKey } from './species';
import { speciesArt, silhouetteOf, paintArt } from './fishart';
import { paintLureHD } from '../pixel';
import { LURES, sprite, type Sprite, type ArcadeHooks } from '../sea';

type Sea = {
  setMode(m: 'portfolio' | 'arcade'): void; setArcadeLure(sp: Sprite): void; castRandom(): void; readonly phase: string;
  nibble(): void; hook(): void; fight(v: { tension: number; progress: number; run: boolean; shade: HTMLCanvasElement; len: number }): void;
  caught(c: HTMLCanvasElement, len: number, done: () => void): void; escape(snap: boolean): void;
  sky(): { night: number; weather: string }; fed(): { ago: number; x: number; y: number };
};

// ── guardado ──
type Save = {
  v: 1; coins: number; owned: LureKey[]; lure: LureKey; up: Record<UpgradeKey, number>;
  dex: Record<string, { n: number; best: number }>; junk: number; catches: number; seenNeed: number;
};
const KEY = 'arcade-save-v1';
const fresh = (): Save => ({ v: 1, coins: 10, owned: ['gusano'], lure: 'gusano', up: { carrete: 0, sedal: 0, suerte: 0 }, dex: {}, junk: 0, catches: 0, seenNeed: 0 });
function load(): Save {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s?.v === 1) return { ...fresh(), ...s }; } catch { /* guardado corrupto: se empieza de cero */ }
  return fresh();
}

// ── señuelos pequeños (en el agua) para los que no existen en el modo portfolio ──
const HK = '#c0c6cc', OUT = '#1d1410';
const SMALL: Partial<Record<LureKey, Sprite>> = {};
function small(id: LureKey): Sprite {
  if (id in LURES) return LURES[id as keyof typeof LURES];
  if (!SMALL[id]) {
    SMALL[id] = id === 'jig' ? sprite(['..h...', '.ooo..', 'oPPPo.', 'oPwPgg', '.oPgyg', '..h.gg', '.hh...'], { o: OUT, P: '#8a2fa8', w: '#fff27a', g: '#46b85a', y: '#ffd166', h: HK })
      : id === 'calamar' ? sprite(['..o..', '.oro.', 'orRro', 'orrro', 'owrwo', '.rrr.', 'r.r.r', '.h.h.'], { o: OUT, r: '#f07a4a', R: '#ffb08a', w: '#ffffff', h: HK })
      : sprite(['..h..', '.oho.', 'oyYyo', 'oYbYo', 'oyRyo', '.oyo.', '..h..', '.hh..'], { o: OUT, y: '#e8b33a', Y: '#fffbe0', b: '#1f8fbf', R: '#e5484d', h: HK });
  }
  return SMALL[id]!;
}

// ── textos ──
const T = {
  es: {
    enter: 'Modo arcade', exit: 'Salir del arcade', enterS: 'Arcade', exitS: 'Salir', shop: 'Tienda', book: 'Cuaderno',
    hintIdle: 'Haz clic en el agua para lanzar (o pulsa Espacio)', wait: 'Espera la picada…', zone: 'Zona', rocks: 'junto a rocas',
    hook: '¡Ahora! Haz clic', fight: 'Mantén pulsado para recoger · suelta cuando tire', run: '¡Tira fuerte! Suelta', early: 'Demasiado pronto: espera al «!»',
    chum: 'peces cebados', missed: 'Se ha escapado. Haz clic en cuanto veas el «!»', lost: 'Se ha soltado…', snap: '¡Sedal roto! Suelta cuando el pez tire',
    newLure: 'Nuevo señuelo disponible en la tienda', size: ['Pequeño', 'Mediano', 'Grande', '¡Enorme!'], unknown: '???',
    newSp: '¡Nueva especie!', record: '¡Récord!', cont: 'Clic o Enter para seguir', coins: 'monedas', caught: 'Capturas',
    lures: 'Señuelos', upgrades: 'Mejoras', buy: 'Comprar', owned: 'Tuyo', use: 'Usar', inUse: 'En uso', need: (n: number) => `Descubre ${n} especies`,
    level: 'Nivel', max: 'Máximo', bites: 'Muerden', where: 'Dónde', best: 'Mejor', times: 'Veces', hint: 'Pista', locked: 'Sin descubrir',
    bottle: 'El mensaje dice:', junk: 'Basura', reset: 'Borrar partida', resetQ: '¿Seguro? Se perderá todo el progreso del arcade.', close: 'Cerrar',
    bottleMsg: (n: string, z: string, r: boolean, l: string) => `«La ${n.toLowerCase()} vive ${z}${r ? ', junto a las rocas' : ''}. Prueba con ${l.toLowerCase()}.»`,
  },
  en: {
    enter: 'Arcade mode', exit: 'Exit arcade', enterS: 'Arcade', exitS: 'Exit', shop: 'Shop', book: 'Logbook',
    hintIdle: 'Click the water to cast (or press Space)', wait: 'Wait for the bite…', zone: 'Zone', rocks: 'by the rocks',
    hook: 'Now! Click', fight: 'Hold to reel in · let go when it pulls', run: 'It’s pulling! Let go', early: 'Too early: wait for the “!”',
    chum: 'fish are chummed', missed: 'It got away. Click as soon as you see the “!”', lost: 'It slipped off…', snap: 'Line snapped! Let go when the fish pulls',
    newLure: 'New lure available in the shop', size: ['Small', 'Medium', 'Big', 'Huge!'], unknown: '???',
    newSp: 'New species!', record: 'New record!', cont: 'Click or Enter to continue', coins: 'coins', caught: 'Catches',
    lures: 'Lures', upgrades: 'Upgrades', buy: 'Buy', owned: 'Owned', use: 'Use', inUse: 'In use', need: (n: number) => `Discover ${n} species`,
    level: 'Level', max: 'Max', bites: 'Bites', where: 'Where', best: 'Best', times: 'Caught', hint: 'Hint', locked: 'Undiscovered',
    bottle: 'The message reads:', junk: 'Junk', reset: 'Reset save', resetQ: 'Sure? All arcade progress will be lost.', close: 'Close',
    bottleMsg: (n: string, z: string, r: boolean, l: string) => `“The ${n.toLowerCase()} lives ${z}${r ? ', by the rocks' : ''}. Try a ${l.toLowerCase()}.”`,
  },
};

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const zoneOf = (d: number): Zone => (d < 0.38 ? 'n' : d < 0.7 ? 'm' : 'f');
/** Longitud en el mundo (píxeles de pixel art) según los centímetros: escala logarítmica. */
const worldLen = (cm: number) => Math.round(Math.max(7, Math.min(40, 4 + Math.log2(cm) * 4.2)));

const sfx = (n: string) => dispatchEvent(new CustomEvent('sea:sfx', { detail: { n } }));

export function initArcade(sea: Sea, lang: 'es' | 'en'): ArcadeHooks {
  const t = T[lang];
  const nm = (s: { es: string; en: string }) => s[lang];
  let save = load();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* sin almacenamiento: se juega igual */ } };
  const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;

  const hud = $('arcade-hud'), modeBtn = $<HTMLButtonElement>('mode-btn'), hint = document.querySelector<HTMLElement>('.hint')!;
  const fightEl = $('arcade-fight'), tensionEl = $('a-tension'), progEl = $('a-progress'), fightLbl = $('a-fight-label'), fightName = $('a-fight-name');
  const toastEl = $('arcade-toast'), catchEl = $('arcade-catch');
  const shopDlg = $<HTMLDialogElement>('arcade-shop'), bookDlg = $<HTMLDialogElement>('arcade-book');
  const hintPortfolio = hint.textContent;
  let on = false;

  // ── HUD ──
  const strip = $('a-lures');
  function renderHud() {
    $('a-coins').textContent = String(save.coins);
    $('a-dex').textContent = String(Object.keys(save.dex).length);
    strip.innerHTML = '';
    for (const l of ARCADE_LURES) {
      const owned = save.owned.includes(l.id);
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'a-lure'; b.disabled = !owned;
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(save.lure === l.id));
      b.title = owned ? nm(l) : `${nm(l)} · ${t.shop}`;
      b.setAttribute('aria-label', b.title);
      const c = document.createElement('canvas');
      paintLureHD(c, l.id);
      b.append(c);
      if (!owned) b.append(Object.assign(document.createElement('span'), { className: 'lock', ariaHidden: 'true' }));
      b.addEventListener('click', () => setLure(l.id));
      strip.append(b);
    }
  }
  function setLure(id: LureKey) {
    save.lure = id; persist();
    sea.setArcadeLure(small(id));
    strip.querySelectorAll('.a-lure').forEach((b, i) => b.setAttribute('aria-checked', String(ARCADE_LURES[i].id === id)));
  }

  let toastTimer = 0;
  function toast(msg: string, kind = '') {
    toastEl.textContent = msg; toastEl.className = 'show ' + kind;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (toastEl.className = ''), 2600);
  }
  const say = (s: string | null) => { hint.textContent = s; };

  // ── tirada: qué pica según zona, rocas, señuelo y suerte ──
  let land = { zone: 'n' as Zone, rock: false };
  function roll(): Species | null {
    const L = ARCADE_LURES.find((l) => l.id === save.lure)!;
    const luck = save.up.suerte;
    const sky = sea.sky(), isNight = sky.night > 0.5, isStorm = sky.weather === 'storm';
    if (Math.random() < 0.05) return null; // basura
    const order: Zone[] = ['n', 'm', 'f'];
    const pool: [Species, number][] = [];
    for (const s of SPECIES) {
      const bites = s.lures.includes(save.lure) || (save.lure === 'dorado' && s.rar !== 'l');
      if (!bites) continue;
      if (s.rock === 'only' && !land.rock) continue;
      if (s.when === 'night' && !isNight) continue;
      if (s.when === 'storm' && !isStorm) continue;
      const zd = Math.min(...s.zones.map((z) => Math.abs(order.indexOf(z) - order.indexOf(land.zone))));
      if (zd > 1 || (zd === 1 && (s.rar === 'e' || s.rar === 'l'))) continue; // lo grande, solo en su zona
      let w = RARITY[s.rar].weight * (zd === 0 ? 1 : 0.2);
      if (s.rock === 'likes' && land.rock) w *= 3;
      if (s.rar !== 'c') w *= 1 + luck * (s.rar === 'u' ? 0.15 : s.rar === 'r' ? 0.3 : 0.45);
      if (L.rareBoost && s.rar !== 'c') w *= L.rareBoost;
      if (!save.dex[s.id]) w *= 1.25; // empujoncito a lo que aún no tienes
      if (isNight && s.rar !== 'c') w *= 1.2; // de noche salen cosas raras
      if (isStorm && (s.rar === 'e' || s.rar === 'l')) w *= 1.5;
      pool.push([s, w]);
    }
    if (!pool.length) return null;
    let r = Math.random() * pool.reduce((a, [, w]) => a + w, 0);
    for (const [s, w] of pool) { r -= w; if (r <= 0) return s; }
    return pool[pool.length - 1][0];
  }

  // ── estados ──
  type St = 'idle' | 'waiting' | 'hooking' | 'fighting' | 'result';
  let st: St = 'idle';
  let timers: number[] = [];
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const later = (s: number, f: () => void) => timers.push(window.setTimeout(f, s * 1000));
  let lastNibble = 0;
  let target: Species | null = null; // null = basura
  let junkId: (typeof JUNK)[number]['id'] = 'bota';

  function onLanded(info: { dist: number; nearRock: boolean; x: number; y: number }) {
    if (!on) return;
    clearTimers();
    land = { zone: zoneOf(info.dist), rock: info.nearRock };
    st = 'waiting';
    say(`${t.zone}: ${ZONE_NAME[land.zone][lang === 'es' ? 0 : 1]}${land.rock ? ' · ' + t.rocks : ''} — ${t.wait}`);
    // cebo echado hace poco cerca de donde cae el señuelo: pican antes; con lluvia, también
    const fed = sea.fed(), sky = sea.sky();
    const chum = fed.ago < 25 && Math.hypot(fed.x - info.x, fed.y - info.y) < 240;
    const hookAt = rand(1.4, 4.4) * (1 - save.up.suerte * 0.08) * (chum ? 0.55 : 1) * (sky.weather === 'rain' || sky.weather === 'storm' ? 0.85 : 1);
    if (chum) say(`${t.zone}: ${ZONE_NAME[land.zone][lang === 'es' ? 0 : 1]} · ${t.chum} — ${t.wait}`);
    const n = Math.floor(rand(0, 3.5)) + (chum ? 1 : 0);
    for (let i = 0; i < n; i++) later(rand(0.5, hookAt - 0.4), () => { if (st === 'waiting') { sea.nibble(); lastNibble = performance.now(); } });
    later(hookAt, () => {
      if (st !== 'waiting') return;
      target = roll();
      if (!target) junkId = JUNK[Math.floor(Math.random() * JUNK.length)].id;
      st = 'hooking'; sea.hook(); say(t.hook);
      later(0.85 + save.up.suerte * 0.12 + (target ? 0 : 0.4), () => {
        if (st !== 'hooking') return;
        st = 'idle'; sea.escape(false); sfx('escape'); toast(t.missed); say(t.hintIdle);
      });
    });
  }
  function onCancel() {
    if (!on) return;
    if (st === 'waiting' && performance.now() - lastNibble < 450) toast(t.early);
    clearTimers(); st = 'idle';
  }

  // ── pelea ──
  let holding = false, raf = 0;
  const F = { tension: 0, progress: 0, run: false, runLeft: 0, nextRun: 0, hp: 1, str: 0.2, shade: null as unknown as HTMLCanvasElement, len: 8, cm: 10 };
  function onStrike() {
    if (!on || st !== 'hooking') return;
    clearTimers();
    st = 'fighting';
    const r = target ? RARITY[target.rar] : { hp: 0.6, str: 0.05 };
    F.cm = target ? rand(target.cm[0], target.cm[1]) : 20;
    const sizeK = target ? (F.cm - target.cm[0]) / (target.cm[1] - target.cm[0] || 1) : 0;
    F.hp = r.hp * (0.85 + sizeK * 0.3); F.str = Math.min(1, r.str * (0.85 + sizeK * 0.3));
    F.tension = 0.15; F.progress = 0.25; F.run = false; F.nextRun = rand(0.8, 2); F.runLeft = 0;
    const art = target ? speciesArt(target) : speciesArt({ id: junkId });
    F.shade = silhouetteOf(art, 'rgba(2,40,52,0.7)');
    F.len = target ? worldLen(F.cm) : 10;
    const big = target ? (F.cm < 20 ? 0 : F.cm < 60 ? 1 : F.cm < 200 ? 2 : 3) : 0;
    fightName.textContent = `${t.unknown} · ${t.size[big]}`;
    fightEl.hidden = false; document.body.classList.add('a-fighting');
    say(t.fight);
    let last = performance.now();
    const step = (ms: number) => {
      const dt = Math.min(0.05, (ms - last) / 1000); last = ms;
      tick(dt);
      if (st === 'fighting') raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  function tick(dt: number) {
    const reel = 1 + save.up.carrete * 0.3, line = 1 + save.up.sedal * 0.25;
    if (F.run) { F.runLeft -= dt; if (F.runLeft <= 0) { F.run = false; F.nextRun = rand(2.2, 4.5) * (1.25 - F.str * 0.5); } }
    else { F.nextRun -= dt; if (F.nextRun <= 0) { F.run = true; F.runLeft = rand(0.6, 1.3) * (0.6 + F.str); } }
    if (holding) {
      sfx('reelTick');
      F.tension += (dt * (F.run ? 0.85 + 1.3 * F.str : 0.22 + 0.45 * F.str)) / line;
      F.progress += (dt * reel * (F.run ? 0.015 : 0.2)) / F.hp;
    } else {
      F.tension = Math.max(0, F.tension - dt * (F.run ? 0.3 : 0.85));
      F.progress -= dt * (F.run ? 0.07 + 0.08 * F.str : 0.02 + 0.03 * F.str);
    }
    tensionEl.style.setProperty('--v', String(Math.min(1, F.tension)));
    progEl.style.setProperty('--v', String(Math.max(0, Math.min(1, F.progress))));
    fightEl.classList.toggle('run', F.run);
    fightEl.classList.toggle('warn', F.tension > 0.55);
    fightEl.classList.toggle('danger', F.tension > 0.8);
    fightLbl.textContent = F.run ? t.run : t.fight;
    sea.fight({ tension: F.tension, progress: Math.max(0, Math.min(1, F.progress)), run: F.run, shade: F.shade, len: F.len });
    if (F.tension >= 1) end('snap');
    else if (F.progress <= 0) end('lost');
    else if (F.progress >= 1) end('caught');
  }
  function end(how: 'snap' | 'lost' | 'caught') {
    sfx(how === 'snap' ? 'snap' : how === 'lost' ? 'escape' : 'catch');
    cancelAnimationFrame(raf); holding = false; fightEl.hidden = true; document.body.classList.remove('a-fighting');
    if (how !== 'caught') { st = 'idle'; sea.escape(how === 'snap'); toast(how === 'snap' ? t.snap : t.lost, 'bad'); say(t.hintIdle); return; }
    st = 'result';
    const art = target ? speciesArt(target) : speciesArt({ id: junkId });
    sea.caught(art.c, target ? Math.min(28, worldLen(F.cm)) : 10, () => reward());
    say(null);
  }

  // ── premio ──
  function reward() {
    const before = Object.keys(save.dex).length;
    let html = '';
    const canvas = document.createElement('canvas');
    if (target) {
      const s = target, r = RARITY[s.rar];
      const kg = 0.000012 * F.cm ** 3 * (s.art.kind === 'eel' ? 0.25 : s.art.kind === 'ray' || s.art.kind === 'manta' || s.art.kind === 'flat' ? 0.6 : 1);
      const entry = save.dex[s.id];
      const isNew = !entry, rec = !!entry && F.cm > entry.best;
      const frac = (F.cm - s.cm[0]) / (s.cm[1] - s.cm[0] || 1);
      const coins = Math.round(r.coins * (0.8 + 0.4 * frac) * (isNew ? 2 : 1));
      save.dex[s.id] = { n: (entry?.n ?? 0) + 1, best: Math.max(entry?.best ?? 0, Math.round(F.cm)) };
      save.coins += coins; save.catches++;
      setTimeout(() => sfx(isNew ? 'newsp' : 'coin'), 250);
      paintArt(canvas, speciesArt(s).c, 300, 160);
      const fmtKg = kg < 1 ? `${Math.round(kg * 1000)} g` : `${kg.toFixed(kg < 10 ? 1 : 0)} kg`;
      html = `<p class="rar" style="--c:${r.color}">${nm(r)}</p><h3>${nm(s)}</h3>
        <p class="meta">${Math.round(F.cm)} cm · ${fmtKg}</p>
        <p class="coins">+${coins} ${t.coins}</p>${isNew ? `<p class="stamp">${t.newSp}</p>` : rec ? `<p class="stamp rec">${t.record}</p>` : ''}`;
    } else {
      const j = JUNK.find((x) => x.id === junkId)!;
      save.junk++; save.coins += 2;
      paintArt(canvas, speciesArt({ id: j.id }).c, 200, 120);
      let msg = '';
      if (j.id === 'botella') {
        const missing = SPECIES.filter((s) => !save.dex[s.id]);
        const s = missing[Math.floor(Math.random() * missing.length)];
        if (s) {
          const l = ARCADE_LURES.find((x) => x.id === s.lures[0])!;
          msg = `<p class="note">${t.bottle} ${s.hint ? `«${s.hint[lang === 'es' ? 0 : 1]}»` : t.bottleMsg(nm(s), ZONE_NAME[s.zones[0]][lang === 'es' ? 0 : 1], s.rock === 'only', nm(l))}</p>`;
        }
      }
      html = `<p class="rar" style="--c:#6b6b6b">${t.junk}</p><h3>${nm(j)}</h3><p class="coins">+2 ${t.coins}</p>${msg}`;
    }
    persist();
    // ¿se ha desbloqueado algún señuelo nuevo en la tienda?
    const count = Object.keys(save.dex).length;
    const unlockedNow = ARCADE_LURES.some((l) => !save.owned.includes(l.id) && l.need > before && l.need <= count);
    catchEl.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'catch-box';
    box.append(canvas);
    box.insertAdjacentHTML('beforeend', html + `<p class="cont">${t.cont}</p>`);
    catchEl.append(box);
    catchEl.hidden = false;
    renderHud();
    if (unlockedNow) setTimeout(() => toast(t.newLure, 'good'), 400);
  }
  function closeCatch() {
    if (catchEl.hidden) return;
    catchEl.hidden = true; st = 'idle'; say(t.hintIdle);
  }
  catchEl.addEventListener('click', closeCatch);

  // ── tienda ──
  function renderShop() {
    const count = Object.keys(save.dex).length;
    const body = shopDlg.querySelector<HTMLElement>('.dlg-body')!;
    body.innerHTML = `<p class="purse"><i class="coin"></i> ${save.coins} ${t.coins}</p><h3>${t.lures}</h3>`;
    const ul = document.createElement('ul'); ul.className = 'shop-list';
    for (const l of ARCADE_LURES) {
      const owned = save.owned.includes(l.id), ok = count >= l.need, afford = save.coins >= l.cost;
      const li = document.createElement('li'); li.className = owned ? 'owned' : ok ? '' : 'locked';
      const c = document.createElement('canvas'); paintLureHD(c, l.id);
      const info = document.createElement('div');
      info.innerHTML = `<b>${nm(l)}</b><small>${lang === 'es' ? l.descEs : l.descEn}</small>${!owned && !ok ? `<small class="req">🔒 ${t.need(l.need)} (${count}/${l.need})</small>` : ''}`;
      const b = document.createElement('button'); b.type = 'button';
      if (owned) { b.textContent = save.lure === l.id ? t.inUse : t.use; b.disabled = save.lure === l.id; b.onclick = () => { setLure(l.id); renderShop(); }; }
      else { b.innerHTML = `${t.buy} · <i class="coin"></i>${l.cost}`; b.disabled = !ok || !afford; b.onclick = () => { save.coins -= l.cost; save.owned.push(l.id); persist(); setLure(l.id); renderHud(); renderShop(); }; }
      li.append(c, info, b); ul.append(li);
    }
    body.append(ul);
    body.insertAdjacentHTML('beforeend', `<h3>${t.upgrades}</h3>`);
    const ul2 = document.createElement('ul'); ul2.className = 'shop-list ups';
    for (const u of UPGRADES) {
      const lv = save.up[u.id], cost = u.costs[lv];
      const li = document.createElement('li');
      li.innerHTML = `<span class="pips" aria-label="${t.level} ${lv}/3">${[0, 1, 2].map((i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span><div><b>${nm(u)}</b><small>${lang === 'es' ? u.descEs : u.descEn}</small></div>`;
      const b = document.createElement('button'); b.type = 'button';
      if (cost === undefined) { b.textContent = t.max; b.disabled = true; }
      else { b.innerHTML = `${t.buy} · <i class="coin"></i>${cost}`; b.disabled = save.coins < cost; b.onclick = () => { save.coins -= cost; save.up[u.id]++; persist(); renderHud(); renderShop(); }; }
      li.append(b); ul2.append(li);
    }
    body.append(ul2);
    const reset = document.createElement('button'); reset.type = 'button'; reset.className = 'reset'; reset.textContent = t.reset;
    let armed = false;
    reset.onclick = () => {
      if (!armed) { armed = true; reset.textContent = t.resetQ; return; }
      save = fresh(); persist(); setLure('gusano'); renderHud(); renderShop();
    };
    body.append(reset);
  }

  // ── cuaderno ──
  function renderBook(sel?: string) {
    const body = bookDlg.querySelector<HTMLElement>('.dlg-body')!;
    const count = Object.keys(save.dex).length;
    const perR = (['c', 'u', 'r', 'e', 'l'] as const).map((r) => {
      const all = SPECIES.filter((s) => s.rar === r), got = all.filter((s) => save.dex[s.id]).length;
      return `<span style="--c:${RARITY[r].color}">${nm(RARITY[r])} ${got}/${all.length}</span>`;
    }).join('');
    body.innerHTML = `<p class="book-top"><b>${count}/${SPECIES.length}</b> · ${t.caught}: ${save.catches}</p><p class="book-rar">${perR}</p>`;
    const detail = document.createElement('div'); detail.className = 'book-detail';
    const grid = document.createElement('ul'); grid.className = 'book-grid';
    for (const s of SPECIES) {
      const got = save.dex[s.id];
      const li = document.createElement('li');
      const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--c', RARITY[s.rar].color);
      b.setAttribute('aria-label', got ? nm(s) : `${t.locked} (${nm(RARITY[s.rar])})`);
      if (sel === s.id) b.classList.add('sel');
      const c = document.createElement('canvas');
      const art = speciesArt(s);
      paintArt(c, got ? art.c : silhouetteOf(art, '#123c46'), 90, 56);
      b.append(c);
      b.onclick = () => renderBook(s.id);
      li.append(b); grid.append(li);
    }
    const s = SPECIES.find((x) => x.id === sel);
    if (s) {
      const got = save.dex[s.id];
      const z = s.zones.map((x) => ZONE_NAME[x][lang === 'es' ? 0 : 1]).join(' / ') + (s.rock === 'only' ? ` · ${t.rocks}` : s.rock === 'likes' ? ` · (${t.rocks})` : '');
      const lures = s.lures.map((id) => nm(ARCADE_LURES.find((l) => l.id === id)!)).join(', ');
      detail.innerHTML = got
        ? `<p class="rar" style="--c:${RARITY[s.rar].color}">${nm(RARITY[s.rar])}</p><h3>${nm(s)}</h3>
           <dl><dt>${t.where}</dt><dd>${z}</dd><dt>${t.bites}</dt><dd>${lures}</dd><dt>${t.best}</dt><dd>${got.best} cm</dd><dt>${t.times}</dt><dd>${got.n}</dd></dl>`
        : `<p class="rar" style="--c:${RARITY[s.rar].color}">${nm(RARITY[s.rar])}</p><h3>${t.locked}</h3>
           <dl><dt>${t.hint}</dt><dd>${s.hint ? s.hint[lang === 'es' ? 0 : 1] : `${ZONE_NAME[s.zones[0]][lang === 'es' ? 0 : 1]}${s.rock === 'only' ? ' · ' + t.rocks : ''}`}</dd></dl>`;
    } else detail.innerHTML = '';
    body.append(detail, grid);
  }

  // ── entrar / salir ──
  function enter() {
    on = true; save = load();
    document.body.classList.add('arcade');
    hud.hidden = false;
    modeBtn.innerHTML = `<span class="l">${t.exit}</span><span class="s">${t.exitS}</span>`; modeBtn.setAttribute('aria-pressed', 'true');
    sea.setMode('arcade');
    sea.setArcadeLure(small(save.lure));
    renderHud();
    st = 'idle'; say(t.hintIdle);
  }
  function exit() {
    on = false; clearTimers(); cancelAnimationFrame(raf); holding = false;
    fightEl.hidden = true; catchEl.hidden = true; st = 'idle';
    document.body.classList.remove('arcade', 'a-fighting');
    hud.hidden = true;
    modeBtn.innerHTML = `<span class="l">${t.enter}</span><span class="s">${t.enterS}</span>`; modeBtn.setAttribute('aria-pressed', 'false');
    sea.setMode('portfolio');
    say(hintPortfolio);
  }
  modeBtn.addEventListener('click', () => (on ? exit() : enter()));
  $('a-shop').addEventListener('click', () => { renderShop(); shopDlg.showModal(); });
  $('a-book').addEventListener('click', () => { renderBook(); bookDlg.showModal(); });
  for (const d of [shopDlg, bookDlg]) d.addEventListener('click', (e) => { if (e.target === d) d.close(); });

  // teclado: Espacio lanza, engancha y recoge; Enter cierra la captura
  addEventListener('keydown', (e) => {
    if (!on || document.querySelector('dialog[open]')) return;
    if (e.key === 'Enter' && !catchEl.hidden) { e.preventDefault(); closeCatch(); return; }
    if (e.key !== ' ' || (e.target as Element)?.closest?.('button, a, input')) return;
    e.preventDefault();
    if (e.repeat && st !== 'fighting') return;
    if (!catchEl.hidden) closeCatch();
    else if (st === 'hooking') onStrike();
    else if (st === 'fighting') holding = true;
    else if (st === 'idle' || st === 'waiting') sea.castRandom();
  });
  addEventListener('keyup', (e) => { if (e.key === ' ' && st === 'fighting') holding = false; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) holding = false; });

  return {
    onLanded, onCancel, onStrike,
    onHold(down: boolean) { if (st === 'fighting') holding = down; },
  };
}
