import {articleBody} from './article-template.mjs';
import {normalizeSnapshot, originalSource} from './feed-model.mjs';
import {bestAvailableSnapshot, loadCurrentSnapshot} from './feed-client.mjs';

const root=document.getElementById('article-content');
const prefix=root.dataset.prefix;
const query=new URLSearchParams(location.search);
const slug=root.dataset.slug||query.get('id');
let hasArticle=Boolean(root.dataset.slug);

function bindControls(){
  root.querySelector('.video-overlay')?.addEventListener('click',()=>{
    const holder=root.querySelector('.media-video');
    const iframe=document.createElement('iframe');
    iframe.src=holder.dataset.embed;iframe.title='Publicação original no Instagram';iframe.className='platform-embed';iframe.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';iframe.setAttribute('allowfullscreen','');iframe.referrerPolicy='strict-origin-when-cross-origin';holder.replaceChildren(iframe);
  });
  root.querySelector('#copy-link')?.addEventListener('click',async event=>{
    const button=event.currentTarget;
    try{await navigator.clipboard.writeText(location.href);button.textContent='Link copiado';}catch{button.textContent='Copie o endereço do navegador';}
  });
  root.querySelectorAll('img').forEach(image=>image.addEventListener('error',()=>{
    if(!image.src.startsWith('https:'))return;
    image.hidden=true;const note=document.createElement('p');note.className='media-unavailable';note.textContent='A prévia expirou. Consulte a publicação original.';image.after(note);
  },{once:true}));
}

function render(snapshot){
  const post=normalizeSnapshot(snapshot).posts.find(post=>post.slug===slug);
  if(!post)return false;
  root.innerHTML=articleBody(post,prefix);document.title=`${post.title} | Nossas Redes`;hasArticle=true;bindControls();return true;
}

bindControls();
const available=bestAvailableSnapshot(window.HUB_SNAPSHOT);
if(available)render(available.snapshot);
try{render(await loadCurrentSnapshot());}catch{}
if(!hasArticle){
  root.replaceChildren();const heading=document.createElement('h1');heading.textContent='Publicação fora da seleção recente';const note=document.createElement('p');note.textContent='Esta publicação não está na coleta disponível agora.';root.append(heading,note);
  const original=query.get('origem');
  if(originalSource(original)){const link=document.createElement('a');link.href=original;link.textContent='Consultar publicação original';link.target='_blank';link.rel='noopener noreferrer';root.append(link);}
  const back=document.createElement('p');const link=document.createElement('a');link.href=prefix;link.textContent='Voltar ao Nossas Redes';back.append(link);root.append(back);
}
