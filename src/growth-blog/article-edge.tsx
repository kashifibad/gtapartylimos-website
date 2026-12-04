import React from 'react';
import { renderToString } from 'react-dom/server';
import App from '../main';
import { toArticleView } from './BlogArticle';
import { blogBackHref, hasValidArticlePaths, route } from './client';
import { config } from './config';
import { articleJsonLd, readArticleFeed } from './content-adapter.mjs';
import type { Article } from './content-adapter.mjs';
import type { DirectArticlePage } from './GrowthBlog';

declare const __LIMOS_ARTICLE_SHELL__: string;

const productionHosts = new Set([new URL(config.website).hostname, 'www.gtapartylimos.com']);
const escape = (value: string) => value.replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
const safeJson = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c');
const meta = (name: string, key: string, value: string) =>
  '<meta ' + name + '="' + key + '" content="' + escape(value) + '">';

function articleHead(article: Article) {
  const description = article.meta_description || article.excerpt;
  const hero = article.media?.hero?.image;
  const image = hero?.startsWith('https://') ? hero : config.website + '/assets/img/hero-limo-v2.jpg';
  return [
    '<link rel="canonical" href="' + escape(article.canonical_url) + '">',
    meta('property', 'og:type', 'article'),
    meta('property', 'og:title', article.title),
    meta('property', 'og:description', description),
    meta('property', 'og:url', article.canonical_url),
    meta('property', 'og:image', image),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', article.title),
    meta('name', 'twitter:description', description),
    meta('name', 'twitter:image', image),
    '<script type="application/ld+json">' + articleJsonLd(article) + '</script>',
  ].join('\n');
}

export function createArticleHandler(transport: (url: URL, init?: RequestInit) => Promise<Response> = fetch) {
  return async (request: Request, context: { next: () => Response | Promise<Response> }) => {
    const url = new URL(request.url);
    const selected = route(url.pathname);
    if (!['GET', 'HEAD'].includes(request.method) || !selected || selected.kind === 'index' ||
        ['/blog/index.html', '/blog/article-fallback.html'].includes(url.pathname)) return context.next();

    let article: Article | undefined;
    let status: DirectArticlePage['status'] = 404;
    if (selected.kind === 'article' && selected.slug.length <= 100) {
      try {
        const feed = await readArticleFeed({
          endpoint: config.endpoint, canonicalOrigin: config.website, slug: selected.slug,
          expectedSiteId: config.site_id, requireAttestation: true, transport,
        });
        if (feed.gone) status = 410;
        else if (!feed.available || feed.articles.length > 1 || !hasValidArticlePaths(feed.articles)) status = 503;
        else if (feed.articles[0]) {
          article = feed.articles[0];
          status = 200;
        }
      } catch {
        status = 503;
      }
    }

    // Never index a staging host, missing/withdrawn article, or unavailable feed.
    const robots = status === 200 && productionHosts.has(url.hostname) ? 'index, follow' : 'noindex, follow';
    const headers = new Headers({
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'x-content-type-options': 'nosniff',
      'x-growth-delivery': 'limos-native-v1',
      'x-robots-tag': robots,
    });
    if (status === 503) headers.set('retry-after', '60');
    if (request.method === 'HEAD') return new Response(null, { status, headers });

    const page: DirectArticlePage = {
      path: url.pathname.replace(/\/+$/, ''),
      backHref: blogBackHref(request.headers.get('referer') ?? '', url.origin),
      status,
      article: article && toArticleView(article),
    };
    const title = article ? article.seo_title || article.title : status === 503
      ? 'Articles temporarily unavailable | GTA Party Limos' : 'Article not found | GTA Party Limos';
    const app = renderToString(<App directArticle={page} />);
    const head = meta('name', 'robots', robots) + (article ? articleHead(article) : '');
    const html = __LIMOS_ARTICLE_SHELL__
      .replace(/<title>[^]*?<\/title>/i, () => '<title>' + escape(title) + '</title>')
      .replace(/<meta\s+name="description"[^>]*>/i, () => article
        ? meta('name', 'description', article.meta_description || article.excerpt) : '')
      .replace('</head>', () => head + '</head>')
      .replace('<div id="root"></div>', () => '<div id="root">' + app + '</div>' +
        '<script id="limos-article-data" type="application/json">' + safeJson(page) + '</script>');
    return new Response(html, { status, headers });
  };
}

export default createArticleHandler();
