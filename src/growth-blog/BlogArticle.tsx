import { useMemo } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, Clock } from 'lucide-react';
import { articlePublicBody } from './content-adapter.mjs';
import type { Article } from './content-adapter.mjs';
import { blogBackHref } from './client';
import { blogReadingMinutes, displayBlogTitle, formatBlogDate } from './blog-presentation';

function formatArticleBody(article: Article) {
  const template = document.createElement('template');
  template.innerHTML = articlePublicBody(article);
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

export default function BlogArticle({ article }: { article: Article }) {
  const markup = useMemo(() => ({ __html: formatArticleBody(article) }), [article]);
  const backHref = blogBackHref();
  const minutes = blogReadingMinutes(article.body, article.word_count, article.reading_minutes);

  return <article className="limos-blog-article" aria-labelledby="limos-article-title"
    data-growth-article={[article.id, article.version, article.fingerprint].join(':')}>
    <header className="limos-article-hero">
      <img src="/assets/img/hero-limo-v2.jpg" alt="" width="1600" height="900" fetchPriority="high" />
      <div className="container limos-article-intro">
        <a href={backHref} className="button secondary limos-article-back"><ArrowLeft aria-hidden="true" /> Back to blog</a>
        <p className="eyebrow">GTA Party Limos Blog</p>
        <h1 id="limos-article-title">{displayBlogTitle(article.title)}</h1>
        {(article.excerpt || article.meta_description) && <p className="limos-article-summary">{article.excerpt || article.meta_description}</p>}
        <div className="limos-blog-card-meta limos-article-meta">
          <span><CalendarDays aria-hidden="true" /><time dateTime={article.published_at}>{formatBlogDate(article.published_at)}</time></span>
          {minutes && <span><Clock aria-hidden="true" /> {minutes} min read</span>}
        </div>
      </div>
    </header>
    <div className="limos-article-reading">
      <div className="container">
        <div className="limos-article-prose" data-growth-body dangerouslySetInnerHTML={markup} />
        <footer className="limos-article-footer">
          <a className="button primary" href="/book-now">Request a Quote <ArrowRight aria-hidden="true" /></a>
        </footer>
      </div>
    </div>
  </article>;
}
