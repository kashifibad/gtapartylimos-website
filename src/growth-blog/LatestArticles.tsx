import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { readLatestArticles } from './client';
import { config } from './config';
import type { Article } from './content-adapter.mjs';

const articleDate = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'America/Toronto',
});

export default function LatestArticles() {
  const [articles, setArticles] = useState<Article[]>([]);

  useEffect(() => {
    let active = true;
    void readLatestArticles().then(results => {
      if (active) setArticles(results);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  if (articles.length === 0) return null;

  return (
    <section className="section latest-articles" aria-labelledby="latest-articles-heading">
      <div className="container">
        <div className="latest-articles-header">
          <h2 id="latest-articles-heading">Latest Articles</h2>
          <a href={config.index} className="button secondary">View Blog <ArrowRight aria-hidden="true" /></a>
        </div>
        <div className="latest-articles-grid">
          {articles.map(article => {
            const hero = article.media?.hero;
            const titleId = 'latest-article-' + article.slug;
            return (
              <article key={article.id} className="latest-article">
                <a href={config.prefix + article.slug + '/'} aria-labelledby={titleId}>
                  {hero && <img src={hero.image} alt={hero.alt} loading="lazy" decoding="async" />}
                  <div className="latest-article-copy">
                    <time dateTime={article.published_at}>{articleDate.format(new Date(article.published_at))}</time>
                    <h3 id={titleId}>{article.title}</h3>
                    {article.excerpt && <p>{article.excerpt}</p>}
                    <span className="latest-article-action" aria-hidden="true">Read article <ArrowRight /></span>
                  </div>
                </a>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
