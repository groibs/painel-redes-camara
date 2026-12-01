import {LABELS,escapeHTML as e} from './feed-model.mjs';
import {SOCIAL_PROFILES} from './networks.mjs';

export function profileLinks(prefix=''){
  return Object.entries(SOCIAL_PROFILES).map(([source,{label,url}])=>`<a class="profile-link" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="Câmara dos Deputados no ${label} — abre em nova aba" title="${label}"><img src="${prefix}media/brands/${source}.svg" alt="" aria-hidden="true"></a>`).join('');
}
export function publicationLinks(post,prefix='',detail=false){
  return (post.publications||[{source:post.source,url:post.original}]).map(({source,url})=>`<a class="${detail?'original-link':'source-icon source-icon--'+source}" href="${e(url)}" target="_blank" rel="noopener noreferrer" aria-label="Ver esta publicação no ${LABELS[source]}" title="Ver esta publicação no ${LABELS[source]}"><img class="source-brand-img" src="${prefix}media/brands/${source}.svg" alt="" aria-hidden="true">${detail?`<span>Ver no ${LABELS[source]}</span>`:''}</a>`).join('');
}
export function publicationBadges(post,prefix=''){
  return (post.publications||[{source:post.source}]).map(({source})=>`<span class="source-icon source-icon--${source}" title="${LABELS[source]}"><img class="source-brand-img" src="${prefix}media/brands/${source}.svg" alt="${LABELS[source]}"></span>`).join('');
}
