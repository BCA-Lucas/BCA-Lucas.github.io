// Calcula el agua fuera del hilo principal. Recibe un buffer, lo pinta y lo devuelve (transferido, sin copias).
import { createWater } from './water';

let engine: ReturnType<typeof createWater> | null = null;

self.onmessage = (e: MessageEvent) => {
  const m = e.data;
  if (m.type === 'init') { engine = createWater(m.seed); engine.resize(m.W, m.H); return; }
  if (m.type === 'resize') { engine?.resize(m.W, m.H); return; }
  if (m.type === 'frame' && engine) {
    const t0 = performance.now();
    engine.render(m.t, new Uint32Array(m.buf));
    (self as unknown as Worker).postMessage({ buf: m.buf, cost: performance.now() - t0, W: m.W, H: m.H }, [m.buf]);
  }
};
