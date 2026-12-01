(()=>{
  'use strict';
  const carousel=document.querySelector('.article-carousel');
  if(carousel){
    const images=[...carousel.querySelectorAll('img')];
    const update=(delta)=>{
      const old=Number(carousel.dataset.current||0), next=Math.min(images.length-1,Math.max(0,old+delta));
      carousel.dataset.current=String(next);
      images.forEach((img,i)=>img.hidden=i!==next);
      carousel.querySelector('.prev').disabled=next===0;
      carousel.querySelector('.next').disabled=next===images.length-1;
      carousel.querySelector('.article-counter').textContent=`${next+1} / ${images.length}`;
      carousel.querySelectorAll('.gallery-dot').forEach((dot,i)=>dot.classList.toggle('active',i===next));
    };
    carousel.querySelector('.prev').addEventListener('click',()=>update(-1));
    carousel.querySelector('.next').addEventListener('click',()=>update(1));
    carousel.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){update(-1);e.preventDefault();}if(e.key==='ArrowRight'){update(1);e.preventDefault();}});
    let sx=0,sy=0;
    carousel.addEventListener('touchstart',e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY;},{passive:true});
    carousel.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.5)update(dx<0?1:-1);},{passive:true});
  }
  const videoPreview=document.querySelector('.detail-article .media-video--preview');
  videoPreview?.querySelector('.video-overlay')?.addEventListener('click',()=>{
    const url=videoPreview.dataset.embed;
    if(!url || !/^https:\/\/(?:www\.tiktok\.com|www\.instagram\.com)\//.test(url))return;
    videoPreview.innerHTML=`<iframe class="platform-embed" src="${url.replaceAll('"','&quot;')}" title="Vídeo original incorporado" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  });
  const copy=document.getElementById('copy-link');
  copy?.addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(location.href);copy.textContent='Link copiado!';setTimeout(()=>copy.textContent='Copiar link da publicação',2200);}
    catch{const temporary=document.createElement('textarea');temporary.value=location.href;document.body.appendChild(temporary);temporary.select();document.execCommand('copy');temporary.remove();copy.textContent='Link copiado!';}
  });
})();
