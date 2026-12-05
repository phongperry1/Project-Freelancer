import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import {
  buildBreadcrumbAndWebPageJsonLd,
  PUBLIC_SEO_PAGES,
  type PublicSeoPageMeta,
} from './src/data/seo.data.ts'

const WEB_ROOT_DIR = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_SEO_SITE_URL = 'https://tkuchemistry.vn'

const normalizeSiteUrl = (raw?: string): string => {
  const candidate = (raw || '').trim().replace(/\/+$/, '');
  if (!candidate) return DEFAULT_SEO_SITE_URL;
  return /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`;
};

const resolveSiteUrl = (...candidates: Array<string | undefined>): string => {
  const firstNonEmpty = candidates.find((value) => Boolean(value && value.trim()));
  return normalizeSiteUrl(firstNonEmpty);
};

const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const replaceMetaTag = (
  html: string,
  attr: 'name' | 'property',
  key: string,
  content: string,
): string => {
  const safeContent = escapeHtml(content);
  const pattern = new RegExp(
    `<meta\\s+${attr}=["']${key}["'][\\s\\S]*?content=["'][^"']*["'][\\s\\S]*?\\/?>`,
    'i',
  );
  return html.replace(pattern, () => `<meta ${attr}="${key}" content="${safeContent}" />`);
};

const renderPrerenderedPage = (
  baseHtml: string,
  siteUrl: string,
  meta: PublicSeoPageMeta,
): string => {
  const canonicalUrl = `${siteUrl}${meta.path === '/' ? '/' : meta.path}`;
  const jsonLdScript = `<script id="tku-route-jsonld" type="application/ld+json">${JSON.stringify(
    buildBreadcrumbAndWebPageJsonLd(siteUrl, meta),
  ).replace(/</g, '\\u003c')}</script>`;

  let html = baseHtml;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(meta.title)}</title>`);
  html = html.replace(
    /<link\s+rel=["']canonical["']\s+href=["'][^"']*["']\s*\/?>/i,
    () => `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
  );
  html = replaceMetaTag(html, 'name', 'description', meta.description);
  html = replaceMetaTag(html, 'name', 'keywords', meta.keywords);
  html = replaceMetaTag(html, 'property', 'og:title', meta.title);
  html = replaceMetaTag(html, 'property', 'og:description', meta.description);
  html = replaceMetaTag(html, 'property', 'og:url', canonicalUrl);
  html = replaceMetaTag(html, 'name', 'twitter:title', meta.title);
  html = replaceMetaTag(html, 'name', 'twitter:description', meta.description);
  html = html.replace(/<\/head>/i, () => `  ${jsonLdScript}\n</head>`);
  return html;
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
      const outDir = options.dir
        ? path.resolve(options.dir)
        : path.resolve(WEB_ROOT_DIR, 'dist');

      if (cleanSiteUrl !== DEFAULT_SEO_SITE_URL) {
        for (const fileName of ['robots.txt', 'sitemap.xml', 'llms.txt']) {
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
      }

      const builtIndexPath = path.join(outDir, 'index.html');
      if (fs.existsSync(builtIndexPath)) {
        const baseIndexHtml = fs.readFileSync(builtIndexPath, 'utf8');
        for (const pageMeta of PUBLIC_SEO_PAGES) {
          const renderedHtml = renderPrerenderedPage(baseIndexHtml, cleanSiteUrl, pageMeta);
          if (pageMeta.path === '/') {
            fs.writeFileSync(builtIndexPath, renderedHtml, 'utf8');
          } else {
            const relPath = pageMeta.path.replace(/^\/+/, '');
            const targetHtmlPath = path.join(outDir, `${relPath}.html`);
            fs.mkdirSync(path.dirname(targetHtmlPath), { recursive: true });
            fs.writeFileSync(targetHtmlPath, renderedHtml, 'utf8');
          }
        }
      }
    },
  };
};

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, WEB_ROOT_DIR, 'VITE_');
  const siteUrl = resolveSiteUrl(
    env.VITE_SITE_URL,
    process.env.VITE_SITE_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
  );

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
