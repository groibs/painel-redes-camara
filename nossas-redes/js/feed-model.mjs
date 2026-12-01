import {SOCIAL_PROFILES} from './networks.mjs';
export const SNAPSHOT_URL = 'https://raw.githubusercontent.com/groibs/painel-redes-camara/social-data/social/snapshot.json';
export const MAX_OBSERVATION_AGE = 7 * 24 * 60 * 60 * 1000;
export const NETWORKS = ['instagram','tiktok','x','linkedin','kwai','facebook','threads','bluesky','pinterest'];
export const LABELS = Object.fromEntries(Object.entries(SOCIAL_PROFILES).map(([source,value])=>[source,value.label]));
export const FORMATS = {image:'Imagem',video:'Vídeo',carousel:'Carrossel',text:'Texto'};

export function safeHttps(value) {
  if (typeof value !== 'string' || value.length > 5000) return null;
  try { const url=new URL(value); return url.protocol==='https:'&&!url.username&&!url.password?url.href:null; } catch { return null; }
}
export function originalSource(value) {
  const address=safeHttps(value); if(!address)return null;
  const url=new URL(address);
  if(['www.instagram.com','instagram.com'].includes(url.hostname)&&/^\/(?:p|reel)\/[\w-]+\/?$/.test(url.pathname))return 'instagram';
  if(['www.tiktok.com','tiktok.com'].includes(url.hostname)&&/^\/@camaradosdeputados\/video\/\d+\/?$/.test(url.pathname))return 'tiktok';
  if(['x.com','www.x.com','twitter.com','www.twitter.com'].includes(url.hostname)&&/^\/camaradeputados\/status\/\d+\/?$/.test(url.pathname))return 'x';
  if(['www.linkedin.com','pt.linkedin.com','br.linkedin.com'].includes(url.hostname)&&/^\/posts\/camaradosdeputados_[^/]+-activity-\d+-[^/]+\/?$/.test(url.pathname))return 'linkedin';
  if(['www.kwai.com','kwai.com'].includes(url.hostname)&&/^\/@camaradosdeputados\/video\/\d+\/?$/.test(url.pathname))return 'kwai';
  if(['www.facebook.com','facebook.com'].includes(url.hostname)&&/^\/camaradeputados\/(?:posts\/[\w]+|videos\/\d+)\/?$/.test(url.pathname))return 'facebook';
  if(['www.threads.com','threads.com','www.threads.net','threads.net'].includes(url.hostname)&&/^\/@camaradosdeputados\/post\/[\w-]+\/?$/.test(url.pathname))return 'threads';
  if(url.hostname==='bsky.app'&&/^\/profile\/(?:camara\.leg\.br|camaradosdeputados\.bsky\.social|did:plc:ndqm4sqxiroxdx5aik2dk2ig)\/post\/[a-z0-9]{13}\/?$/.test(url.pathname))return 'bluesky';
  if(['www.pinterest.com','br.pinterest.com','pinterest.com'].includes(url.hostname)&&/^\/pin\/\d+\/?$/.test(url.pathname))return 'pinterest';
  return null;
}
const validDate=(value,now)=>typeof value==='string'&&/(?:Z|[+-]\d{2}:\d{2})$/.test(value)&&Number.isFinite(Date.parse(value))&&Date.parse(value)<=now+300000;
const observed=value=>value?.postsObservedAt||value?.observedAt;

