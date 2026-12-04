import { ArrowRight, CalendarDays, Clock, Sparkles } from 'lucide-react';
import type { Article } from './content-adapter.mjs';
import { blogPageHref } from './client';
import { blogReadingMinutes, displayBlogTitle, formatBlogDate, paginationItems } from './blog-presentation';

function BlogCard({ article, latest }: { article: Article; latest: boolean }) {
  const titleId = 'blog-card-' + article.slug;
  const minutes = blogReadingMinutes(article.body, article.word_count, article.reading_minutes);
  return <article className={latest ? 'limos-blog-card is-latest' : 'limos-blog-card'}>
    <a href={new URL(article.canonical_url).pathname} aria-labelledby={titleId}>
      {latest && <span className="limos-blog-latest"><Sparkles aria-hidden="true" /> Latest article</span>}
      <div className="limos-blog-card-meta">
        <span><CalendarDays aria-hidden="true" /><time dateTime={article.published_at}>{formatBlogDate(article.published_at)}</time></span>
        {minutes && <span><Clock aria-hidden="true" /> {minutes} min read</span>}
      </div>
      <h2 id={titleId}>{displayBlogTitle(article.title)}</h2>
      <p>{article.excerpt || article.meta_description}</p>
      <span className="limos-blog-read" aria-hidden="true">Read article <ArrowRight /></span>
    </a>
  </article>;
}

function BlogPagination({ page, pages }: { page: number; pages: number }) {
  if (pages < 2) return null;
  return <nav className="limos-blog-pagination" aria-label="Blog pagination">
    {page > 1 && <a className="limos-blog-page-direction" href={blogPageHref(page - 1)} rel="prev">Previous</a>}
    {paginationItems(page, pages).map(item => typeof item === 'number'
      ? <a key={item} href={blogPageHref(item)} aria-label={'Page ' + item}
          aria-current={item === page ? 'page' : undefined}>{item}</a>
      : <span key={item} aria-hidden="true">&hellip;</span>)}
    {page < pages && <a className="limos-blog-page-direction" href={blogPageHref(page + 1)} rel="next">Next</a>}
  </nav>;
}

type IndexProps = {
  page?: number;
  pages?: number;
  articles?: Article[];
  status: 'loading' | 'ready' | 'unavailable';
};

export default function BlogIndex({ page = 1, pages = 1, articles = [], status }: IndexProps) {
  return <div className="limos-blog-index">
    <section className="limos-blog-hero" aria-labelledby="limos-blog-heading">
      <img src="/assets/img/party-bus-interior-v2.jpg" alt="" width="1600" height="900" fetchPriority="high" />
      <div className="container limos-blog-hero-content">
        <p className="eyebrow">GTA Party Limos Blog</p>
        <h1 id="limos-blog-heading">Planning tips for smoother limo rides.</h1>
        <p className="limos-blog-hero-copy">From wedding timelines and prom pickups to airport transfers and nights out, plan your ride across Toronto and the GTA.</p>
        <div className="limos-blog-hero-actions">
          <a className="button primary" href="/book-now">Request a Quote <ArrowRight aria-hidden="true" /></a>
          <a className="button secondary" href="/fleet">View Fleet</a>
        </div>
      </div>
    </section>
    <section className="limos-blog-list" aria-label="Planning guides" aria-busy={status === 'loading'}>
      <div className="container">
        {status === 'loading' && <p className="limos-blog-state" role="status">Loading the latest articles...</p>}
        {status === 'unavailable' && <div className="limos-blog-state" role="status">
          <h2>Articles are temporarily unavailable.</h2><p>Please check back shortly.</p>
        </div>}
        {status === 'ready' && (page > pages
          ? <div className="limos-blog-state">
              <h2>Article page not found.</h2><a href={blogPageHref(pages)}>Go to the last page <ArrowRight aria-hidden="true" /></a>
            </div>
          : articles.length ? <>
              <div className="limos-blog-grid">
                {articles.map((article, index) => <BlogCard key={article.id} article={article} latest={page === 1 && index === 0} />)}
              </div>
              <BlogPagination page={page} pages={pages} />
            </>
          : <div className="limos-blog-state">
              <h2>Articles are coming soon.</h2>
              <p>Check back for GTA limo planning guides and event transportation tips.</p>
            </div>)}
      </div>
    </section>
  </div>;
}
