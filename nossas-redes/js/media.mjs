import {escapeHTML as e} from './feed-model.mjs';
export function mediaMarkup(post,{href}={}){
  const preview=post.media[0]||post.poster;
  const image=preview?`<img class="${post.type==='video'?'video-poster':'media-image'}" src="${e(preview)}" alt="${e(post.alt)}" loading="lazy" referrerpolicy="no-referrer">`:'';
  const link=content=>`<a class="post-media-link" href="${e(href)}" aria-label="Abrir publicação completa: ${e(post.title)}">${content}</a>`;
  const linkedImage=href?link(image||'<p class="media-unavailable">Ver a publicação original.</p>'):image;
  if(post.type==='text')return '';
  if(post.type==='video'&&href)return link((image||'<p class="media-unavailable">Ver a publicação original.</p>')+'<span class="media-open-badge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>Ver vídeo</span>');
  if(post.type==='video'&&post.videoUrl)return `<video class="native-social-video" controls playsinline preload="none" ${post.poster?`poster="${e(post.poster)}"`:''}><source src="${e(post.videoUrl)}" type="video/mp4">Consulte o vídeo na rede original.</video>`;
  if(post.type==='video'&&post.embed)return `<div class="media-video media-video--preview" data-embed="${e(post.embed)}">${image||'<p class="media-unavailable">Consulte a publicação original para ver o vídeo.</p>'}<button type="button" class="video-overlay" aria-label="Reproduzir publicação original"></button><span class="media-video__notice">Reproduzir publicação original</span></div>`;
  if(post.type==='carousel'&&post.media.length>1)return `<div class="media-gallery" tabindex="0" data-slide="0" data-media="${e(JSON.stringify(post.media))}" aria-label="Imagens originais da publicação">${linkedImage}<button class="gallery-nav prev" type="button" aria-label="Imagem anterior" disabled>‹</button><button class="gallery-nav next" type="button" aria-label="Próxima imagem">›</button><span class="original-carousel-count">1 / ${post.media.length}</span></div>`;
  const notice=post.type==='carousel'?'<p class="media-caption-note">Capa original do carrossel. Consulte todas as imagens na rede de origem.</p>':'';
  return (linkedImage||'<p class="media-unavailable">A mídia está disponível na publicação original.</p>')+notice;
}
export function bindMedia(root){
  const slide=(gallery,delta)=>{
    const media=JSON.parse(gallery.dataset.media||'[]');const next=Math.min(media.length-1,Math.max(0,Number(gallery.dataset.slide||0)+delta));
    gallery.dataset.slide=String(next);const image=gallery.querySelector('img');image.src=media[next];image.hidden=false;
    gallery.querySelector('.prev').disabled=next===0;gallery.querySelector('.next').disabled=next===media.length-1;
    gallery.querySelector('.original-carousel-count').textContent=`${next+1} / ${media.length}`;
  };
  root.addEventListener('click',event=>{
    const nav=event.target.closest('.gallery-nav');if(nav){slide(nav.closest('.media-gallery'),nav.classList.contains('prev')?-1:1);return;}
    if(event.target.closest('.video-overlay')){
      const holder=event.target.closest('.media-video');const url=holder.dataset.embed;
      if(!/^https:\/\/www\.(?:instagram\.com\/(?:p|reel)\/[\w-]+\/embed\/|tiktok\.com\/player\/v1\/\d+\?)/.test(url||''))return;
      const iframe=document.createElement('iframe');iframe.src=url;iframe.className='platform-embed';iframe.title='Player da publicação original';iframe.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';iframe.setAttribute('allowfullscreen','');iframe.referrerPolicy='strict-origin-when-cross-origin';holder.replaceChildren(iframe);
    }
  });
  root.addEventListener('keydown',event=>{
    const gallery=event.target.closest('.media-gallery');if(!gallery)return;
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){slide(gallery,event.key==='ArrowLeft'?-1:1);event.preventDefault();}
  });
  let touch;
  root.addEventListener('touchstart',event=>{const gallery=event.target.closest('.media-gallery');if(gallery)touch={gallery,x:event.touches[0].clientX,y:event.touches[0].clientY};},{passive:true});
  root.addEventListener('touchend',event=>{if(!touch)return;const dx=event.changedTouches[0].clientX-touch.x,dy=event.changedTouches[0].clientY-touch.y;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.5){slide(touch.gallery,dx<0?1:-1);event.preventDefault();}touch=null;},{passive:false});
  root.addEventListener('error',event=>{
    const image=event.target;
    if(image.tagName==='IMG'&&image.src.startsWith('https:')){image.hidden=true;const note=document.createElement('p');note.className='media-unavailable';note.textContent='A prévia não está disponível. Consulte a publicação original.';image.after(note);}
  },true);
}
