import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createArticleHandler } from '../.bolt-render/edge/limos-article.mjs';
import { articlePublicBody } from '../src/growth-blog/content-adapter.mjs';

const site = 'cbc8f422-c35f-41e2-89cd-26a2dd8bb2a9';
const origin = 'https://gtapartylimos.com';
const endpoint = 'https://growth.servquik.com/api/content/' + site + '/articles';
const canonical = origin + '/blog/approved-trip-guide/';
const fingerprint = 'a'.repeat(64);
const article = {
  id: '4a0b32a0-17d8-4001-9d2c-3f2d51bf26e7',
  site_id: site,
  slug: 'approved-trip-guide',
  title: 'approved trip guide',
  seo_title: 'Trip Guide & Pickup Tips',
  meta_description: 'Read the trip guide.',
  excerpt: 'A GTA guide.',
  body: '## Tips\n\nConfirm **both addresses**. </script><script>alert(1)</script>\n\n| Leg | Location |\n| --- | --- |\n| Outbound | Toronto |',
  canonical_url: canonical,
  published_at: '2020-12-03T14:00:00+00:00',
  version: 2,
  approved_version: 2,
  fingerprint,
  approved_fingerprint: fingerprint,
  approved: true,
  visibility: 'public',
  author: { name: 'GTA Party Limos', role: '', bio: '', url: origin },
  sources: [{ title: 'Example source', publisher: 'Example', claim: 'Pickup information.', url: 'https://example.org/route' }],
  internal_links: [],
  cta_label: 'Get a quote',
  cta_url: origin + '/book-now',
};
const feed = (row = article, overrides = {}) =>
  Response.json({ site_id: site, canonical_origin: origin, total: 1, articles: [row], ...overrides });
const context = { next: () => new Response('delegated', { status: 202 }) };

test('serves approved HTML and exact canonical on both article paths', async () => {
  const render = createArticleHandler(async (url, init) => {
    assert.equal(url.href, endpoint + '/' + article.slug);
    assert.equal(init.redirect, 'error');
    return feed();
  });
  for (const url of [canonical, canonical.slice(0, -1) + '?share=1']) {
    const response = await render(new Request(url), context);
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-robots-tag'), 'index, follow');
    assert.equal(response.headers.get('x-growth-delivery'), 'limos-native-v1');
    assert.ok(html.includes('<h1 id="limos-article-title">' + article.title + '</h1>'));
    assert.ok(html.includes('data-growth-body="">' + articlePublicBody(article) + '</div>'));
    assert.ok(html.includes('data-growth-article="' + article.id + ':2:' + fingerprint + '"'));
    assert.ok(html.includes('<title>Trip Guide &amp; Pickup Tips</title>'));
    assert.ok(html.includes('<meta name="description" content="Read the trip guide.">'));
    assert.equal(html.match(/<meta name="description"/g)?.length, 1);
    assert.deepEqual([...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(m => m[1]), [canonical]);
    assert.ok(html.includes('property="og:url" content="' + canonical + '"'));
    const schema = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
    assert.equal(schema['@type'], 'BlogPosting');
    assert.equal(schema.mainEntityOfPage, canonical);
    assert.equal(html.includes('<script>alert(1)</script>'), false);
  }
});

test('keeps preview out of search and only honors same-origin blog referrers', async () => {
  const render = createArticleHandler(async () => feed());
  const localArticle = 'http://localhost:5202/blog/' + article.slug + '/';
  for (const [referer, href] of [
    ['http://localhost:5202/blog/?page=2', '/blog/?page=2'],
    ['https://example.org/blog/?page=2', '/blog/'],
    ['http://localhost:5202/faq?page=2', '/blog/'],
  ]) {
    const response = await render(new Request(localArticle, { headers: { referer } }), context);
    const html = await response.text();
    assert.equal(response.headers.get('x-robots-tag'), 'noindex, follow');
    assert.ok(html.includes('href="' + href + '" class="button secondary limos-article-back"'));
  }
});

test('does not expose missing, withdrawn, private, future, or wrong-tenant content', async () => {
  const cases = [
    [404, () => new Response(null, { status: 404 })],
    [410, () => new Response(null, { status: 410 })],
    [503, () => new Response(null, { status: 500 })],
    [503, () => { throw Error('network unavailable'); }],
    [503, () => feed({ ...article, visibility: 'private' })],
    [503, () => feed({ ...article, approved_version: 1 })],
    [503, () => feed({ ...article, published_at: '2099-12-03T14:00:00Z' })],
    [503, () => feed({ ...article, canonical_url: canonical.slice(0, -1) })],
    [503, () => feed(article, { site_id: 'another-tenant' })],
  ];
  for (const [status, read] of cases) {
    const response = await createArticleHandler(async () => read())(new Request(canonical), context);
    assert.equal(response.status, status);
    assert.equal(response.headers.get('x-robots-tag'), 'noindex, follow');
    const html = await response.text();
    assert.doesNotMatch(html, /data-growth-article=|rel="canonical"|application\/ld\+json/);
  }
});

test('limits handling to article GET and HEAD; rejects invalid routes without a feed read', async () => {
  let calls = 0;
  const render = createArticleHandler(async () => { calls++; return feed(); });
  for (const url of [origin + '/blog/', origin + '/blog/index.html', origin + '/blog/article-fallback.html', origin + '/book-now', origin + '/blog-sitemap.xml']) {
    assert.equal((await render(new Request(url), context)).status, 202);
  }
  assert.equal((await render(new Request(canonical, { method: 'POST' }), context)).status, 202);
  assert.equal((await render(new Request(origin + '/blog/invalid/nesting'), context)).status, 404);
  assert.equal(calls, 0);
  const head = await render(new Request(canonical, { method: 'HEAD' }), context);
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  assert.equal(calls, 1);
});

test('keeps the static-host fallback out of the index', async () => {
  const html = await readFile(new URL('../dist/blog/article-fallback.html', import.meta.url), 'utf8');
  const rules = await readFile(new URL('../dist/_redirects', import.meta.url), 'utf8');
  assert.match(html, /name="robots" content="noindex, follow"/);
  assert.doesNotMatch(html, /rel="canonical"/);
  assert.match(rules, /^\/blog\/\* \/blog\/article-fallback\.html 200$/m);
  assert.doesNotMatch(rules, /\/pages\//);
});
