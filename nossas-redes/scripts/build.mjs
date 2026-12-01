import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {SNAPSHOT_URL,normalizeSnapshot,mergeSnapshots,escapeHTML as e,LABELS,postHref} from '../js/feed-model.mjs';
import {articleDocument} from '../js/article-template.mjs';
import {SOCIAL_PROFILES} from '../js/networks.mjs';
import {profileLinks} from '../js/social-links.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),dist=path.join(root,'dist');
await fs.rm(dist,{recursive:true,force:true});await fs.mkdir(dist,{recursive:true});
await fs.cp(path.join(root,'css'),path.join(dist,'css'),{recursive:true});await fs.mkdir(path.join(dist,'js'));
for(const name of await fs.readdir(path.join(root,'js')))if(name.endsWith('.mjs')||name==='app.js')await fs.copyFile(path.join(root,'js',name),path.join(dist,'js',name));
await fs.mkdir(path.join(dist,'media/brands'),{recursive:true});
for(const name of ['foto-perfil-camara.png','favicon-nossas.png'])await fs.copyFile(path.join(root,'media',name),path.join(dist,'media',name));
for(const name of Object.keys(SOCIAL_PROFILES))await fs.copyFile(path.join(root,'media/brands',name+'.svg'),path.join(dist,'media/brands',name+'.svg'));
let snapshot=JSON.parse(await fs.readFile(path.join(root,'data/snapshot.json'),'utf8'));
try{const response=await fetch(SNAPSHOT_URL,{signal:AbortSignal.timeout(12000)});if(!response.ok)throw new Error('HTTP '+response.status);snapshot=mergeSnapshots(snapshot,await response.json());}catch(error){console.warn('Usando a última coleta original disponível:',error.message);}
const feed=normalizeSnapshot(snapshot),posts=feed.posts,slugs=posts.flatMap(post=>post.aliases||[post.slug]),js=value=>JSON.stringify(value).replaceAll('<','\\u003c');
await fs.writeFile(path.join(dist,'js/content.js'),`window.HUB_POSTS=${js(posts)};\nwindow.HUB_SNAPSHOT=${js(snapshot)};\nwindow.HUB_STATIC_SLUGS=${js(slugs)};\n`);
const highlights=posts.filter(post=>post.media[0]).slice(0,3);
const feature=(post,main)=>`<a href="${postHref(post,slugs)}" class="feature ${main?'feature--main':'feature--small'}"><img class="feature-photo" src="${e(post.media[0])}" alt="" referrerpolicy="no-referrer"><span class="feature__badge">${post.publications.map(link=>LABELS[link.source]).join(' · ')}</span><div class="feature__bottom"><strong>${e(post.title)}</strong>${main?'<span>Veja a publicação original</span>':''}</div></a>`;
const features=highlights.length?feature(highlights[0],true)+`<div class="features-side">${highlights.slice(1).map(post=>feature(post,false)).join('')}</div>`:'';
let index=await fs.readFile(path.join(root,'index.html'),'utf8');index=index.replace('<!--ORIGINAL_FEATURES-->',features).replace('<!--SOCIAL_PROFILES-->',profileLinks()).replace('<link rel="stylesheet" href="css/styles.css">','<link rel="stylesheet" href="css/styles.css"><link rel="stylesheet" href="css/live-feed.css">');
await fs.writeFile(path.join(dist,'index.html'),index);await fs.mkdir(path.join(dist,'data'));await fs.writeFile(path.join(dist,'data/snapshot.json'),JSON.stringify(snapshot));
for(const post of posts)for(const slug of post.aliases||[post.slug]){const directory=path.join(dist,'conteudos',slug);await fs.mkdir(directory,{recursive:true});await fs.writeFile(path.join(directory,'index.html'),articleDocument(post));}
// Retired prototype URLs lead back to the original-only feed, with no sample art.
for(const entry of await fs.readdir(path.join(root,'conteudos'),{withFileTypes:true})){if(!entry.isDirectory())continue;const directory=path.join(dist,'conteudos',entry.name);await fs.mkdir(directory,{recursive:true});await fs.writeFile(path.join(directory,'index.html'),'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta http-equiv="refresh" content="0;url=../../#feed"><title>Nossas Redes</title><p>Esta prévia foi removida. <a href="../../#feed">Consultar publicações originais</a>.</p></html>');}
await fs.mkdir(path.join(dist,'publicacao'));await fs.writeFile(path.join(dist,'publicacao/index.html'),articleDocument(null,'../'));
await fs.writeFile(path.join(dist,'robots.txt'),'User-agent: *\nDisallow: /\n');await fs.writeFile(path.join(dist,'build-info.json'),JSON.stringify({builtAt:new Date().toISOString(),sources:feed.sources,recentPosts:posts.length,originalPublications:Object.values(feed.sources).reduce((total,value)=>total+value.count,0),groupedCrossposts:posts.filter(post=>post.publications.length>1).length,curatedPosts:0,originalsOnly:true}));
console.log('Nossas Redes: '+posts.length+' publicações originais. '+Object.entries(feed.sources).map(([key,value])=>LABELS[key]+': '+value.count).join(' | '));
