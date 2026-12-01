import {postHref,escapeHTML as e,LABELS} from './feed-model.mjs';
import {publicationBadges} from './social-links.mjs';
import {arrowIcon} from './site-shell.mjs';

export function highlightsMarkup(posts,slugs=[],prefix=''){
  const selected=posts.filter(post=>post.media[0]).slice(0,3);
  const feature=(post,main)=>{
    const networks=(post.publications||[{source:post.source}]).map(link=>LABELS[link.source]).join(' e ');
    return `<a href="${postHref(post,slugs,prefix)}" class="feature ${main?'feature--main':'feature--small'} feature--framed" aria-label="Abrir publicação: ${e(post.title)} — ${networks}"><img class="feature-backdrop" src="${e(post.media[0])}" alt="" aria-hidden="true" referrerpolicy="no-referrer"><img class="feature-photo" src="${e(post.media[0])}" alt="" referrerpolicy="no-referrer"><span class="feature-platforms">${publicationBadges(post,prefix)}</span><div class="feature__bottom"><strong>${e(post.title)}</strong>${main?`<span>Veja a publicação original ${arrowIcon}</span>`:''}</div></a>`;
  };
  return selected.length?feature(selected[0],true)+`<div class="features-side">${selected.slice(1).map(post=>feature(post,false)).join('')}</div>`:'';
}
