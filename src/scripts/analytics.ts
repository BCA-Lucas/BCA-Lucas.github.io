// Eventos para GoatCounter (si está activado en src/config.ts). Sin cookies ni datos personales:
// solo cuenta qué secciones se abren y por qué camino, qué modos se usan y qué huevos de Pascua se encuentran.
type GC = { count?: (o: { path: string; title?: string; event?: boolean }) => void };

const SECTION: Record<string, string> = {
  mosca: 'sobre-mi', boya: 'contacto', cucharilla: 'proyectos', gusano: 'seguridad', pez: 'stack', howmade: 'como-esta-hecha',
};

export function track(path: string, title = path) {
  const gc = (window as unknown as { goatcounter?: GC }).goatcounter;
  try { gc?.count?.({ path, title, event: true }); } catch { /* bloqueado por el navegador: da igual */ }
}

/** Escucha los eventos de la página y los cuenta. */
export function initAnalytics() {
  addEventListener('lure:catch', (e) => {
    const d = (e as CustomEvent).detail ?? {};
    const how = d.via ?? (d.at ? 'pescando' : 'menu');
    if (SECTION[d.lure]) track(`seccion-${SECTION[d.lure]}`, `Sección ${SECTION[d.lure]} (${how})`);
  });
  addEventListener('view:all', () => track('ver-todo', 'Ver todo sin pescar'));
  addEventListener('sea:egg', (e) => track(`huevo-${(e as CustomEvent).detail.id}`, 'Huevo de Pascua'));
  addEventListener('sky:set', (e) => { const d = (e as CustomEvent).detail; track(`cielo-${d.k}-${d.v}`, 'Cambia el cielo'); });
  addEventListener('sea:feed', (e) => { if ((e as CustomEvent).detail.on) track('cebo', 'Da de comer a los peces'); });
  addEventListener('sea:workers', () => track('demo-workers', 'Demo de workers'));
  document.getElementById('mode-btn')?.addEventListener('click', () => {
    if (document.body.classList.contains('arcade')) track('modo-arcade', 'Entra en el modo arcade');
  });
}
