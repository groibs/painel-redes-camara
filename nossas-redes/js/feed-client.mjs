import {SNAPSHOT_URL, normalizeSnapshot} from './feed-model.mjs';

const CACHE_KEY = 'nossas-redes-public-snapshot-v1';
let currentRequest;

export function bestAvailableSnapshot(seed) {
  const candidates = [seed];
  try { candidates.push(JSON.parse(localStorage.getItem(CACHE_KEY))); } catch {}
  return candidates.flatMap(snapshot => {
    try { return [{snapshot, model: normalizeSnapshot(snapshot)}]; } catch { return []; }
  }).sort((a,b) => Date.parse(b.model.observedAt) - Date.parse(a.model.observedAt))[0] || null;
}

export function loadCurrentSnapshot() {
  if (currentRequest) return currentRequest;
  currentRequest = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(SNAPSHOT_URL, {cache:'no-store', credentials:'omit', signal:controller.signal});
      if (!response.ok) throw new Error('A coleta está temporariamente indisponível');
      const text = await response.text();
      if (text.length > 2000000) throw new Error('Coleta acima do tamanho esperado');
      const snapshot = JSON.parse(text);
      normalizeSnapshot(snapshot);
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(snapshot)); } catch {}
      return snapshot;
    } finally { clearTimeout(timer); }
  })().finally(() => { currentRequest = null; });
  return currentRequest;
}
