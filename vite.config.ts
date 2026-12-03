import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import growthNativeBlog from './growth-native-blog-plugin.mjs';
import { config as growthBlogConfig } from './src/growth-blog/config';

const feed = new URL(growthBlogConfig.endpoint);
const publicArticleProxy = {
  '^/api/growth-articles(?:/[a-z0-9]+(?:-[a-z0-9]+)*)?(?:\\?|$)': {
    target: feed.origin,
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api\/growth-articles/, feed.pathname),
  },
};

export default defineConfig({
  plugins: [react(), growthNativeBlog()],
  server: { proxy: publicArticleProxy },
  preview: { proxy: publicArticleProxy },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
