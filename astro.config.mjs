// @ts-check
import fs from 'node:fs';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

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
    /* Nuevas redirecciones .html detectadas en Search Console */
    '/inscripcion-midnight.html': '/guias/inscripcion/midnight/',
    '/sastreria-legion.html': '/guias/sastreria/legion/',
    '/alquimia-wotlk.html': '/guias/alquimia/wotlk/',
    '/herreria-midnight.html': '/guias/herreria/midnight/',

    /* Nuevas redirecciones del segundo CSV (Tabla.csv) */
    '/legion-alquimia/': '/guias/alquimia/legion/',
    '/vanilla-peleteria/': '/guias/peleteria/vanilla/',
    '/vanilla-herreria/': '/guias/herreria/vanilla/',
    '/draenor-inscripcion/': '/guias/inscripcion/wod/',
    '/legion-joyeria/': '/guias/joyeria/legion/',
    '/legion-herreria/': '/guias/herreria/legion/',
    '/vanilla-sastreria/': '/guias/sastreria/vanilla/',
    '/legion-encantamiento/': '/guias/encantamiento/legion/',
    '/draenor-peleteria/': '/guias/peleteria/wod/',
    '/draenor-joyeria/': '/guias/joyeria/wod/',
    '/legion-peleteria/': '/guias/peleteria/legion/',
    '/pandaria-alquimia/': '/guias/alquimia/mop/',


    /* Nuevas redirecciones de rutas antiguas detectadas en Search Console */
    '/pandaria-inscripcion/': '/guias/inscripcion/mop/',
    '/rasganorte-inscripcion/': '/guias/inscripcion/wotlk/',
    '/pandaria-herreria/': '/guias/herreria/mop/',
    '/legion-inscripcion/': '/guias/inscripcion/legion/',
    '/vanilla-joyeria/': '/guias/joyeria/vanilla/',
    '/draenor-alquimia/': '/guias/alquimia/wod/',
    '/terrallende-alquimia/': '/guias/alquimia/tbc/',

    '/pandaria-joyeria/': '/guias/joyeria/mop/',
    '/joyeria-cata.html': '/guias/joyeria/cata/',
    '/joyeria-wotlk.html': '/guias/joyeria/wotlk/',
    '/joyeria-mop.html': '/guias/joyeria/mop/',
    '/legion-ingenieria/': '/guias/ingenieria/legion/',
    '/cataclismo-alquimia/': '/guias/alquimia/cata/',
    '/draenor-encantamiento/': '/guias/encantamiento/wod/',
    '/herreria-bfa.html': '/guias/herreria/bfa/',
    '/terrallende-herreria/': '/guias/herreria/tbc/',
    '/sastreria-tbc.html': '/guias/sastreria/tbc/',
    '/sastreria-cata.html': '/guias/sastreria/cata/',
    '/rasganorte-encantamiento/': '/guias/encantamiento/wotlk/',
    '/pandaria-sastreria/': '/guias/sastreria/mop/',
    '/pandaria-satreria/': '/guias/sastreria/mop/',
    '/encantamiento-sl.html': '/guias/encantamiento/sl/',
    '/battle-for-azeroth-joyeria/': '/guias/joyeria/bfa/',
    '/terrallende-ingenieria/': '/guias/ingenieria/tbc/',
    '/cataclismo-joyeria/': '/guias/joyeria/cata/',
    '/cataclismo-sastreria/': '/guias/sastreria/cata/',
    '/battle-for-azeroth-ingenieria/': '/guias/ingenieria/bfa/',
    '/terrallende-peleteria/': '/guias/peleteria/tbc/',
    '/pandaria-peleteria/': '/guias/peleteria/mop/',
    '/shadowlands-satreria/': '/guias/sastreria/sl/',
    '/shadowlands-inscripcion/': '/guias/inscripcion/sl/',
    '/inscripcion-sl.html': '/guias/inscripcion/sl/',
    '/ingenieria-sl.html': '/guias/ingenieria/sl/',
    '/herreria-vanilla.html': '/guias/herreria/vanilla/',
    '/cataclismo-inscripcion/': '/guias/inscripcion/cata/',
    '/alquimia-midnight.html': '/guias/alquimia/midnight/',
    '/alquimia-vanilla.html': '/guias/alquimia/vanilla/',
    '/herreria-cata.html': '/guias/herreria/cata/',
    '/joyeria-midnight.html': '/guias/joyeria/midnight/',
    '/inscripcion-bfa.html': '/guias/inscripcion/bfa/',
    '/herreria-legion.html': '/guias/herreria/legion/',
    '/inscripcion-mop.html': '/guias/inscripcion/mop/',
    '/joyeria-legion.html': '/guias/joyeria/legion/',
    '/cataclismo-encantamiento/': '/guias/encantamiento/cata/',
    '/pandaria-encantamiento/': '/guias/encantamiento/mop/',
    '/vanilla-alquimia/': '/guias/alquimia/vanilla/',
    '/peleteria-legion.html': '/guias/peleteria/legion/',
    '/encantamiento-tww.html': '/guias/encantamiento/tww/',
    '/battle-for-azeroth-encantamiento/': '/guias/encantamiento/bfa/',
    '/rasganorte-joyeria/': '/guias/joyeria/wotlk/',
    '/terrallende-joyeria/': '/guias/joyeria/tbc/',
    '/legion-sastreria/': '/guias/sastreria/legion/',
    '/vanilla-satreria/': '/guias/sastreria/vanilla/',
    '/terrallende-inscripcion/': '/guias/inscripcion/tbc/',
    '/wowgameres-rasganorte-alquimia/': '/guias/alquimia/wotlk/',
    '/wowgameres-pandaria-joyeria/': '/guias/joyeria/mop/',
    '/wowgameres-rasganorte-sastreria/': '/guias/sastreria/wotlk/',

    /* Categorías */
    '/categoria/legion/': '/guias/legion/',
    '/categoria/cataclismo/': '/guias/cata/',
    '/categoria/battle-for-azeroth/': '/guias/bfa/',
    '/categoria/terrallende/': '/guias/tbc/',
    '/categoria/draenor/': '/guias/wod/',
    '/categoria/vanilla/': '/guias/vanilla/',
    '/categoria/pandaria/': '/guias/mop/',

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
    '/pesca/': '/guias/pesca/midnight/'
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
