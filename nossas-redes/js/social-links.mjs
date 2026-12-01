import {LABELS,escapeHTML as e} from './feed-model.mjs';
import {SOCIAL_PROFILES} from './networks.mjs';

export function profileLinks(prefix=''){
  return Object.entries(SOCIAL_PROFILES).map(([source,{label,url}])=>`<a class="profile-link" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="Câmara dos Deputados no ${label} — abre em nova aba" title="${label}"><img src="${prefix}media/brands/${source}.svg" alt="" aria-hidden="true"></a>`).join('');
}
export function networkFilterButtons(){
  const all='<button class="network-chip is-active" type="button" data-source="all" aria-pressed="true" aria-label="Todas as redes" title="Todas as redes"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg></button>';
  return all+Object.entries(SOCIAL_PROFILES).map(([source,{label}])=>`<button class="network-chip" type="button" data-source="${source}" aria-pressed="false" aria-label="${label}" title="${label}"><img src="media/brands/${source}.svg" alt="" aria-hidden="true"></button>`).join('');
}
export function publicationLinks(post,prefix='',detail=false){
  return (post.publications||[{source:post.source,url:post.original}]).map(({source,url})=>`<a class="${detail?'original-link':'source-icon source-icon--'+source}" href="${e(url)}" target="_blank" rel="noopener noreferrer" aria-label="Ver esta publicação no ${LABELS[source]}" title="Ver esta publicação no ${LABELS[source]}"><img class="source-brand-img" src="${prefix}media/brands/${source}.svg" alt="" aria-hidden="true">${detail?`<span>Ver no ${LABELS[source]}</span>`:''}</a>`).join('');
}
export function publicationBadges(post,prefix=''){
  return (post.publications||[{source:post.source}]).map(({source})=>`<span class="source-icon source-icon--${source}" title="${LABELS[source]}"><img class="source-brand-img" src="${prefix}media/brands/${source}.svg" alt="${LABELS[source]}"></span>`).join('');
}
