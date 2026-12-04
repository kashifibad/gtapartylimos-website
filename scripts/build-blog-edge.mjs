import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'vite';
import react from '@vitejs/plugin-react';

const shell = await readFile('dist/index.html', 'utf8');
if (!shell.includes('<div id="root"></div>') || !shell.includes('</head>') ||
    !/<title>[^]*?<\/title>/i.test(shell) || !/<meta\s+name="description"/i.test(shell)) {
  throw Error('Article rendering requires the existing Vite document shell.');
}

await build({
  configFile: false,
  plugins: [react()],
  publicDir: false,
  define: {
    __LIMOS_ARTICLE_SHELL__: JSON.stringify(shell),
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  resolve: { alias: [{ find: /^react-dom\/server$/, replacement: 'react-dom/server.browser' }] },
  ssr: { target: 'webworker', noExternal: true },
  build: {
    ssr: resolve('src/growth-blog/article-edge.tsx'),
    outDir: '.bolt-render/edge',
    target: 'es2022',
    minify: true,
    rollupOptions: { output: { entryFileNames: 'limos-article.mjs' } },
  },
});
