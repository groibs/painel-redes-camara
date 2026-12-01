import {articleBody} from './article-template.mjs';
import {normalizeSnapshot,originalSource} from './feed-model.mjs';
import {bestAvailableSnapshot,loadCurrentSnapshot} from './feed-client.mjs';
import {bindMedia} from './media.mjs';
const root=document.getElementById('article-content'),prefix=root.dataset.prefix,query=new URLSearchParams(location.search),slug=root.dataset.slug||query.get('id');
let hasArticle=Boolean(root.dataset.slug);bindMedia(root);
function copyControl(){root.querySelector('#copy-link')?.addEventListener('click',async event=>{const button=event.currentTarget;try{await navigator.clipboard.writeText(location.href);button.textContent='Link copiado';}catch{button.textContent='Copie o endereço do navegador';}});}
function render(snapshot){const post=normalizeSnapshot(snapshot).posts.find(post=>post.slug===slug||post.aliases?.includes(slug));if(!post)return;root.innerHTML=articleBody(post,prefix);document.title=post.title+' | Nossas Redes';hasArticle=true;copyControl();}
copyControl();const available=bestAvailableSnapshot(window.HUB_SNAPSHOT);if(available)render(available.snapshot);try{render(await loadCurrentSnapshot(window.HUB_SNAPSHOT));}catch{}
if(!hasArticle){root.replaceChildren();const heading=document.createElement('h1');heading.textContent='Publicação fora da seleção disponível';const text=document.createElement('p');text.textContent='Consulte a rede de origem para acessar esta publicação.';root.append(heading,text);const original=query.get('origem');if(originalSource(original)){const link=document.createElement('a');link.href=original;link.textContent='Consultar publicação original';link.target='_blank';link.rel='noopener noreferrer';root.append(link);}const paragraph=document.createElement('p'),back=document.createElement('a');back.href=prefix;back.textContent='Voltar ao Nossas Redes';paragraph.append(back);root.append(paragraph);}
