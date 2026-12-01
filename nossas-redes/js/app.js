(async()=>{
  'use strict';
  const {normalizeSnapshot,postHref,dateLabel,escapeHTML:e,LABELS,FORMATS}=await import('./feed-model.mjs');
  const {bestAvailableSnapshot,loadCurrentSnapshot}=await import('./feed-client.mjs');
  const {mediaMarkup,bindMedia}=await import('./media.mjs');
  const {publicationLinks,publicationBadges}=await import('./social-links.mjs');
  const {SOCIAL_PROFILES}=await import('./networks.mjs');
  const {highlightsMarkup}=await import('./highlights.mjs');
  const {arrowIcon}=await import('./site-shell.mjs');
  let posts=(window.HUB_POSTS||[]).filter(post=>post.isCollected);
  const grid=document.getElementById('feed-grid'),empty=document.getElementById('feed-empty'),loader=document.getElementById('feed-loader'),end=document.getElementById('feed-end'),counter=document.getElementById('result-count'),query=document.getElementById('query-filter'),status=document.getElementById('collection-status');
  const networks=document.querySelector('.network-filters');
  const clean=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const href=post=>postHref(post,window.HUB_STATIC_SLUGS||[]);
  let state={type:'all',source:'all',query:'',shown:0},filtered=[],resize;
  const chunkSize=8;
  function formatCard(post){
    const long=post.description.length>215;
    return `<article class="post-card" data-slug="${e(post.slug)}"><div class="post-card__inner">
      <div class="post-head"><div class="post-avatar"><img class="account-photo" src="media/foto-perfil-camara.png" alt=""></div><div class="post-identity"><span class="post-identity__name">${e(post.account)}</span><span class="post-identity__date">${e(dateLabel(post))} · ${FORMATS[post.type]}</span></div><span class="post-networks">${publicationBadges(post)}</span></div>
      ${mediaMarkup(post,{href:href(post)})}<div class="post-content"><a class="post-body-link" href="${href(post)}" aria-label="Abrir publicação completa: ${e(post.title)}"><p class="post-category">${LABELS[post.source]} · PUBLICAÇÃO ORIGINAL</p><h3 class="post-title">${e(post.title)}</h3><p class="post-desc${long?' is-clamped':''}">${e(post.description)}</p></a>${long?'<button type="button" class="desc-expand" aria-expanded="false">Ler mais</button>':''}</div>
      <div class="source-indicator"><span class="post-proof post-proof--verified">${post.publications?.length>1?'Disponível em '+post.publications.length+' redes':'Publicação original'}</span><span class="post-social-links">${publicationLinks(post)}</span></div>
      <div class="post-footer"><span class="post-original">Câmara dos Deputados</span><a class="post-link" href="${href(post)}" aria-label="Abrir publicação completa: ${e(post.title)}">Abrir publicação</a></div>
    </div></article>`;
  }
  function layout(card){
    if(!card?.isConnected)return;const inner=card.querySelector('.post-card__inner');if(!inner)return;
    const gap=parseFloat(getComputedStyle(grid).rowGap)||17,row=parseFloat(getComputedStyle(grid).gridAutoRows)||8;
    card.style.gridRowEnd=`span ${Math.max(1,Math.ceil((inner.getBoundingClientRect().height+gap)/(row+gap)))}`;
  }
  function observe(){
    resize?.disconnect();resize=new ResizeObserver(entries=>requestAnimationFrame(()=>entries.forEach(entry=>layout(entry.target.closest('.post-card')))));
    grid.querySelectorAll('.post-card__inner').forEach(inner=>resize.observe(inner));requestAnimationFrame(()=>grid.querySelectorAll('.post-card').forEach(layout));
  }
  function insertMore(){
    const batch=filtered.slice(state.shown,state.shown+chunkSize);grid.insertAdjacentHTML('beforeend',batch.map(formatCard).join(''));state.shown+=batch.length;
    loader.hidden=state.shown>=filtered.length;end.hidden=!filtered.length||state.shown<filtered.length;observe();
  }
  function refresh(){
    const term=clean(state.query.trim());filtered=posts.filter(post=>(state.type==='all'||post.type===state.type)&&(state.source==='all'||(post.publications||[{source:post.source}]).some(link=>link.source===state.source))&&(!term||clean([post.title,post.description,post.account].join(' ')).includes(term)));
    grid.replaceChildren();state.shown=0;counter.textContent=`${filtered.length} publicaç${filtered.length===1?'ão':'ões'}`;empty.hidden=filtered.length>0;
    const selected=SOCIAL_PROFILES[state.source],hasSource=posts.some(post=>(post.publications||[{source:post.source}]).some(link=>link.source===state.source));
    empty.innerHTML=selected&&!hasSource?`<p>Ainda não há publicações do ${selected.label} nesta seleção.</p><a href="${selected.url}" target="_blank" rel="noopener noreferrer">Acompanhar a Câmara no ${selected.label} ${arrowIcon}</a>`:'Nenhuma publicação encontrada. Tente outra busca ou altere os filtros.';
    insertMore();
  }
  function reflectFilters(){
    networks.querySelectorAll('[data-source]').forEach(button=>{const active=button.dataset.source===state.source;button.classList.toggle('is-active',active);button.setAttribute('aria-pressed',String(active));});
    document.querySelectorAll('[data-filter]').forEach(button=>{const active=button.dataset.filter===state.type;button.classList.toggle('is-active',active);button.setAttribute('aria-pressed',String(active));});query.value=state.query;
  }
  networks.addEventListener('click',event=>{const button=event.target.closest('[data-source]');if(button){state.source=button.dataset.source;reflectFilters();refresh();}});
  document.querySelector('.filter-chips').addEventListener('click',event=>{const button=event.target.closest('[data-filter]');if(button){state.type=button.dataset.filter;reflectFilters();refresh();}});
  query.addEventListener('input',()=>{state.query=query.value;refresh();});
  document.getElementById('header-search').addEventListener('click',()=>{document.getElementById('feed').scrollIntoView({behavior:'smooth'});query.focus({preventScroll:true});});
  grid.addEventListener('click',event=>{
    const button=event.target.closest('.desc-expand');if(button){const card=button.closest('.post-card');const expanded=card.querySelector('.post-desc').classList.toggle('expanded');button.textContent=expanded?'Mostrar menos':'Ler mais';button.setAttribute('aria-expanded',String(expanded));requestAnimationFrame(()=>layout(card));}
    if(event.target.closest('.post-link,.post-body-link,.post-media-link'))try{sessionStorage.setItem('hubFeedOriginalState',JSON.stringify({...state,scrollY:window.scrollY}));}catch{}
  });
  bindMedia(grid);
  let saved;try{saved=JSON.parse(sessionStorage.getItem('hubFeedOriginalState')||'null');sessionStorage.removeItem('hubFeedOriginalState');}catch{}
  if(saved){state={type:Object.hasOwn(FORMATS,saved.type)?saved.type:'all',source:Object.hasOwn(SOCIAL_PROFILES,saved.source)?saved.source:'all',query:String(saved.query||''),shown:0};}
  reflectFilters();refresh();
  const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)&&!loader.hidden)insertMore();},{rootMargin:'450px'});observer.observe(loader);
  window.addEventListener('resize',()=>requestAnimationFrame(()=>grid.querySelectorAll('.post-card').forEach(layout)));
  let hasSnapshot=false;
  function applySnapshot(snapshot,cached=false){
    const feed=normalizeSnapshot(snapshot);posts=feed.posts;hasSnapshot=true;const shown=state.shown;refresh();while(state.shown<Math.min(shown,filtered.length))insertMore();
    const sourceText=Object.entries(feed.sources).map(([network,value])=>`${LABELS[network]}: ${value.count} · ${new Date(value.observedAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}${value.limited?' (seleção verificada; linha do tempo indisponível)':''}`);
    status.textContent='Coletas — '+sourceText.join(' | ')+(cached?' · Última coleta disponível.':'');
    status.dataset.state=cached||Object.values(feed.sources).some(value=>Date.now()-Date.parse(value.observedAt)>6*60*60*1000)?'cached':'ok';
    for(const button of networks.querySelectorAll('[data-source]'))if(button.dataset.source!=='all'){const available=feed.sources[button.dataset.source]?.count||0;button.title=LABELS[button.dataset.source]+' · '+(available?`${available} publicações originais`:'Nenhuma publicação disponível nesta coleta');}
    document.querySelector('.features-grid').innerHTML=highlightsMarkup(posts,window.HUB_STATIC_SLUGS||[]);
    document.getElementById('feature-heading').textContent='Publicações originais';
  }
  const available=bestAvailableSnapshot(window.HUB_SNAPSHOT);if(available)applySnapshot(available.snapshot,true);
  async function update(){try{applySnapshot(await loadCurrentSnapshot(window.HUB_SNAPSHOT));}catch{if(!hasSnapshot)status.textContent='A coleta está temporariamente indisponível. Nenhum conteúdo ilustrativo é exibido.';else if(!status.textContent.endsWith(' · Última coleta disponível.'))status.textContent+=' · Última coleta disponível.';status.dataset.state='cached';}}
  void update();setInterval(()=>{if(document.visibilityState==='visible')void update();},300000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void update();});
  if(saved&&Number.isFinite(saved.scrollY)){setTimeout(()=>window.scrollTo({top:saved.scrollY,behavior:'instant'}),150);}
})();
