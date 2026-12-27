// @ts-check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

/** @type {Record<string, string[]>} */
const legacyExpSlugs = {
  vanilla: ['vanilla'],
  tbc: ['terrallende'],
  wotlk: ['rasganorte'],
  cata: ['cataclismo'],
  mop: ['pandaria'],
  wod: ['draenor'],
  legion: ['legion'],
  bfa: ['battle-for-azeroth'],
  sl: ['shadowlands'],
  df: ['dragonflight'],
  tww: ['the-war-within'],
};

/** @type {Record<string, string>} */
const legacyRedirects = {};
try {
  const professionsDir = fileURLToPath(new URL('./src/content/professions', import.meta.url));
  const files = fs.readdirSync(professionsDir).filter((f) => f.endsWith('.json'));
  for (const file of files) {
    const profId = path.basename(file, '.json');
    const data = JSON.parse(fs.readFileSync(path.join(professionsDir, file), 'utf8'));
    for (const expId of Object.keys(data)) {
      if (expId === 'forever' || expId.startsWith('_')) continue;
      const target = `/guias/${profId}/${expId}/`;
      legacyRedirects[`/${profId}-${expId}.html`] = target;
      for (const oldExp of legacyExpSlugs[expId] ?? []) {
        legacyRedirects[`/${oldExp}-${profId}/`] = target;
      }
    }
  }
} catch {
  // Si src/content/professions no está disponible, continuar con redirecciones explícitas
}

/** @type {Record<string, string>} */
const explicitRedirects = {
  /* Typos y prefijos antiguos de WordPress */
  '/pandaria-satreria/': '/guias/sastreria/mop/',
  '/shadowlands-satreria/': '/guias/sastreria/sl/',
  '/vanilla-satreria/': '/guias/sastreria/vanilla/',
  '/wowgameres-rasganorte-alquimia/': '/guias/alquimia/wotlk/',
  '/wowgameres-pandaria-joyeria/': '/guias/joyeria/mop/',
  '/wowgameres-rasganorte-sastreria/': '/guias/sastreria/wotlk/',

  /* Categorías antiguas de WordPress */
  '/categoria/vanilla/': '/guias/vanilla/',
  '/categoria/terrallende/': '/guias/tbc/',
  '/categoria/rasganorte/': '/guias/wotlk/',
  '/categoria/cataclismo/': '/guias/cata/',
  '/categoria/pandaria/': '/guias/mop/',
  '/categoria/draenor/': '/guias/wod/',
  '/categoria/legion/': '/guias/legion/',
  '/categoria/battle-for-azeroth/': '/guias/bfa/',
  '/categoria/shadowlands/': '/guias/sl/',
  '/categoria/dragonflight/': '/guias/df/',
  '/categoria/the-war-within/': '/guias/tww/',
  '/categoria/midnight/': '/guias/midnight/',

  /* Páginas estáticas antiguas previas a Astro */
  '/aviso-legal.html': '/aviso-legal/',
  '/profesiones.html': '/',

  /* WoW Forever (atajo y profesiones archivadas en lanzamiento) */
  '/forever/': '/guias/forever/',
  '/guias/joyeria/forever/': '/guias/forever/',
  '/guias/inscripcion/forever/': '/guias/forever/',
  '/guias/arqueologia/forever/': '/guias/forever/',

  /* Profesiones hacia la última expansión (Midnight) */
  '/alquimia/': '/guias/alquimia/midnight/',
  '/peleteria/': '/guias/peleteria/midnight/',
  '/herreria/': '/guias/herreria/midnight/',
  '/inscripcion/': '/guias/inscripcion/midnight/',
  '/joyeria/': '/guias/joyeria/midnight/',
  '/encantamiento/': '/guias/encantamiento/midnight/',
  '/ingenieria/': '/guias/ingenieria/midnight/',
  '/sastreria/': '/guias/sastreria/midnight/',
  '/mineria/': '/guias/mineria/midnight/',
  '/herboristeria/': '/guias/herboristeria/midnight/',
  '/desuello/': '/guias/desuello/midnight/',
  '/cocina/': '/guias/cocina/midnight/',
  '/pesca/': '/guias/pesca/midnight/',
};

const noSummaryNewsSlugs = new Set();
const newsDateBySlug = new Map();
try {
  const rawNews = fs.readFileSync(new URL('./src/content/news/latest.json', import.meta.url), 'utf8');
  const newsItems = JSON.parse(rawNews);
  if (Array.isArray(newsItems)) {
    for (const item of newsItems) {
      if (!item || !item.slug) continue;
      if (item.date) {
        const parsed = new Date(item.date);
        if (!Number.isNaN(parsed.getTime())) {
          newsDateBySlug.set(item.slug, parsed.toISOString());
        }
      }
      if (!item.summary || String(item.summary).trim().length === 0) {
        noSummaryNewsSlugs.add(item.slug);
      }
    }
  }
} catch {
  // Si latest.json no existe o no es legible, continuar sin filtrado adicional
}

const buildLastmod = new Date().toISOString();

// https://astro.build/config
export default defineConfig({
  site: 'https://wowgameres.com',
  build: {
    format: 'directory' // Esto genera guias/alquimia/index.html para URLs limpias
  },
  trailingSlash: 'always',
  // Si usas GitHub Pages sin dominio personalizado, descomenta la siguiente línea:
  // base: '/wowgameres', 
  redirects: {
    ...legacyRedirects,
    ...explicitRedirects,
  },
  integrations: [
    sitemap({
      filter: (page) => {
        if (page.includes('/laboratorio/')) return false;
        if (/\/noticias\/\d+\/$/.test(page)) return false;
        const newsMatch = page.match(/\/noticias\/([^/]+)\/$/);
        if (newsMatch && noSummaryNewsSlugs.has(newsMatch[1])) return false;
        return true;
      },
      serialize: (item) => {
        const newsMatch = item.url.match(/\/noticias\/([^/]+)\/$/);
        if (newsMatch && newsDateBySlug.has(newsMatch[1])) {
          item.lastmod = newsDateBySlug.get(newsMatch[1]);
        } else {
          item.lastmod = buildLastmod;
        }
        return item;
      },
    }),
  ],
  image: {
    domains: ["wowgameres.com"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "bnetcmsus-a.akamaihd.net",
      },
    ],
    service: {
      entrypoint: 'astro/assets/services/sharp'
    }
  },
  vite: {
    build: {
      assetsInlineLimit: 0, // Evita que imágenes pequeñas se metan en el JS, mejor para caché
    }
  }
});
