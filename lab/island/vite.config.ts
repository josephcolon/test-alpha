import { defineConfig, type Plugin } from 'vite';

/** Folds the one JS chunk and the CSS into index.html, so the page is a single self-contained file. */
function oneFile(): Plugin {
  return {
    name: 'one-file',
    enforce: 'post',
    generateBundle(_o, bundle) {
      const html = bundle['index.html'];
      if (!html || html.type !== 'asset') throw new Error('one-file: no index.html');
      let page = String(html.source);
      let js = '';
      let css = '';
      for (const [name, f] of Object.entries(bundle)) {
        if (name === 'index.html') continue;
        if (f.type === 'chunk') js += f.code;
        else if (name.endsWith('.css')) css += String(f.source);
        else throw new Error('one-file: unexpected asset ' + name);
        delete bundle[name];
      }
      page = page.replace(/\s*<script type="module"[^>]*src=[^>]*><\/script>/g, '').replace(/\s*<link rel="(stylesheet|modulepreload)"[^>]*>/g, '');
      // Functions as replacements: the code holds "$&" and friends.
      page = page.replace('</head>', () => `<style>${css}</style>\n</head>`);
      page = page.replace('</body>', () => `<script type="module">${js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')}</script>\n</body>`);
      html.source = page;
    },
  };
}

export default defineConfig({
  base: './',
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  css: { postcss: { plugins: [] } },
  build: {
    target: ['safari16', 'es2020'],
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    modulePreload: false,
    outDir: process.env.ISLAND_OUT ?? 'dist',
    emptyOutDir: true,
    rolldownOptions: { output: { codeSplitting: false } },
  },
  plugins: [oneFile()],
});
