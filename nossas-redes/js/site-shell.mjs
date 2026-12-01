export const arrowIcon='<svg class="ui-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>';
export const downIcon='<svg class="ui-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14m-6-6 6 6 6-6"/></svg>';
export function navigationMarkup(prefix='',active='home',search=false){
  const links=[['home',prefix||'#topo','Início'],['feed',prefix+'#feed','Publicações'],['about',prefix+'sobre-nos/','Sobre nós']];
  return `<nav class="header-nav" aria-label="Navegação principal">${links.map(([id,href,label])=>`<a class="header-nav__link${active===id?' active':''}" href="${href}"${active===id?' aria-current="page"':''}>${label}</a>`).join('')}${search?'<button class="header-nav__search" id="header-search" type="button" aria-label="Ir para a busca"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.6"/><path d="m16 16 5 5"/></svg></button>':''}</nav>`;
}
import {profileLinks} from './social-links.mjs';

export function footerMarkup(prefix='',collection=false){
  return `<footer class="site-footer"><div class="container footer-inner"><div class="footer-brand">Nossas Redes <span>/</span> Câmara dos Deputados</div><p>Versão experimental. Não é um canal oficial ou publicação institucional.</p><a href="#topo">Voltar ao topo ${downIcon}</a></div><nav class="container footer-profiles profile-links" aria-label="Perfis oficiais da Câmara dos Deputados">${profileLinks(prefix)}</nav>${collection?'<div class="container footer-collection"><p id="collection-status" class="collection-status" role="status">Consultando as publicações da Câmara.</p></div>':''}</footer>`;
}
