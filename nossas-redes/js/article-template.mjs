import {escapeHTML as e} from './feed-model.mjs';

export function articleBody(post, prefix='../../') {
  const network=post.source==='telegram'?'Telegram':'Instagram';
  const format={video:'Vídeo',carousel:'Carrossel',image:'Imagem'}[post.type];
  const date=new Date(post.publishedAt).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'long',timeStyle:'short'});
  const image=post.media[0]?`<img class="${post.type==='video'?'video-poster':'media-image'}" src="${e(post.media[0])}" alt="${e(post.alt)}" referrerpolicy="no-referrer">`:'<p class="media-unavailable">Prévia indisponível. Abra a publicação original.</p>';
  const video=post.type==='video'&&post.embed;
  return `<nav class="breadcrumb" aria-label="Caminho"><a href="${prefix}">Nossas Redes</a> / Publicação</nav>
  <div class="detail-layout"><article class="detail-article">
    <p class="detail-eyebrow">${e(network)} · ${e(format)}</p><h1>${e(post.title)}</h1>
    <div class="detail-meta"><img class="detail-avatar" src="${prefix}media/foto-perfil-camara.png" alt=""><span>${e(post.account)}</span><time datetime="${e(post.publishedAt)}">${e(date)}</time></div>
    <div class="post-article-media">${video?`<div class="media-video media-video--preview" data-embed="${e(post.embed)}">${image}<button type="button" class="video-overlay" aria-label="Reproduzir vídeo original"></button><span class="media-video__notice">Reproduzir no Instagram</span></div>`:image}</div>
    ${post.type==='carousel'?'<p class="media-caption-note">A coleta disponibiliza a capa. Consulte todas as imagens no carrossel original.</p>':''}
    <h2>Legenda da publicação</h2><p class="post-desc-full">${e(post.description)}</p>
    <p class="detail-badge">${e(post.sourceNote)}</p>
    <div class="detail-copy"><button id="copy-link" type="button">Copiar link</button><a class="original-link" href="${e(post.original)}" target="_blank" rel="noopener noreferrer">Ver no ${e(network)}</a><a href="${prefix}#feed">Voltar às publicações</a></div>
  </article><aside class="detail-aside"><section class="aside-box"><h2>Nossas Redes</h2><p>Publicações da Câmara dos Deputados reunidas em um só lugar. Esta versão experimental preserva o link para a rede de origem.</p></section></aside></div>`;
}

export function articleDocument(post=null, prefix='../../') {
  const title=post?`${post.title} | Nossas Redes`:'Publicação | Nossas Redes';
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="description" content="${e(post?.description.slice(0,155)||'Publicações da Câmara dos Deputados nas redes sociais.')}"><title>${e(title)}</title><link rel="icon" href="${prefix}media/favicon-nossas.png"><link rel="stylesheet" href="${prefix}css/styles.css"><link rel="stylesheet" href="${prefix}css/live-feed.css"></head>
  <body class="detail-page"><div class="prototype-strip">NOSSAS REDES · VERSÃO EXPERIMENTAL</div><header class="site-header"><div class="container header-inner"><a class="brand" href="${prefix}"><img class="brand-photo" src="${prefix}media/foto-perfil-camara.png" alt=""><span class="brand-text"><strong>Nossas Redes</strong><small>Câmara dos Deputados</small></span></a><a class="header-nav__link" href="${prefix}#feed">Publicações</a></div></header>
  <main class="detail-main container" id="article-content" data-prefix="${prefix}" data-slug="${e(post?.slug||'')}">${post?articleBody(post,prefix):'<p role="status">Carregando publicação.</p>'}</main>
  <footer class="site-footer"><div class="container footer-inner"><div class="footer-brand">Nossas Redes / Câmara dos Deputados</div><p>Versão experimental. Não é um canal institucional.</p></div></footer>
  <script src="${prefix}js/content.js"></script><script type="module" src="${prefix}js/live-article.mjs"></script></body></html>`;
}
