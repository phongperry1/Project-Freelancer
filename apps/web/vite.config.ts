import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

const WEB_ROOT_DIR = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_SEO_SITE_URL = 'https://tkuchemistry.vn'

const normalizeSiteUrl = (raw?: string): string => {
  const candidate = (raw || '').trim().replace(/\/+$/, '');
  if (!candidate) return DEFAULT_SEO_SITE_URL;
  return /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`;
};

const PRODUCTION_CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
  "script-src 'self' https://accounts.google.com https://www.youtube.com https://s.ytimg.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' https: data: blob:",
  "media-src 'self' https: blob:",
  "frame-src 'self' https: blob:",
  "connect-src 'self' https: http://localhost:3000 http://127.0.0.1:3000 ws: wss:",
].join('; ');

const productionSecurityAndSeoPlugin = (siteUrl: string): Plugin => {
  const cleanSiteUrl = normalizeSiteUrl(siteUrl);
  return {
    name: 'tku-production-csp-and-seo',
    apply: 'build',
    transformIndexHtml(html) {
      return html
        .replaceAll(DEFAULT_SEO_SITE_URL, cleanSiteUrl)
        .replace(
          '<meta charset="UTF-8" />',
          `<meta charset="UTF-8" />\n  <meta http-equiv="Content-Security-Policy" content="${PRODUCTION_CSP}" />`,
        );
    },
    writeBundle(options) {
      if (cleanSiteUrl === DEFAULT_SEO_SITE_URL) return;
      const outDir = options.dir
        ? path.resolve(options.dir)
        : path.resolve(WEB_ROOT_DIR, 'dist');
      for (const fileName of ['robots.txt', 'sitemap.xml']) {
        const target = path.join(outDir, fileName);
        if (fs.existsSync(target)) {
          const content = fs.readFileSync(target, 'utf8');
          fs.writeFileSync(
            target,
            content.replaceAll(DEFAULT_SEO_SITE_URL, cleanSiteUrl),
            'utf8',
          );
        }
      }
    },
  };
};

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, WEB_ROOT_DIR, 'VITE_');
  const siteUrl = normalizeSiteUrl(env.VITE_SITE_URL);

  return {
    plugins: [react(), productionSecurityAndSeoPlugin(siteUrl)],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-router-dom', 'lucide-react', 'qrcode', 'xlsx', 'katex'],
    },
    server: {
      host: true,
      allowedHosts: true,
      proxy: {
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
      },
    },
  };
})
