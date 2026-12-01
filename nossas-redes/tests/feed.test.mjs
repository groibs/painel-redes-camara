import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSnapshot,mergePosts,mergeSnapshots,originalSource,postHref,dateLabel} from '../js/feed-model.mjs';
import {articleDocument} from '../js/article-template.mjs';
import {mediaMarkup} from '../js/media.mjs';
const now=Date.parse('2026-12-01T19:00:00Z');
const post={id:'123',caption:'Publicação original.\nLegenda completa.',type:'video',publishedAt:'2026-12-01T11:00:00Z',permalink:'https://www.instagram.com/p/AbCd123/',mediaUrl:'https://scontent.cdninstagram.com/preview.jpg'};
const snapshot=posts=>({collectedAt:'2026-12-01T18:30:00Z',instagram:{observedAt:'2026-12-01T18:30:00Z',posts}});

test('importa originais, remove duplicatas e ordena pela data publicada',()=>{
  const older={...post,id:'122',permalink:'https://www.instagram.com/p/Older/',publishedAt:'2026-11-29T15:00:00Z'};
  const feed=normalizeSnapshot(snapshot([older,post,post]),{now});assert.deepEqual(feed.posts.map(p=>p.id),['123','122']);assert.equal(feed.posts[0].description,post.caption);
});
test('nenhuma seleção antiga ou Telegram é reintroduzida no feed',()=>{
  const raw=snapshot([post]);raw.telegram={observedAt:raw.collectedAt,posts:[{...post,permalink:'https://t.me/CamaradosDeputados/321'}]};
  const feed=normalizeSnapshot(raw,{now});assert.equal(feed.posts.length,1);assert.equal(mergePosts(feed.posts,[{verified:true,media:['preview.svg']}]).length,1);assert.equal(originalSource('https://t.me/CamaradosDeputados/321'),null);
});
test('TikTok e LinkedIn têm autor/rede corretos e data desconhecida não é inventada',()=>{
  const raw=snapshot([post]);raw.tiktok={observedAt:raw.collectedAt,posts:[{...post,id:'7714362059076521222',publishedAt:null,permalink:'https://www.tiktok.com/@camaradosdeputados/video/7714362059076521222'}]};raw.linkedin={observedAt:raw.collectedAt,posts:[{...post,id:'7533502829479649283',permalink:'https://pt.linkedin.com/posts/camaradosdeputados_texto-activity-7533502829479649283-abc',videoUrl:'https://dms.licdn.com/original.mp4'}]};
  const feed=normalizeSnapshot(raw,{now}),tt=feed.posts.find(p=>p.source==='tiktok'),li=feed.posts.find(p=>p.source==='linkedin');assert.equal(tt.publishedAt,null);assert.equal(tt.date,null);assert.match(dateLabel(tt),/rede original/);assert.match(tt.embed,/player\/v1\//);assert.equal(li.account,'Câmara dos Deputados');assert.match(articleDocument(li),/<video/);
});
test('coleta velha/futura é recusada e lista vazia válida remove os posts',()=>{
  const raw=snapshot([post]);raw.instagram.observedAt='2026-11-01T12:00:00Z';assert.throws(()=>normalizeSnapshot(raw,{now}));raw.instagram.observedAt='2026-12-02T00:00:00Z';assert.throws(()=>normalizeSnapshot(raw,{now}));assert.equal(normalizeSnapshot(snapshot([]),{now}).posts.length,0);
});
test('URLs maliciosas e conteúdo executável não viram links ou HTML',()=>{
  const raw=snapshot([{...post,permalink:'javascript:alert(1)'},{...post,id:'125',mediaUrl:'javascript:alert(1)',caption:'<script>alert(1)</script>\nLegenda & contexto.'}]);const feed=normalizeSnapshot(raw,{now});assert.equal(feed.posts.length,1);assert.deepEqual(feed.posts[0].media,[]);const html=articleDocument(feed.posts[0]);assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));assert.ok(!html.includes('<script>alert(1)'));
});
test('posts novos continuam navegáveis sem exigir novo deploy',()=>{const {posts}=normalizeSnapshot(snapshot([post]),{now});assert.match(postHref(posts[0]),/^publicacao\/\?id=coleta-instagram-123/);assert.equal(postHref(posts[0],[posts[0].slug]),'conteudos/coleta-instagram-123/');});
test('carrossel só tem navegação quando há imagens originais adicionais',()=>{const {posts}=normalizeSnapshot(snapshot([{...post,type:'carousel'}]),{now});assert.ok(!mediaMarkup(posts[0]).includes('gallery-nav'));posts[0].media.push('https://scontent.cdninstagram.com/segunda.jpg');assert.ok(mediaMarkup(posts[0]).includes('gallery-nav'));});
test('consulta antiga de seguidores não substitui publicações observadas mais recentemente',()=>{const stamp=new Date(Date.now()-60000).toISOString(),oldStamp=new Date(Date.now()-3600000).toISOString();const old={collectedAt:stamp,instagram:{observedAt:oldStamp,posts:[post]}},fresh={collectedAt:stamp,instagram:{observedAt:oldStamp,postsObservedAt:stamp,posts:[{...post,id:'999'}]}};const merged=mergeSnapshots(fresh,old);assert.equal(merged.instagram.posts[0].id,'999');});
test('republicação reúne logos e links reais sem misturar mídia ou inventar a data do original',()=>{
  const caption='A Casa do Povo recebe cidadãs e cidadãos para conhecer o funcionamento do Legislativo e acompanhar de perto o trabalho de seus representantes. Participe e saiba como contribuir para o debate público.';
  const raw=snapshot([{...post,caption,publishedAt:null}]);
  raw.tiktok={postsObservedAt:raw.collectedAt,posts:[{...post,caption:caption+' #camaradosdeputados',id:'7714362059076521222',permalink:'https://www.tiktok.com/@camaradosdeputados/video/7714362059076521222'}]};
  raw.kwai={postsObservedAt:raw.collectedAt,posts:[{...post,caption:caption+' #kwai',id:'5257539724771863600',permalink:'https://www.kwai.com/@camaradosdeputados/video/5257539724771863600',mediaUrl:'https://p16-kimg.kwai.net/outra-capa.webp'}]};
  const feed=normalizeSnapshot(raw,{now}),group=feed.posts[0];assert.equal(feed.posts.length,1);assert.deepEqual(group.publications.map(link=>link.source),['instagram','tiktok','kwai']);assert.equal(group.aliases.length,3);assert.equal(feed.sources.kwai.count,1);assert.equal(group.publishedAt,null);assert.equal(group.media[0],post.mediaUrl);const article=articleDocument(group);for(const source of ['Instagram','TikTok','Kwai'])assert.ok(article.includes('Ver no '+source));
});
test('mesmo assunto, legenda curta, datas distantes e formatos distintos não afirmam republicação',()=>{
  for(const [caption,changed] of [['Acompanhe os trabalhos da Câmara.',{}],['Uma legenda original extensa apresenta os debates da Câmara dos Deputados, as formas de participação popular e as informações necessárias para acompanhar o trabalho legislativo.',{publishedAt:'2026-11-20T11:00:00Z'}],['Uma legenda original extensa apresenta os debates da Câmara dos Deputados, as formas de participação popular e as informações necessárias para acompanhar o trabalho legislativo.',{type:'image'}]]){
    const raw=snapshot([{...post,caption}]);raw.kwai={postsObservedAt:raw.collectedAt,posts:[{...post,caption,id:'5257539724771863600',permalink:'https://www.kwai.com/@camaradosdeputados/video/5257539724771863600',...changed}]};assert.equal(normalizeSnapshot(raw,{now}).posts.length,2);
  }
});
test('posts distintos da mesma rede e correspondências ambíguas permanecem separados',()=>{
  const caption='A Câmara dos Deputados promove o debate público sobre os projetos em análise, apresenta os canais de participação e informa a população sobre as decisões tomadas pelos representantes eleitos.';
  const raw=snapshot([{...post,caption},{...post,caption,id:'124',permalink:'https://www.instagram.com/p/OutroPost/'}]);raw.kwai={postsObservedAt:raw.collectedAt,posts:[{...post,caption,id:'5257539724771863600',permalink:'https://www.kwai.com/@camaradosdeputados/video/5257539724771863600'}]};assert.equal(normalizeSnapshot(raw,{now}).posts.length,3);
});
test('novas redes aceitam apenas rotas de publicação e mantêm contas corretas',()=>{
  const raw=snapshot([]),urls={facebook:'https://www.facebook.com/camaradeputados/posts/pfbidOriginal',threads:'https://www.threads.com/@camaradosdeputados/post/DOriginal123',bluesky:'https://bsky.app/profile/did:plc:ndqm4sqxiroxdx5aik2dk2ig/post/3n3mmpxtc7c27',pinterest:'https://www.pinterest.com/pin/123456789/'};
  for(const [source,permalink] of Object.entries(urls)){raw[source]={postsObservedAt:raw.collectedAt,posts:[{...post,id:'original-'+source,caption:'Conteúdo exclusivo do '+source,permalink,type:'image'}]};assert.equal(originalSource(permalink),source);}
  const feed=normalizeSnapshot(raw,{now});assert.equal(feed.posts.length,4);assert.equal(feed.posts.find(post=>post.source==='facebook').account,'@camaradeputados');assert.equal(feed.posts.find(post=>post.source==='bluesky').account,'@camaradosdeputados.bsky.social');
  for(const url of ['https://facebook.com/outro/posts/pfbidOriginal','https://threads.com/@outro/post/DOriginal123','https://bsky.app/profile/outro.bsky.social/post/3n3mmpxtc7c27','https://pinterest.com/camaradosdeputados/'])assert.equal(originalSource(url),null);
});
test('links curtos diferentes não duplicam a mesma notícia no X e no Bluesky',()=>{
  const caption='A Câmara dos Deputados debateu a ampliação dos serviços públicos e as formas de participação popular nas decisões legislativas. Os participantes apresentaram propostas para melhorar o atendimento à população. Saiba mais: ';
  const raw=snapshot([]);raw.x={postsObservedAt:raw.collectedAt,posts:[{...post,id:'1234',caption:caption+'https://t.co/link',permalink:'https://x.com/camaradeputados/status/1234',type:'text'}]};raw.bluesky={postsObservedAt:raw.collectedAt,posts:[{...post,id:'3n3mmpxtc7c27',caption:caption+'cd.leg.br/outrolink',permalink:'https://bsky.app/profile/did:plc:ndqm4sqxiroxdx5aik2dk2ig/post/3n3mmpxtc7c27',type:'image'}]};
  const feed=normalizeSnapshot(raw,{now});assert.equal(feed.posts.length,1);assert.deepEqual(feed.posts[0].publications.map(link=>link.source),['x','bluesky']);
});
test('pequenas adaptações de legenda só agrupam quando a arte original coincide',()=>{
  const caption='A Câmara dos Deputados realiza um encontro para debater os desafios da comunicação pública, as formas de participação da sociedade e o acesso a informações sobre o trabalho legislativo. Acompanhe os debates e conheça as propostas apresentadas pelos participantes.';
  const raw=snapshot([]);raw.facebook={postsObservedAt:raw.collectedAt,posts:[{...post,id:'1234',caption,permalink:'https://www.facebook.com/camaradeputados/posts/pfbidOriginal',type:'image',mediaFingerprint:'a'.repeat(64),mediaAspect:1600}]};raw.threads={postsObservedAt:raw.collectedAt,posts:[{...post,id:'1235',caption:caption.replace('um encontro','um evento'),permalink:'https://www.threads.com/@camaradosdeputados/post/DOriginal123',type:'image',mediaFingerprint:'a'.repeat(63)+'b',mediaAspect:1600}]};
  assert.equal(normalizeSnapshot(raw,{now}).posts.length,1);raw.threads.posts[0].mediaFingerprint='5'.repeat(64);assert.equal(normalizeSnapshot(raw,{now}).posts.length,2);
  raw.threads.posts[0].mediaFingerprint='a'.repeat(64);raw.threads.posts[0].caption=caption.replace('realiza','não realiza');assert.equal(normalizeSnapshot(raw,{now}).posts.length,2);
  raw.threads.posts[0].caption=caption+' Investimento de R$ 100 milhões.';assert.equal(normalizeSnapshot(raw,{now}).posts.length,2);
});
test('ano abreviado da mesma proposição é equivalente, mas anos e valores diferentes não são',()=>{
  const caption='O projeto [PL 5609/2025] prevê a ampliação dos recursos para a segurança pública e a melhoria dos serviços prestados à população. A proposta foi aprovada na Câmara dos Deputados e agora segue para análise do Senado Federal.';
  const raw=snapshot([]);raw.facebook={postsObservedAt:raw.collectedAt,posts:[{...post,id:'1234',caption,permalink:'https://www.facebook.com/camaradeputados/posts/pfbidOriginal',type:'image'}]};raw.bluesky={postsObservedAt:raw.collectedAt,posts:[{...post,id:'3n3mmpxtc7c27',caption:caption.replace('5609/2025','5609/25'),permalink:'https://bsky.app/profile/did:plc:ndqm4sqxiroxdx5aik2dk2ig/post/3n3mmpxtc7c27',type:'image'}]};assert.equal(normalizeSnapshot(raw,{now}).posts.length,1);raw.bluesky.posts[0].caption=caption.replace('5609/2025','5609/26');assert.equal(normalizeSnapshot(raw,{now}).posts.length,2);
});
