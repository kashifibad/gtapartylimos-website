import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, Clock } from 'lucide-react';
import { articlePublicBody } from './content-adapter.mjs';
import type { Article } from './content-adapter.mjs';
import { blogReadingMinutes, formatBlogDate } from './blog-presentation';

export function toArticleView(article: Article) {
  return {
    title: article.title,
    summary: article.excerpt || article.meta_description,
    publishedAt: article.published_at,
    date: formatBlogDate(article.published_at),
    minutes: blogReadingMinutes(article.body, article.word_count, article.reading_minutes),
    marker: [article.id, article.version, article.fingerprint].join(':'),
    body: articlePublicBody(article),
  };
}

export type ArticleView = ReturnType<typeof toArticleView>;

function formatArticleBody(body: string) {
  const template = document.createElement('template');
  template.innerHTML = body;
  const fragment = template.content;

  // The public renderer escapes article content. Format emphasis only in its text nodes.
  const walker = document.createTreeWalker(fragment, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const node of nodes) {
    const text = node.data;
    const matches = [...text.matchAll(/\*\*([^*\n]+)\*\*/g)];
    if (!matches.length) continue;
    const parts = document.createDocumentFragment();
    let cursor = 0;
    for (const match of matches) {
      const start = match.index!;
      const strong = document.createElement('strong');
      strong.textContent = match[1];
      parts.append(text.slice(cursor, start), strong);
      cursor = start + match[0].length;
    }
    parts.append(text.slice(cursor));
    node.replaceWith(parts);
  }

  fragment.querySelectorAll('table').forEach((table, index) => {
    const scroller = document.createElement('div');
    scroller.className = 'limos-article-table';
    scroller.tabIndex = 0;
    scroller.setAttribute('role', 'region');
    scroller.setAttribute('aria-label', 'Article table ' + (index + 1));
    table.replaceWith(scroller);
    scroller.append(table);
  });
  return template.innerHTML;
}

export default function BlogArticle({ article, backHref }: { article: ArticleView; backHref: string }) {
  // Growth verifies the original approved HTML. Enhance typography after hydration.
  const [formatted, setFormatted] = useState<{ source: string; html: string }>();
  useEffect(() => {
    setFormatted({ source: article.body, html: formatArticleBody(article.body) });
  }, [article.body]);
  const html = formatted?.source === article.body ? formatted.html : article.body;

  return <article className="limos-blog-article" aria-labelledby="limos-article-title"
    data-growth-article={article.marker}>
    <header className="limos-article-hero">
      <img src="/assets/img/hero-limo-v2.jpg" alt="" width="1600" height="900" fetchPriority="high" />
      <div className="container limos-article-intro">
        <a href={backHref} className="button secondary limos-article-back"><ArrowLeft aria-hidden="true" /> Back to blog</a>
        <p className="eyebrow">GTA Party Limos Blog</p>
        <h1 id="limos-article-title">{article.title}</h1>
        {article.summary && <p className="limos-article-summary">{article.summary}</p>}
        <div className="limos-blog-card-meta limos-article-meta">
          <span><CalendarDays aria-hidden="true" /><time dateTime={article.publishedAt}>{article.date}</time></span>
          {article.minutes && <span><Clock aria-hidden="true" /> {article.minutes} min read</span>}
        </div>
      </div>
    </header>
    <div className="limos-article-reading">
      <div className="container">
        <div className="limos-article-prose" data-growth-body="" dangerouslySetInnerHTML={{ __html: html }} />
        <footer className="limos-article-footer">
          <a className="button primary" href="/book-now">Request a Quote <ArrowRight aria-hidden="true" /></a>
        </footer>
      </div>
    </div>
  </article>;
}