const captionKey=value=>String(value).normalize('NFKC').toLocaleLowerCase('pt-BR').replace(/https?:\/\/\S+|(?:www\.|cd\.leg\.br\/)\S+|#\S+|@[\w.]+/g,'').replace(/\b(pln?|pec|plp|mpv?|lei)\s+(\d[\d.]*)\/(?:20)?(\d{2})\b/g,'$1 $2/$3').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const postTime=post=>Date.parse(post.publishedAt||post.publishedDate)||0;
const newsNetworks=new Set(['facebook','threads','bluesky','x']);
const compatible=(a,b)=>a.type===b.type||(newsNetworks.has(a.source)&&newsNetworks.has(b.source)&&[a.type,b.type].every(type=>['text','image'].includes(type)));
function sameVisual(a,b){
  if(!/^[a-f0-9]{64}$/.test(a.mediaFingerprint||'')||!/^[a-f0-9]{64}$/.test(b.mediaFingerprint||'')||!a.mediaAspect||!b.mediaAspect||Math.abs(a.mediaAspect/b.mediaAspect-1)>.08)return false;
  let value=BigInt('0x'+a.mediaFingerprint)^BigInt('0x'+b.mediaFingerprint),distance=0;
  while(value){value&=value-1n;if(++distance>12)return false;}return true;
}
function samePublication(a,b){
  if(!compatible(a,b))return false;
  const left=captionKey(a.description),right=captionKey(b.description),dated=postTime(a)&&postTime(b);
  if(dated&&Math.abs(postTime(a)-postTime(b))>3*24*60*60*1000)return false;
  if(left.length>=100&&left===right)return true;
  // Similar wording alone is not enough: also require the same original art.
  if(!dated||Math.min(left.length,right.length)<100||!sameVisual(a,b))return false;
  if(JSON.stringify(left.match(/\d+/g)||[])!==JSON.stringify(right.match(/\d+/g)||[]))return false;
  if(JSON.stringify(left.match(/(?:^| )(?:não|nunca|sem)(?= |$)/g)||[])!==JSON.stringify(right.match(/(?:^| )(?:não|nunca|sem)(?= |$)/g)||[]))return false;
  const words=value=>new Set(value.split(' ')),x=words(left),y=words(right);
  return 2*[...x].filter(word=>y.has(word)).length/(x.size+y.size)>=.88;
}
export function groupPublications(posts){
  const groups=[];
  for(const post of posts){
    const matches=groups.filter(group=>!group.members.some(member=>member.source===post.source)&&group.members.every(member=>samePublication(member,post)));
    const publication={source:post.source,url:post.original,slug:post.slug,publishedAt:post.publishedAt,publishedDate:post.publishedDate};
    if(matches.length===1){
      const group=matches[0].post;group.publications.push(publication);group.aliases.push(post.slug);
      matches[0].members.push(post);
      group.sourceNote='Publicação da Câmara dos Deputados disponível no '+group.publications.map(link=>LABELS[link.source]).join(', ')+'.';
    }else groups.push({members:[post],post:{...post,publications:[publication],aliases:[post.slug]}});
  }
  return groups.map(group=>group.post);
}

export function mergeSnapshots(...snapshots) {
  const result={collectedAt:'1970-01-01T00:00:00Z',postErrors:{}};
  for(const snapshot of snapshots){
    if(!snapshot||!validDate(snapshot.collectedAt,Date.now()))continue;
    if(Date.parse(snapshot.collectedAt)>Date.parse(result.collectedAt)){result.collectedAt=snapshot.collectedAt;result.postErrors=snapshot.postErrors||{};}
    for(const network of NETWORKS){
      const value=snapshot[network];
      if(!value||!Array.isArray(value.posts)||!validDate(observed(value),Date.now()))continue;
      if(!result[network]||Date.parse(observed(value))>=Date.parse(observed(result[network])))result[network]=value;
    }
  }
  return result;
}

export function normalizeSnapshot(snapshot,{now=Date.now()}={}) {
  if(!snapshot||!validDate(snapshot.collectedAt,now))throw new Error('Coleta inválida');
  const posts=[],sources={},seen=new Set();let validSources=0;
  for(const source of NETWORKS){
    const value=snapshot[source],stamp=observed(value);
    if(!value||!Array.isArray(value.posts)||!validDate(stamp,now)||now-Date.parse(stamp)>MAX_OBSERVATION_AGE)continue;
    validSources++;
    const start=posts.length;
    for(const item of value.posts.slice(0,20)){
      if(!item||typeof item.id!=='string'||!/^[-\w]{1,100}$/.test(item.id)||typeof item.caption!=='string'||item.caption.length>8000||!Object.hasOwn(FORMATS,item.type))continue;
      const original=safeHttps(item.permalink);
      if(originalSource(original)!==source||seen.has(original))continue;
      const publishedAt=validDate(item.publishedAt,now)?item.publishedAt:null;
      const publishedDate=typeof item.publishedDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(item.publishedDate)&&Number.isFinite(Date.parse(item.publishedDate))?item.publishedDate:null;
      if(item.publishedAt&&!publishedAt)continue;
      seen.add(original);
      const line=item.caption.trim().split(/\n|(?<=[.!?])\s/)[0];
      const title=(line.length>130?line.slice(0,127).replace(/\s+\S*$/,'')+'…':line)||'Publicação da Câmara dos Deputados';
      const media=(Array.isArray(item.mediaUrls)&&item.mediaUrls.length?item.mediaUrls:[item.mediaUrl]).map(safeHttps).filter(Boolean).slice(0,12);
      const url=new URL(original);
      const embed=source==='instagram'?`https://www.instagram.com${url.pathname.replace(/\/?$/,'/')}embed/`:source==='tiktok'?`https://www.tiktok.com/player/v1/${url.pathname.match(/\/video\/(\d+)/)[1]}?autoplay=0&description=1`:null;
      const account=source==='x'||source==='facebook'?'@camaradeputados':source==='linkedin'?'Câmara dos Deputados':source==='bluesky'?'@camaradosdeputados.bsky.social':'@camaradosdeputados';
      posts.push({slug:`coleta-${source}-${item.id}`,id:item.id,title,category:'Publicações originais',source,type:item.type,date:publishedAt?.slice(0,10)||publishedDate,publishedAt,publishedDate,account,original,description:item.caption,verified:true,isCollected:true,media,poster:media[0]||null,embed,videoUrl:safeHttps(item.videoUrl),mediaFingerprint:item.mediaFingerprint,mediaAspect:Number.isFinite(item.mediaAspect)?item.mediaAspect:null,alt:`Publicação original: ${title}`,observedAt:stamp,sourceNote:`Publicação original da Câmara dos Deputados no ${LABELS[source]}.`,limited:Boolean(value.postsLimited)});
    }
    sources[source]={count:posts.length-start,observedAt:stamp,limited:Boolean(value.postsLimited)};
  }
  if(!validSources)throw new Error('Nenhuma coleta original válida nos últimos sete dias');
  const grouped=groupPublications(posts);
  grouped.sort((a,b)=>{
    const difference=Math.max(0,...b.publications.map(postTime))-Math.max(0,...a.publications.map(postTime));
    if(difference)return difference;
    if(a.source===b.source&&a.source==='tiktok'&&/^\d+$/.test(a.id)&&/^\d+$/.test(b.id))return BigInt(a.id)>BigInt(b.id)?-1:1;
    return NETWORKS.indexOf(a.source)-NETWORKS.indexOf(b.source);
  });
  const stamps=Object.values(sources).map(value=>value.observedAt).sort();
  return {posts:grouped,sources,observedAt:stamps.at(-1),collectedAt:snapshot.collectedAt};
}
export function mergePosts(recent) { return recent.filter(post=>post.isCollected); }
export const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function postHref(post,staticSlugs=[],prefix='') {
  return staticSlugs.includes(post.slug)?`${prefix}conteudos/${encodeURIComponent(post.slug)}/`:`${prefix}publicacao/?id=${encodeURIComponent(post.slug)}&origem=${encodeURIComponent(post.original)}`;
}
export function dateLabel(post,long=false) {
  if(post.publishedAt)return new Date(post.publishedAt).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:long?'long':'short',year:'numeric'});
  if(post.publishedDate)return new Date(post.publishedDate+'T12:00:00Z').toLocaleDateString('pt-BR',{timeZone:'UTC',day:'2-digit',month:long?'long':'short',year:'numeric'});
  return 'Data disponível na rede original';
}
