/* Nossas Redes — protótipo interativo de publicações */
(async()=>{
  'use strict';
  const {normalizeSnapshot, mergePosts, postHref}=await import('./feed-model.mjs');
  const {bestAvailableSnapshot, loadCurrentSnapshot}=await import('./feed-client.mjs');
  const curated=(window.HUB_POSTS||[]).filter(p=>p.verified&&!p.isCollected);
  let posts=(window.HUB_POSTS||[]).filter(p=>p.verified);
  const grid=document.getElementById('feed-grid');
  const empty=document.getElementById('feed-empty');
  const loader=document.getElementById('feed-loader');
  const end=document.getElementById('feed-end');
  const counter=document.getElementById('result-count');
  const queryEl=document.getElementById('query-filter');
  const networkFilters=document.querySelector('.network-filters');
  const labels={instagram:'Instagram',tiktok:'TikTok',kwai:'Kwai',linkedin:'LinkedIn',facebook:'Facebook',x:'X (Twitter)',telegram:'Telegram'};
  const icon=(src)=>`<img class="source-brand-img" src="media/brands/${src}.svg" alt="" aria-hidden="true">`;
  const formats={video:'Vídeo',carousel:'Carrossel',image:'Imagem',text:'Texto'};
  let state={type:'all',source:'all',query:'',shown:0};
  let observer=null,resizeObserver=null;
  let filtered=[];
  const chunkSize=8;
  const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const clean=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const dateFmt=p=>p.publishedAt?new Date(p.publishedAt).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'short',year:'numeric'}):p.datePrecision==='month'?new Date(`${p.date}T12:00:00`).toLocaleDateString('pt-BR',{month:'long',year:'numeric'}):new Date(`${p.date}T12:00:00`).toLocaleDateString('pt-BR',{day:'2-digit',month:'short',year:'numeric'});
  const href=p=>postHref(p,window.HUB_STATIC_SLUGS||[]);
  const mediaPath=x=>/^https:\/\//.test(x||'')?x:`media/${x}`;
  const logo='<img src="media/foto-perfil-camara.png" alt="" class="account-photo">';

  const verifiedLabel=p=>p.verified?'Post com link original':'Conteúdo demonstrativo';
  const originLinks=p=>[...(p.original?[{source:p.source,url:p.original}]:[]),...(p.alternatives||[])];
  const formatMedia=p=>{
    if(p.isCollected){
      const image=p.media[0]?`<img class="${p.type==='video'?'video-poster':'media-image'}" src="${escapeHTML(p.media[0])}" alt="${escapeHTML(p.alt)}" loading="lazy" referrerpolicy="no-referrer">`:'<div class="media-unavailable">Prévia indisponível. Consulte a publicação original.</div>';
      if(p.type==='video'&&p.embed)return `<div class="media-video media-video--preview" data-embed="${escapeHTML(p.embed)}">${image}<button type="button" class="video-overlay" aria-label="Reproduzir vídeo original no Instagram"></button><span class="media-video__notice">Reproduzir publicação original</span></div>`;
      const note=p.type==='carousel'?'<p class="media-caption-note">Capa do carrossel. Abra o original para ver todas as imagens.</p>':'';
      return p.source==='instagram'?`<div class="instagram-media-host" data-posturl="${escapeHTML(p.original)}"><div class="instagram-media-host__fallback">${image}${note}</div><button class="original-preview-toggle" type="button">Ver publicação original aqui</button></div>`:image;
    }
    if(p.type==='text')return `<div class="post-text-only post-text-only--${p.source}" aria-label="Publicação textual"><span class="post-text-only__symbol" aria-hidden="true">${p.source==='x'?'X':'“'}</span><strong>${escapeHTML(p.title)}</strong><p>${escapeHTML(p.description)}</p></div>`;
    if(p.source==='instagram' && p.verified && p.original && /^https:\/\/www\.instagram\.com\/(?:p|reel)\//.test(p.original)){
      const fallback=p.type==='carousel'?`<div class="media-gallery" data-slide="0" data-count="${p.media.length}" tabindex="0" aria-label="Prévia demonstrativa: ${escapeHTML(p.title)}"><img class="media-gallery__img" src="${mediaPath(p.media[0])}" alt="${escapeHTML(p.alt)}" loading="lazy"><button class="gallery-nav prev" type="button" aria-label="Imagem anterior" disabled>‹</button><button class="gallery-nav next" type="button" aria-label="Próxima imagem">›</button></div><div class="gallery-dots">${p.media.map((_,i)=>`<span class="gallery-dot${i===0?' active':''}" aria-hidden="true"></span>`).join('')}</div>`:`<img class="media-image" src="${mediaPath(p.media[0])}" alt="${escapeHTML(p.alt)}" loading="lazy">`;
      return `<div class="instagram-media-host" data-posturl="${escapeHTML(p.original)}"><div class="instagram-media-host__fallback">${fallback}</div><button class="original-preview-toggle" type="button">Ver publicação original aqui</button></div>`;
    }
    if(p.type==='video')return `<div class="media-video media-video--preview" data-embed="${escapeHTML(p.embed||'')}"><img class="video-poster" src="${mediaPath(p.poster)}" alt="${escapeHTML(p.alt)}" loading="lazy"><button type="button" class="video-overlay" aria-label="${p.embed?'Carregar vídeo original':'Vídeo demonstrativo sem arquivo'}" ${p.embed?'':'disabled'}></button>${p.embed?'<span class="media-video__notice">Carregar player da plataforma</span>':'<span class="media-video__notice">Aguardando arquivo de vídeo</span>'}</div>`;
    if(p.type==='carousel')return `<div class="media-gallery" data-slide="0" data-count="${p.media.length}" tabindex="0" aria-label="Carrossel demonstrativo: ${escapeHTML(p.title)}"><img class="media-gallery__img" src="${mediaPath(p.media[0])}" alt="${escapeHTML(p.alt)}" loading="lazy" decoding="async"><button class="gallery-nav prev" type="button" aria-label="Imagem anterior" disabled>‹</button><button class="gallery-nav next" type="button" aria-label="Próxima imagem">›</button></div><div class="gallery-dots" aria-label="Posição no carrossel">${p.media.map((_,i)=>`<span class="gallery-dot${i===0?' active':''}" aria-hidden="true"></span>`).join('')}</div>`;
    return `<img class="media-image" src="${mediaPath(p.media[0])}" alt="${escapeHTML(p.alt)}" loading="lazy" decoding="async">`;
  };
  const formatCard=p=>{
    const expand=p.description.length>215;
    const origins=originLinks(p);
    return `<article class="post-card" data-slug="${escapeHTML(p.slug)}" data-media='${escapeHTML(JSON.stringify(p.media))}'>
       <div class="post-card__inner">
         <div class="post-head"><div class="post-avatar">${logo}</div><div class="post-identity"><span class="post-identity__name">${escapeHTML(p.account)}</span><time class="post-identity__date" datetime="${p.date}">${dateFmt(p)} · ${formats[p.type]}</time></div><span class="source-icon source-icon--${p.source}" title="Origem: ${labels[p.source]}" aria-label="Rede: ${labels[p.source]}">${icon(p.source)}</span></div>
         ${formatMedia(p)}
         <div class="post-content"><p class="post-category">${escapeHTML(p.category)}</p><h3 class="post-title">${escapeHTML(p.title)}</h3><p class="post-desc${expand?' is-clamped':''}">${escapeHTML(p.description)}</p>${expand?'<button type="button" class="desc-expand" aria-expanded="false">Ler mais</button>':''}</div>
         <div class="source-indicator"><span class="post-proof ${p.verified?'post-proof--verified':'post-proof--demo'}">${p.isCollected?'Publicação coletada':p.verified?'Seleção anterior · prévia ilustrativa':'SIMULAÇÃO'}</span>${origins.length?`<span class="post-social-links">${origins.map(o=>`<a title="Abrir no ${labels[o.source]}" href="${escapeHTML(o.url)}" target="_blank" rel="noopener noreferrer" class="source-icon source-icon--${o.source}">${icon(o.source)}</a>`).join('')}</span>`:''}</div>
         <div class="post-footer"><span class="post-original">${p.isCollected?'Perfil oficial da Câmara':p.type==='video'&&p.embed?'Vídeo incorporável':verifiedLabel(p)}</span><a class="post-link" href="${href(p)}" aria-label="Abrir publicação completa: ${escapeHTML(p.title)}">Abrir publicação</a></div>
       </div>
    </article>`;
  };
  function layoutCard(card){
    if(!card?.isConnected)return;
    const inner=card.querySelector('.post-card__inner');
    if(!inner)return;
    const gap=parseFloat(getComputedStyle(grid).rowGap)||17;
    const rowHeight=parseFloat(getComputedStyle(grid).gridAutoRows)||8;
    const height=inner.getBoundingClientRect().height;
    card.style.gridRowEnd=`span ${Math.max(1,Math.ceil((height+gap)/(rowHeight+gap)))}`;
  }
  function initMasonry(){
    resizeObserver?.disconnect();
    resizeObserver=new ResizeObserver(entries=>{requestAnimationFrame(()=>{for(const e of entries)layoutCard(e.target.closest('.post-card'));});});
    for(const card of grid.querySelectorAll('.post-card'))resizeObserver.observe(card.querySelector('.post-card__inner'));
    requestAnimationFrame(()=>grid.querySelectorAll('.post-card').forEach(layoutCard));
  }
  function refresh(){
    const q=clean(state.query.trim());
    filtered=posts.filter(p=>(state.type==='all'||p.type===state.type)&&(state.source==='all'||p.source===state.source)&&(!q||clean([p.title,p.description,p.category,p.account].join(' ')).includes(q)));
    grid.innerHTML='';
    state.shown=0;
    counter.textContent=`${filtered.length} publicaç${filtered.length===1?'ão':'ões'}`;
    empty.hidden=filtered.length>0;
    end.hidden=true;
    loader.hidden=filtered.length===0;
    insertMore();
    initMasonry();
  }
  function insertMore(){
    if(state.shown>=filtered.length){loader.hidden=true;end.hidden=filtered.length===0;return;}
    const next=filtered.slice(state.shown,state.shown+chunkSize);
    grid.insertAdjacentHTML('beforeend',next.map(formatCard).join(''));
    state.shown+=next.length;
    if(resizeObserver){grid.querySelectorAll('.post-card__inner').forEach(inner=>resizeObserver.observe(inner));}
    requestAnimationFrame(()=>grid.querySelectorAll('.post-card').forEach(layoutCard));
    loader.hidden=state.shown>=filtered.length;
    end.hidden=state.shown<filtered.length||filtered.length===0;
  }
  function gotoSlide(card,delta){
    const gallery=card.querySelector('.media-gallery');
    if(!gallery)return;
    const media=JSON.parse(card.dataset.media);
    const current=Number(gallery.dataset.slide||0);
    const next=Math.min(media.length-1,Math.max(0,current+delta));
    if(next===current)return;
    gallery.dataset.slide=next;
    const img=gallery.querySelector('img');
    img.src=mediaPath(media[next]);
    img.alt=`${card.querySelector('.post-title').textContent} — tela ${next+1} de ${media.length}`;
    gallery.querySelector('.prev').disabled=next===0;
    gallery.querySelector('.next').disabled=next===media.length-1;
    card.querySelectorAll('.gallery-dot').forEach((dot,i)=>dot.classList.toggle('active',i===next));
  }
  function setType(value){
    state.type=value;
    document.querySelectorAll('.chip').forEach(ch=>{const active=ch.dataset.filter===value;ch.classList.toggle('is-active',active);ch.setAttribute('aria-pressed',String(active));});
    refresh();
  }
  document.querySelector('.filter-chips').addEventListener('click',e=>{const chip=e.target.closest('.chip');if(chip)setType(chip.dataset.filter);});
  function setSource(value){
    state.source=value;
    networkFilters.querySelectorAll('.network-chip').forEach(ch=>{const active=ch.dataset.source===value;ch.classList.toggle('is-active',active);ch.setAttribute('aria-pressed',String(active));});
    refresh();
  }
  networkFilters.addEventListener('click',e=>{const chip=e.target.closest('.network-chip');if(chip)setSource(chip.dataset.source);});
  queryEl.addEventListener('input',()=>{state.query=queryEl.value;refresh();});
  document.getElementById('header-search').addEventListener('click',()=>{document.getElementById('feed').scrollIntoView({behavior:'smooth'});queryEl.focus({preventScroll:true});});
  grid.addEventListener('click',e=>{
    const card=e.target.closest('.post-card');if(!card)return;
    if(e.target.closest('.gallery-nav')){gotoSlide(card,e.target.closest('.prev')?-1:1);return;}
    if(e.target.closest('.desc-expand')){
      const btn=e.target.closest('.desc-expand');const p=card.querySelector('.post-desc');const isExpanded=p.classList.toggle('expanded');btn.textContent=isExpanded?'Mostrar menos':'Ler mais';btn.setAttribute('aria-expanded',String(isExpanded));requestAnimationFrame(()=>layoutCard(card));return;
    }
    if(e.target.closest('.original-preview-toggle')){
      const host=e.target.closest('.instagram-media-host');
      const url=host?.dataset.posturl;
      if(host.querySelector('.instagram-post-embed')){host.querySelector('.instagram-post-embed').remove();host.querySelector('.instagram-media-host__fallback').hidden=false;const btn=host.querySelector('.original-preview-toggle');btn.textContent='Ver publicação original aqui';btn.dataset.active='false';return;}
      if(url && /^https:\/\/www\.instagram\.com\/(?:p|reel)\/[\w-]+\/?$/.test(url)){
        const embed=url.replace(/\/?$/,'/')+'embed/captioned/';
        const frame=document.createElement('iframe');frame.className='instagram-post-embed';frame.src=embed;frame.loading='lazy';frame.title='Publicação original do Instagram';frame.setAttribute('allowfullscreen','');frame.setAttribute('referrerpolicy','strict-origin-when-cross-origin');
        const fallback=host.querySelector('.instagram-media-host__fallback');fallback.hidden=true;
        host.appendChild(frame);
        const btn=host.querySelector('.original-preview-toggle');btn.textContent='Mostrar prévia';btn.dataset.active='true';
      }
      return;
    }
    if(e.target.closest('.video-overlay')){
      const root=e.target.closest('.media-video');const url=root.dataset.embed;
      if(url && /^https:\/\/(?:www\.tiktok\.com|www\.instagram\.com)\//.test(url)){
        grid.querySelectorAll('.media-video iframe').forEach(f=>{ if(!root.contains(f)) f.remove(); });
        root.innerHTML=`<iframe class="platform-embed" src="${escapeHTML(url)}" loading="lazy" title="Player da publicação — plataforma de origem" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe><a class="embed-fallback" href="${escapeHTML(posts.find(p=>p.slug===card.dataset.slug)?.original||'')}" target="_blank" rel="noopener noreferrer">Se o player não abrir, veja na rede original ↗</a>`;
        requestAnimationFrame(()=>layoutCard(card));
      } return;
    }
    if(e.target.closest('.post-link')){
      sessionStorage.setItem('hubFeedState',JSON.stringify({...state,scrollY:window.scrollY}));
    }
  });
  grid.addEventListener('keydown',e=>{if(!e.target.closest('.media-gallery'))return;if(e.key==='ArrowRight'){gotoSlide(e.target.closest('.post-card'),1);e.preventDefault();}if(e.key==='ArrowLeft'){gotoSlide(e.target.closest('.post-card'),-1);e.preventDefault();}});
  let touchStart=null;
  grid.addEventListener('touchstart',e=>{const gallery=e.target.closest('.media-gallery');if(gallery)touchStart={x:e.touches[0].clientX,y:e.touches[0].clientY,card:gallery.closest('.post-card')};},{passive:true});
  grid.addEventListener('touchend',e=>{if(!touchStart)return;const dx=e.changedTouches[0].clientX-touchStart.x,dy=e.changedTouches[0].clientY-touchStart.y;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.5)gotoSlide(touchStart.card,dx<0?1:-1);touchStart=null;},{passive:true});
  const saved=(()=>{try{return JSON.parse(sessionStorage.getItem('hubFeedState')||'null');}catch{return null;}})();
  if(saved){state={type:saved.type||'all',source:['all','instagram','tiktok','kwai','linkedin','facebook','x','telegram'].includes(saved.source)?saved.source:'all',query:saved.query||'',shown:0};networkFilters.querySelectorAll('.network-chip').forEach(ch=>{const active=ch.dataset.source===state.source;ch.classList.toggle('is-active',active);ch.setAttribute('aria-pressed',String(active));});queryEl.value=state.query;document.querySelectorAll('.chip').forEach(ch=>{const active=ch.dataset.filter===state.type;ch.classList.toggle('is-active',active);ch.setAttribute('aria-pressed',String(active));});}
  refresh();
  if(saved?.shown>state.shown){while(state.shown<Math.min(saved.shown,filtered.length))insertMore();}
  observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)&&!loader.hidden)insertMore();},{rootMargin:'450px'});
  observer.observe(loader);
  window.addEventListener('resize',()=>requestAnimationFrame(()=>grid.querySelectorAll('.post-card').forEach(layoutCard)));
  if(saved&&typeof saved.scrollY==='number'){
    sessionStorage.removeItem('hubFeedState');
    const restore=()=>window.scrollTo({top:saved.scrollY,behavior:'instant'});
    setTimeout(restore,65);setTimeout(restore,280);
  }
  const status=document.getElementById('collection-status');
  function applySnapshot(snapshot, cached=false){
    const feed=normalizeSnapshot(snapshot);
    posts=mergePosts(feed.posts,curated);
    refresh();
    const stamp=new Date(feed.observedAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
    const old=Date.now()-Date.parse(feed.observedAt)>6*60*60*1000;
    status.textContent=`Última coleta: ${stamp} · ${labels[feed.source]}.${old?' Pode haver publicações mais recentes.':''}${cached?' Mostrando a última coleta disponível.':''}`;
    status.dataset.state=old||cached?'cached':'ok';
    const telegram=networkFilters.querySelector('[data-source="telegram"]');
    telegram.hidden=!posts.some(p=>p.source==='telegram');
    const features=document.querySelector('.features-grid');
    const recent=feed.posts.slice(0,3);
    if(recent.length){
      const feature=(p,main)=>`<a href="${href(p)}" class="feature ${main?'feature--main':'feature--small'}">${p.media[0]?`<img class="feature-photo" src="${escapeHTML(p.media[0])}" alt="" referrerpolicy="no-referrer">`:''}<span class="feature__badge">${main?'PUBLICAÇÃO RECENTE':formats[p.type]}</span><div class="feature__bottom"><strong>${escapeHTML(p.title)}</strong>${main?'<span>Veja a publicação da Câmara</span>':''}</div></a>`;
      features.innerHTML=feature(recent[0],true)+`<div class="features-side">${recent.slice(1).map(p=>feature(p,false)).join('')}</div>`;
      document.getElementById('feature-heading').textContent='Publicações recentes';
    }
  }
  grid.addEventListener('error',event=>{
    const image=event.target;
    if(image.tagName==='IMG'&&/^https:/.test(image.src)){
      image.hidden=true;
      const label=document.createElement('p');label.className='media-unavailable';label.textContent='A prévia expirou. A publicação continua disponível na rede original.';image.after(label);
    }
  },true);
  const available=bestAvailableSnapshot(window.HUB_SNAPSHOT);
  if(available)applySnapshot(available.snapshot,true);
  async function update(){
    try{applySnapshot(await loadCurrentSnapshot());}
    catch{if(posts.some(p=>p.isCollected))status.textContent=status.textContent.replace(/ Mostrando a última coleta disponível\.$/,'')+' Mostrando a última coleta disponível.';else status.textContent='Coleta temporariamente indisponível. Exibindo a seleção anterior.';status.dataset.state='cached';}
  }
  void update();
  setInterval(()=>{if(document.visibilityState==='visible')void update();},5*60*1000);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void update();});
})();
