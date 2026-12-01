import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSnapshot, mergePosts, originalSource, postHref} from '../js/feed-model.mjs';
import {articleDocument} from '../js/article-template.mjs';

const now=Date.parse('2026-12-01T16:00:00Z');
const post={id:'123',caption:'Uma publicação real.\nLegenda completa.',type:'video',publishedAt:'2026-11-30T22:40:00Z',permalink:'https://www.instagram.com/p/AbCd123/',mediaUrl:'https://scontent.cdninstagram.com/preview.jpg'};
const snapshot=posts=>({collectedAt:'2026-12-01T15:30:00Z',instagram:{observedAt:'2026-12-01T15:30:00Z',posts}});

test('importa posts reais, remove duplicatas e ordena pela publicação',()=>{
  const older={...post,id:'122',permalink:'https://www.instagram.com/p/Older/',publishedAt:'2026-11-29T15:00:00Z'};
  const feed=normalizeSnapshot(snapshot([older,post,post]),{now});
  assert.deepEqual(feed.posts.map(p=>p.id),['123','122']);
  assert.equal(feed.posts[0].description,post.caption);
  assert.equal(feed.observedAt,'2026-12-01T15:30:00Z');
  assert.equal(feed.posts[0].media.length,1);
  assert.equal(feed.posts[0].embed,'https://www.instagram.com/p/AbCd123/embed/');
});

test('identifica Telegram como Telegram quando Instagram não tem publicações',()=>{
  const value=snapshot([]);value.telegram={observedAt:'2026-12-01T15:00:00Z',posts:[{...post,id:'tg-321',permalink:'https://t.me/CamaradosDeputados/321',type:'image'}]};
  const feed=normalizeSnapshot(value,{now});
  assert.equal(feed.source,'telegram');assert.equal(feed.posts[0].source,'telegram');assert.equal(feed.posts[0].embed,null);
});

test('não apresenta uma coleta velha ou futura como recente',()=>{
  const value=snapshot([post]);value.instagram.observedAt='2026-11-01T12:00:00Z';
  assert.throws(()=>normalizeSnapshot(value,{now}));
  value.instagram.observedAt='2026-12-02T00:00:00Z';assert.throws(()=>normalizeSnapshot(value,{now}));
});

test('resposta vazia válida limpa os posts coletados e não reintroduz simulações',()=>{
  const {posts}=normalizeSnapshot(snapshot([]),{now});
  const curated=[{verified:true,original:'https://x.com/camaradeputados/status/1'}, {verified:false,original:null}, {...post,isCollected:true,verified:true}];
  assert.equal(posts.length,0);assert.equal(mergePosts(posts,curated).length,1);
});

test('rejeita links de origem não autorizados e URLs de mídia executáveis',()=>{
  const value=snapshot([{...post,permalink:'javascript:alert(1)'},{...post,id:'124',permalink:'https://instagram.com.evil.example/p/post/'},{...post,id:'125',mediaUrl:'javascript:alert(1)'}]);
  const {posts}=normalizeSnapshot(value,{now});
  assert.equal(posts.length,1);assert.deepEqual(posts[0].media,[]);
  assert.equal(originalSource('https://t.me/outrocanal/321'),null);
});

test('legendas externas viram texto no HTML das páginas individuais',()=>{
  const {posts}=normalizeSnapshot(snapshot([{...post,caption:'<script>alert(1)</script>\nLegenda & contexto.'}]),{now});
  const html=articleDocument(posts[0]);assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));assert.ok(!html.includes('<script>alert(1)'));
});

test('posts novos continuam navegáveis sem exigir novo deploy',()=>{
  const {posts}=normalizeSnapshot(snapshot([post]),{now});
  assert.ok(postHref(posts[0]).startsWith('publicacao/?id=coleta-instagram-123&origem='));
  assert.equal(postHref(posts[0],[posts[0].slug]),'conteudos/coleta-instagram-123/');
});
