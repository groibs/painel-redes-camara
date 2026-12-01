import {SNAPSHOT_URL,normalizeSnapshot,mergeSnapshots} from './feed-model.mjs';
const CACHE_KEY='nossas-redes-original-snapshot-v2';
let currentRequest;
function cached(){try{return JSON.parse(localStorage.getItem(CACHE_KEY));}catch{return null;}}
export function bestAvailableSnapshot(seed){
  try{const snapshot=mergeSnapshots(seed,cached());return {snapshot,model:normalizeSnapshot(snapshot)};}catch{return null;}
}
export function loadCurrentSnapshot(seed){
  if(currentRequest)return currentRequest;
  currentRequest=(async()=>{
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),12000);
    try{
      const response=await fetch(SNAPSHOT_URL,{cache:'no-store',credentials:'omit',signal:controller.signal});
      if(!response.ok)throw new Error('A coleta está temporariamente indisponível');
      const text=await response.text();if(text.length>2000000)throw new Error('Coleta acima do tamanho esperado');
      const snapshot=mergeSnapshots(seed,cached(),JSON.parse(text));normalizeSnapshot(snapshot);
      try{localStorage.setItem(CACHE_KEY,JSON.stringify(snapshot));}catch{}
      return snapshot;
    }finally{clearTimeout(timer);}
  })().finally(()=>{currentRequest=null;});return currentRequest;
}
