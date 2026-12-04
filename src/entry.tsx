import React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './main';
import type { DirectArticlePage } from './growth-blog/GrowthBlog';

const root = document.getElementById('root')!;
const articleData = document.getElementById('limos-article-data');
const directArticle: DirectArticlePage | undefined = articleData?.textContent
  ? JSON.parse(articleData.textContent)
  : undefined;
const app = <React.StrictMode><App directArticle={directArticle} /></React.StrictMode>;

if (directArticle) hydrateRoot(root, app);
else createRoot(root).render(app);
