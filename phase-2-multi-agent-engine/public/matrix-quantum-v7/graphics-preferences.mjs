// Browser-local graphics preference. Never used by GO or live integrations.
const key = 'kirw.graphicsMode';
export const graphicsProfiles = Object.freeze({
  Automatic: null,
  High: Object.freeze({ratio: 1.75, interval: 42, sparks: 22}),
  Ultra: Object.freeze({ratio: 2, interval: 33, sparks: 38}),
  Balanced: Object.freeze({ratio: 1.5, interval: 55, sparks: 12}),
  Performance: Object.freeze({ratio: 1, interval: 100, sparks: 5}),
});
const valid = mode => typeof mode === 'string' && Object.hasOwn(graphicsProfiles, mode);

export function readGraphicsMode(compact) {
  try {
    const saved = globalThis.localStorage.getItem(key);
    if (valid(saved)) return saved;
  } catch {} // Private or restricted browsing may block storage.
  return 'Automatic';
}

export function saveGraphicsMode(mode) {
  if (!valid(mode)) return;
  try { globalThis.localStorage.setItem(key, mode); } catch {}
}

export function resolveProfile(mode, device, pixels) {
  if (valid(mode) && mode !== 'Automatic') return mode;
  const {deviceMemory:gb=4,hardwareConcurrency:cores=4,connection}=device;
  if (connection?.saveData || cores<=2 || gb<=2) return 'Performance';
  if (cores<=4 || gb<=4 || pixels>8500000) return 'Balanced';
  return cores>=8 && pixels<=4500000 ? 'Ultra' : 'High';
}

export const effects=['Particles','Lighting','Animation','Reflections','3D depth'];
export function readEffects(){
  return Object.fromEntries(effects.map(name=>{
    try { return [name,globalThis.localStorage.getItem('kirw.fx.'+name)!=='off']; }
    catch { return [name,true]; }
  }));
}
export function saveEffect(name,on){
  if(effects.includes(name)){
    try { globalThis.localStorage.setItem('kirw.fx.'+name,on?'on':'off'); } catch {}
  }
}
