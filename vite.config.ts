import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import growthNativeBlog from './growth-native-blog-plugin.mjs';
import { config as growthBlogConfig } from './src/growth-blog/config';
import { route } from './src/growth-blog/client';

// Exercise the same compiled edge handler in the local production preview.
function previewBlogEdge() {
  return {
    name: 'local-blog-edge-preview',
    async configurePreviewServer({ middlewares }: import('vite').PreviewServer) {
      const bundlePath = './.bolt-render/edge/limos-article.mjs';
      const { default: handle } = await import(bundlePath);
      middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://' + req.headers.host);
        const selected = route(url.pathname);
        if (!selected || selected.kind === 'index' || ['/blog/index.html', '/blog/article-fallback.html'].includes(url.pathname) ||
            !['GET', 'HEAD'].includes(req.method ?? '')) return next();
        try {
          const response = await handle(new Request(url, {
            method: req.method,
            headers: { referer: req.headers.referer ?? '' },
          }));
          res.writeHead(response.status, Object.fromEntries(response.headers));
          res.end(await response.text());
        } catch (error) {
          next(error);
        }
      });
    },
  };
}

const feed = new URL(growthBlogConfig.endpoint);
const publicArticleProxy = {
  '^/api/growth-articles(?:/[a-z0-9]+(?:-[a-z0-9]+)*)?(?:\\?|$)': {
    target: feed.origin,
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api\/growth-articles/, feed.pathname),
  },
  '/blog-sitemap.xml': {
    target: feed.origin,
    changeOrigin: true,
    rewrite: () => feed.pathname.replace(/\/articles$/, '/sitemap.xml'),
  },
};

export default defineConfig({
  plugins: [react(), growthNativeBlog(), previewBlogEdge()],
  server: { proxy: publicArticleProxy },
  preview: { proxy: publicArticleProxy },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
