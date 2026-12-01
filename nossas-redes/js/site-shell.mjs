export function navigationMarkup(prefix='',active='home',search=false){
  const links=[['home',prefix||'#topo','Início'],['feed',prefix+'#feed','Publicações'],['about',prefix+'sobre-nos/','Sobre nós']];
  return `<nav class="header-nav" aria-label="Navegação principal">${links.map(([id,href,label])=>`<a class="header-nav__link${active===id?' active':''}" href="${href}"${active===id?' aria-current="page"':''}>${label}</a>`).join('')}${search?'<button class="header-nav__search" id="header-search" type="button" aria-label="Ir para a busca"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.6"/><path d="m16 16 5 5"/></svg></button>':''}</nav>`;
}
