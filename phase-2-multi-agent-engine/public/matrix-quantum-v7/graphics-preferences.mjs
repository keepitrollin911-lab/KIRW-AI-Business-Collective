// Browser-local graphics preference. Never used by GO or live integrations.
const key = 'kirw.graphicsMode';
export const graphicsProfiles = Object.freeze({
  Ultra: Object.freeze({ratio: 2, interval: 33}),
  Balanced: Object.freeze({ratio: 1.5, interval: 55}),
  Performance: Object.freeze({ratio: 1, interval: 100}),
});
const valid = mode => typeof mode === 'string' && Object.hasOwn(graphicsProfiles, mode);

export function readGraphicsMode(compact) {
  try {
    const saved = globalThis.localStorage.getItem(key);
    if (valid(saved)) return saved;
  } catch {} // Private or restricted browsing may block storage.
  return compact ? 'Performance' : 'Balanced';
}

export function saveGraphicsMode(mode) {
  if (!valid(mode)) return;
  try { globalThis.localStorage.setItem(key, mode); } catch {}
}
