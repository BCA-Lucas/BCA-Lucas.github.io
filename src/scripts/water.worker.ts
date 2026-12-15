// Calcula una franja de filas del agua fuera del hilo principal. El buffer va y vuelve transferido, sin copias.
import { createWater } from './water';

let engine: ReturnType<typeof createWater> | null = null;

self.onmessage = (e: MessageEvent) => {
  const m = e.data;
  if (m.type === 'init') { engine = createWater(m.seed); engine.resize(m.W, m.H); return; }
  if (m.type === 'resize') { engine?.resize(m.W, m.H); return; }
  if (m.type === 'frame' && engine) {
    const t0 = performance.now();
    engine.render(m.t, new Uint32Array(m.buf), m.y0, m.y1);
    (self as unknown as Worker).postMessage({ ...m, cost: performance.now() - t0 }, [m.buf]);
  }
};
