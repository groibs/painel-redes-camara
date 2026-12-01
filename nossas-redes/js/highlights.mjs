import {postHref,escapeHTML as e,LABELS} from './feed-model.mjs';
import {publicationBadges} from './social-links.mjs';
import {arrowIcon} from './site-shell.mjs';

export function highlightsMarkup(posts,slugs=[],prefix=''){
  return posts.filter(post=>post.media[0]).slice(0,3).map(post=>{
    const networks=(post.publications||[{source:post.source}]).map(link=>LABELS[link.source]).join(' e ');
    return `<a href="${postHref(post,slugs,prefix)}" class="feature feature--original" aria-label="Abrir publicação: ${e(post.title)} — ${networks}"><div class="feature-media"><img class="feature-photo" src="${e(post.media[0])}" alt="" referrerpolicy="no-referrer"><span class="feature-platforms">${publicationBadges(post,prefix)}</span></div><div class="feature__bottom"><strong>${e(post.title)}</strong><span>Ver publicação ${arrowIcon}</span></div></a>`;
  }).join('');
}
