export const SNAPSHOT_URL = 'https://raw.githubusercontent.com/groibs/painel-redes-camara/social-data/social/snapshot.json';
export const MAX_OBSERVATION_AGE = 7 * 24 * 60 * 60 * 1000;

export function safeHttps(value) {
  if (typeof value !== 'string' || value.length > 4000) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function originalSource(value) {
  const address = safeHttps(value);
  if (!address) return null;
  const url = new URL(address);
  if (['www.instagram.com', 'instagram.com'].includes(url.hostname) && /^\/(?:p|reel)\/[\w-]+\/?$/.test(url.pathname)) return 'instagram';
  if (url.hostname === 't.me' && /^\/CamaradosDeputados\/\d+\/?$/i.test(url.pathname)) return 'telegram';
  return null;
}

const validDate = (value, now) => typeof value === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value)) && Date.parse(value) <= now + 300000;

export function normalizeSnapshot(snapshot, {now = Date.now()} = {}) {
  if (!snapshot || !validDate(snapshot.collectedAt, now)) throw new Error('Coleta inválida');
  const fresh = value => value && validDate(value.observedAt, now) && now - Date.parse(value.observedAt) <= MAX_OBSERVATION_AGE && Array.isArray(value.posts);
  const instagram = fresh(snapshot.instagram) ? snapshot.instagram : null;
  const telegram = fresh(snapshot.telegram) ? snapshot.telegram : null;
  const selected = instagram?.posts.length ? instagram : telegram?.posts.length ? telegram : instagram || telegram;
  if (!selected) throw new Error('Nenhuma coleta de publicações válida nos últimos sete dias');
  const source = selected === telegram ? 'telegram' : 'instagram';
  const seen = new Set();
  const posts = selected.posts.slice(0, 20).flatMap(item => {
    if (!item || typeof item.id !== 'string' || !/^[\w-]{1,100}$/.test(item.id) || typeof item.caption !== 'string' || item.caption.length > 4000 || !validDate(item.publishedAt, now)) return [];
    const original = safeHttps(item.permalink);
    if (originalSource(original) !== source || seen.has(original)) return [];
    if (!['image', 'video', 'carousel'].includes(item.type)) return [];
    seen.add(original);
    const firstLine = item.caption.trim().split(/\n|(?<=[.!?])\s/)[0];
    const title = (firstLine.length > 130 ? firstLine.slice(0,127).replace(/\s+\S*$/, '') + '…' : firstLine) || 'Publicação da Câmara dos Deputados';
    const media = safeHttps(item.mediaUrl);
    const url = new URL(original);
    return [{
      slug: `coleta-${source}-${item.id}`, id: item.id, title,
      category: 'Publicações recentes', source, type: item.type,
      date: item.publishedAt.slice(0, 10), publishedAt: item.publishedAt,
      account: '@camaradosdeputados', original,
      description: item.caption, verified: true, isCollected: true,
      media: media ? [media] : [], poster: media,
      embed: source === 'instagram' ? `https://www.instagram.com${url.pathname.replace(/\/?$/, '/')}embed/` : null,
      alt: `Prévia original: ${title}`,
      observedAt: selected.observedAt,
      sourceNote: source === 'instagram' ? 'Publicação do perfil oficial da Câmara no Instagram.' : 'Publicação do canal oficial da Câmara no Telegram.',
    }];
  }).sort((a,b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  return {posts, source, observedAt: selected.observedAt, collectedAt: snapshot.collectedAt};
}

export function mergePosts(recent, curated) {
  const known = new Set(recent.map(post => post.original));
  return [...recent, ...curated.filter(post => post.verified && !post.isCollected && !known.has(post.original))];
}

export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));

export function postHref(post, staticSlugs = [], prefix = '') {
  return !post.isCollected || staticSlugs.includes(post.slug)
    ? `${prefix}conteudos/${encodeURIComponent(post.slug)}/`
    : `${prefix}publicacao/?id=${encodeURIComponent(post.slug)}&origem=${encodeURIComponent(post.original)}`;
}
