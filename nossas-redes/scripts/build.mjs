import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {SNAPSHOT_URL, normalizeSnapshot, mergePosts} from '../js/feed-model.mjs';
import {articleDocument} from '../js/article-template.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dist=path.join(root,'dist');
await fs.rm(dist,{recursive:true,force:true});
await fs.mkdir(dist,{recursive:true});
for(const directory of ['css','js','media','conteudos'])await fs.cp(path.join(root,directory),path.join(dist,directory),{recursive:true});
let snapshot=JSON.parse(await fs.readFile(path.join(root,'data/snapshot.json'),'utf8'));
try{
  const response=await fetch(SNAPSHOT_URL,{signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw new Error(`HTTP ${response.status}`);
  const current=await response.json();normalizeSnapshot(current);snapshot=current;
}catch(error){console.warn('Fonte pública indisponível no build; usando a coleta recuperada:',error.message);}
const feed=normalizeSnapshot(snapshot);
const original=JSON.parse(await fs.readFile(path.join(root,'data/content.json'),'utf8'));
const curated=original.filter(post=>post.verified);
const posts=mergePosts(feed.posts,curated);
const asJS=value=>JSON.stringify(value).replaceAll('<','\\u003c');
await fs.writeFile(path.join(dist,'js/content.js'),`window.HUB_POSTS=${asJS(posts)};\nwindow.HUB_SNAPSHOT=${asJS(snapshot)};\nwindow.HUB_STATIC_SLUGS=${asJS(feed.posts.map(post=>post.slug))};\n`);
let index=await fs.readFile(path.join(root,'index.html'),'utf8');
index=index.replace('<link rel="stylesheet" href="css/styles.css">','<link rel="stylesheet" href="css/styles.css"><link rel="stylesheet" href="css/live-feed.css">');
index=index.replace('Protótipo Nossas Redes da Câmara dos Deputados: vídeos, carrosséis, imagens e publicações em um só lugar.','Publicações recentes e seleção de conteúdos da Câmara dos Deputados nas redes sociais.');
await fs.writeFile(path.join(dist,'index.html'),index);
await fs.mkdir(path.join(dist,'data'),{recursive:true});
await fs.writeFile(path.join(dist,'data/snapshot.json'),JSON.stringify(snapshot));
for(const post of feed.posts){
  const directory=path.join(dist,'conteudos',post.slug);await fs.mkdir(directory,{recursive:true});
  await fs.writeFile(path.join(directory,'index.html'),articleDocument(post));
}
await fs.mkdir(path.join(dist,'publicacao'),{recursive:true});
await fs.writeFile(path.join(dist,'publicacao/index.html'),articleDocument(null,'../'));
await fs.writeFile(path.join(dist,'robots.txt'),'User-agent: *\nDisallow: /\n');
await fs.writeFile(path.join(dist,'build-info.json'),JSON.stringify({builtAt:new Date().toISOString(),snapshotObservedAt:feed.observedAt,recentPosts:feed.posts.length,curatedPosts:curated.length,source:feed.source}));
console.log(`Nossas Redes: ${feed.posts.length} publicações recentes + ${curated.length} da seleção anterior. Coleta: ${feed.observedAt}.`);
