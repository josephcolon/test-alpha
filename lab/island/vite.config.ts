import { defineConfig, type Plugin } from 'vite';

/**
 * Two builds from one source.
 * - `vite build`: one self-contained dist/index.html for the private preview, which has a strict
 *   content policy: no manifest, no service worker, no file beside it.
 * - `vite build --mode site`: the public site. Script and styles are files of their own, public/ (icons
 *   and web manifest) comes along, and the page gets its Home Screen tags. The service worker (sw.js)
 *   is written by scripts/release-build.mjs in the repository root, once the whole site lies there.
 */
/** Head of the public site only. "classic" is the folder of the first game: the grown-up panel links to it. */
const SITE_HEAD = `<meta name="description" content="Road Home: five calm little islands for one or two young children sharing one phone.">
<meta name="classic" content="classic/">
<meta name="apple-mobile-web-app-title" content="Road Home">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="format-detection" content="telephone=no">
<link rel="manifest" href="./manifest.webmanifest">
<link rel="apple-touch-icon" href="./icons/isles-180.png">
<link rel="icon" type="image/png" sizes="192x192" href="./icons/isles-192.png">
<script>
if ('serviceWorker' in navigator) addEventListener('load', function () {
  // update(): looks for a new version now. Left alone, some browsers look only a good while later.
  navigator.serviceWorker.register('sw.js', { scope: './' }).then(function (r) { return r.update(); }).catch(function () { /* playing never needs it */ });
}, { once: true });
</script>
`;

function sitePage(): Plugin {
  return {
    name: 'site-page',
    transformIndexHtml: {
      order: 'post',
      handler: (html) => html
        .replace(/\s*<meta name="[a-z]+:search"[^>]*>/, '')
        .replace('<title>Road Home Islands</title>', '<title>Road Home</title>')
        .replace('</head>', () => SITE_HEAD + '</head>'),
    },
  };
}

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

export default defineConfig(({ mode }) => ({
  base: './',
  publicDir: mode === 'site' ? 'public' : false,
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
  plugins: [mode === 'site' ? sitePage() : oneFile()],
}));
