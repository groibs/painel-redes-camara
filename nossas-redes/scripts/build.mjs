import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {SNAPSHOT_URL,normalizeSnapshot,mergeSnapshots,LABELS} from '../js/feed-model.mjs';
import {articleDocument} from '../js/article-template.mjs';
import {SOCIAL_PROFILES} from '../js/networks.mjs';
import {networkFilterButtons} from '../js/social-links.mjs';
import {navigationMarkup,footerMarkup} from '../js/site-shell.mjs';
import {highlightsMarkup} from '../js/highlights.mjs';
import {aboutDocument} from '../js/about-page.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),dist=path.join(root,'dist');
await fs.rm(dist,{recursive:true,force:true});await fs.mkdir(dist,{recursive:true});
await fs.cp(path.join(root,'css'),path.join(dist,'css'),{recursive:true});await fs.mkdir(path.join(dist,'js'));
for(const name of await fs.readdir(path.join(root,'js')))if(name.endsWith('.mjs')||name==='app.js')await fs.copyFile(path.join(root,'js',name),path.join(dist,'js',name));
await fs.mkdir(path.join(dist,'media/brands'),{recursive:true});
for(const name of ['foto-perfil-camara.png','favicon-nossas.png'])await fs.copyFile(path.join(root,'media',name),path.join(dist,'media',name));
for(const name of Object.keys(SOCIAL_PROFILES))await fs.copyFile(path.join(root,'media/brands',name+'.svg'),path.join(dist,'media/brands',name+'.svg'));
const team=JSON.parse(await fs.readFile(path.join(root,'data/team.json'),'utf8'));
for(const member of team.members){if(!/^media\/equipe-demo\/[\w-]+\.(?:png|jpg|webp)$/.test(member.photo))throw new Error('Caminho de retrato inválido');const target=path.join(dist,member.photo);await fs.mkdir(path.dirname(target),{recursive:true});await fs.copyFile(path.join(root,member.photo),target);}
await fs.mkdir(path.join(dist,'sobre-nos'));await fs.writeFile(path.join(dist,'sobre-nos/index.html'),aboutDocument(team));
let snapshot=JSON.parse(await fs.readFile(path.join(root,'data/snapshot.json'),'utf8'));
try{const response=await fetch(SNAPSHOT_URL,{signal:AbortSignal.timeout(12000)});if(!response.ok)throw new Error('HTTP '+response.status);snapshot=mergeSnapshots(snapshot,await response.json());}catch(error){console.warn('Usando a última coleta original disponível:',error.message);}
const feed=normalizeSnapshot(snapshot),posts=feed.posts,slugs=posts.flatMap(post=>post.aliases||[post.slug]),js=value=>JSON.stringify(value).replaceAll('<','\\u003c');
await fs.writeFile(path.join(dist,'js/content.js'),`window.HUB_POSTS=${js(posts)};\nwindow.HUB_SNAPSHOT=${js(snapshot)};\nwindow.HUB_STATIC_SLUGS=${js(slugs)};\n`);
let index=await fs.readFile(path.join(root,'index.html'),'utf8');index=index.replace('<!--ORIGINAL_FEATURES-->',highlightsMarkup(posts,slugs)).replace('<!--SITE_FOOTER-->',footerMarkup('',true)).replace('<!--PRIMARY_NAV-->',navigationMarkup('','home',true)).replace('<!--NETWORK_FILTERS-->',networkFilterButtons()).replace('<link rel="stylesheet" href="css/styles.css">','<link rel="stylesheet" href="css/styles.css"><link rel="stylesheet" href="css/live-feed.css">');
await fs.writeFile(path.join(dist,'index.html'),index);await fs.mkdir(path.join(dist,'data'));await fs.writeFile(path.join(dist,'data/snapshot.json'),JSON.stringify(snapshot));
for(const post of posts)for(const slug of post.aliases||[post.slug]){const directory=path.join(dist,'conteudos',slug);await fs.mkdir(directory,{recursive:true});await fs.writeFile(path.join(directory,'index.html'),articleDocument(post));}
// Retired prototype URLs lead back to the original-only feed, with no sample art.
for(const entry of await fs.readdir(path.join(root,'conteudos'),{withFileTypes:true})){if(!entry.isDirectory())continue;const directory=path.join(dist,'conteudos',entry.name);await fs.mkdir(directory,{recursive:true});await fs.writeFile(path.join(directory,'index.html'),'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta http-equiv="refresh" content="0;url=../../#feed"><title>Nossas Redes</title><p>Esta prévia foi removida. <a href="../../#feed">Consultar publicações originais</a>.</p></html>');}
await fs.mkdir(path.join(dist,'publicacao'));await fs.writeFile(path.join(dist,'publicacao/index.html'),articleDocument(null,'../'));
await fs.writeFile(path.join(dist,'robots.txt'),'User-agent: *\nDisallow: /\n');await fs.writeFile(path.join(dist,'build-info.json'),JSON.stringify({builtAt:new Date().toISOString(),sources:feed.sources,recentPosts:posts.length,originalPublications:Object.values(feed.sources).reduce((total,value)=>total+value.count,0),groupedCrossposts:posts.filter(post=>post.publications.length>1).length,curatedPosts:0,originalsOnly:true}));
console.log('Nossas Redes: '+posts.length+' publicações originais. '+Object.entries(feed.sources).map(([key,value])=>LABELS[key]+': '+value.count).join(' | '));
