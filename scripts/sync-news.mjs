import fs from 'fs';
import path from 'path';
import { GoogleGenerativeAI } from "@google/generative-ai";

// Configuración de la IA
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const genAI = GEMINI_API_KEY ? new GoogleGenerativeAI(GEMINI_API_KEY) : null;

/**
 * Limpia un texto para convertirlo en un slug seguro para URLs.
 * Elimina acentos, caracteres especiales y convierte a minúsculas.
 */
function slugify(text) {
  if (text === null || text === undefined) return '';
  const str = typeof text === 'string' ? text : String(text);

  return str
    .toLowerCase()
    .normalize('NFD') // Separa los acentos de las letras
    .replace(/[\u0300-\u036f]/g, '') // Elimina los acentos
    .replace(/[^\w\s-]/g, '') // Elimina todo lo que no sea letra, número, espacio o guion
    .replace(/\s+/g, '-') // Reemplaza espacios por guiones
    .replace(/--+/g, '-') // Evita guiones dobles
    .trim()
    .split('-')
    .slice(0, 10) // Limitamos a las primeras 10 palabras para URLs más SEO-friendly
    .join('-')
    .replace(/^-+|-+$/g, ''); // Elimina guiones al principio o al final
}

/**
 * Normaliza la categoría de una noticia usando detección de palabras clave.
 * Las categorías de la API de Blizzard son inconsistentes ("WoW", "Puesto comercial WoW", etc.)
 * Esta función las unifica en categorías claras y útiles para los usuarios.
 */
function normalizeCategory(rawCategory, title = '', description = '') {
  const titleLower = title.toLowerCase();
  const fullText = `${rawCategory} ${title} ${description}`.toLowerCase();

  // 1. NOVEDADES — Parches, notas de actualización y correcciones en vivo
  const novedadesKeywords = [
    'notas de la actualización', 'notas de actualización', 'update notes', 'patch notes',
    'correcciones en vivo', 'hotfixes', 'correcciones del', 'notas del parche'
  ];
  if (novedadesKeywords.some(kw => titleLower.includes(kw))) return 'Novedades';

  // 2. QUÉ HACER — Resúmenes semanales
  const queHacerKeywords = [
    'esta semana en wow', 'esta semana en world of warcraft',
    'notas de la semana', 'qué hacer esta semana'
  ];
  if (queHacerKeywords.some(kw => titleLower.includes(kw))) return 'Qué hacer';

  // 3. FOREVER — World of Warcraft: Forever
  const foreverKeywords = [
    'forever', 'cielonato', 'cielonatos', 'shen\'dorei', 'zephras', 'clarofluvial'
  ];
  if (foreverKeywords.some(kw => titleLower.includes(kw))) return 'Forever';

  // 4. RETAIL — Expansión retail actual (Midnight + WoW moderno)
  const midnightKeywords = [
    'midnight', 'vacío', "quel'thalas", 'the war within', 'guerra interior',
    'khaz algar', 'alleria', "xal'atath", 'dornogal'
  ];
  if (midnightKeywords.some(kw => titleLower.includes(kw))) return 'Retail';

  // 5. CLASSIC — Versiones clásicas del juego (prioridad en título)
  const classicKeywords = [
    'classic', 'burning crusade', 'terrallende', 'wotlk', 'rasganorte', 'lich king',
    'cataclismo', 'cataclysm', 'pandaria', 'mop', 'draenor', 'wod', 'legión', 'legion',
    'battle for azeroth', 'bfa', 'shadowlands', 'dragonflight',
    'temporada de descubrimiento', 'aniversario', 'anniversary'
  ];
  if (classicKeywords.some(kw => titleLower.includes(kw))) return 'Classic';

  // 6. HOUSING — Adornos y contenido específico para el hogar
  //    (No incluir 'hogar'/'hogares' en genérico para evitar falsos positivos con expresiones como "un nuevo hogar permanente")
  const housingKeywords = [
    'adorno para los hogares', 'adorno para el hogar', 'adornos para el hogar',
    'adornos para hogares', 'adorno para hogares', 'exteriores para los hogares',
    'housing', 'hacienda de mareasombría', 'vecindario', 'decoración del hogar',
    'catálogo de adornos', 'muebles para el hogar', 'casa del árbol'
  ];
  if (housingKeywords.some(kw => fullText.includes(kw))) return 'Housing';

  // Si en el texto se habla de forever
  if (foreverKeywords.some(kw => fullText.includes(kw))) return 'Forever';

  // 7. PUESTO COMERCIAL — Solo el puesto mensual de Blizzard
  const shopKeywords = [
    'puesto comercial'
  ];
  if (shopKeywords.some(kw => fullText.includes(kw))) return 'Puesto comercial';

  // 8. COMUNIDAD — Eventos, torneos, competiciones
  const communityKeywords = [
    'comunidad', 'community', 'torneo', 'campeonato', 'fanart', 'concurso',
    'podcast', 'entrevista', 'blizzcon', 'arena world championship', 'awc',
    'mythic dungeon international', 'mdi'
  ];
  if (communityKeywords.some(kw => fullText.includes(kw))) return 'Comunidad';

  // Retail en texto general
  if (midnightKeywords.some(kw => fullText.includes(kw))) return 'Retail';
  if (fullText.includes('lunargenta')) return 'Retail';

  // Por defecto: Retail (WoW moderno sin expansión específica)
  return 'Retail';
}

const GEMINI_MODELS = [...new Set([
  process.env.GEMINI_MODEL || "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite"
])];

async function generateWithFallback(prompt) {
  if (!genAI) return null;
  let lastError = null;
  let allRateLimited = true;

  for (const modelName of GEMINI_MODELS) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(prompt, { timeout: 25000 });
      const response = await result.response;
      return response.text();
    } catch (err) {
      lastError = err;
      const msg = err.message || '';
      const isQuota = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('Quota exceeded');
      if (!isQuota) allRateLimited = false;
      console.warn(`  ⚠️ Fallo con ${modelName}: ${msg.slice(0, 140)}`);
    }
  }

  if (allRateLimited && lastError) {
    const quotaErr = new Error(`429: Todos los modelos alcanzaron límite de cuota (${lastError.message})`);
    throw quotaErr;
  }
  throw lastError || new Error("No se pudo generar contenido con ningún modelo Gemini.");
}

async function generateSummaryTitle(title, description) {
  let retries = 3;
  while (retries > 0) {
    try {
      if (!genAI) return null;

      const prompt = `Eres un editor creativo de un portal de World of Warcraft.
      
Basándote en este artículo, escribe un título corto y evocador (máximo 8 palabras) que capture la esencia de la noticia. 
Debe ser dramático, épico o intrigante. No uses comillas. No uses dos puntos. Solo el título.

TÍTULO ORIGINAL: ${title}
DESCRIPCIÓN: ${description.substring(0, 200)}`;

      const rawText = await generateWithFallback(prompt);
      if (!rawText) return null;
      return rawText.trim().replace(/^["']|["']$/g, '');
    } catch (err) {
      if (err.message.includes('429') && retries > 1) {
        console.log(`  ⏳ Límite alcanzado en título, esperando 30s antes de reintentar... (Quedan ${retries - 1} intentos)`);
        await new Promise(r => setTimeout(r, 30000));
        retries--;
        continue;
      }
      console.error(`Error generando summaryTitle para "${title}":`, err.stack || err.message);
      return null;
    }
  }
  return null;
}

async function generateSummary(title, content) {
  let retries = 3;
  while (retries > 0) {
    try {
      if (!genAI) return null;

      console.log(`  🤖 Generando resumen IA para: "${title}"...`);
      const cleanContent = content.replace(/<[^>]*>?/gm, '').substring(0, 5000);

      const prompt = `Actúa como un redactor experto en World of Warcraft para el sitio web WOWGamerES. 
      Tu tarea es resumir la noticia de forma atractiva, profesional y única.
      
      TÍTULO: ${title}
      CONTENIDO: ${cleanContent}
      
      Instrucciones:
      1. Escribe 2 párrafos cortos.
      2. Usa un tono cercano para la comunidad pero profesional.
      3. Ve directo al grano.
      4. Escribe en Español de España.`;

      const summary = await generateWithFallback(prompt);
      if (!summary) return null;
      console.log(`  ✅ Resumen generado con éxito (${summary.length} caracteres).`);
      return summary;
    } catch (err) {
      if (err.message.includes('429') && retries > 1) {
        console.log(`  ⏳ Límite alcanzado en resumen, esperando 30s antes de reintentar... (Quedan ${retries - 1} intentos)`);
        await new Promise(r => setTimeout(r, 30000));
        retries--;
        continue;
      }
      console.error(`  ❌ Error de IA en "${title}":`, err.message);
      return null;
    }
  }
  return null;
}

async function fetchNews() {
  const retries = 3;
  const delay = 5000;

  for (let i = 0; i < retries; i++) {
    try {
      console.log(`Fetching news from Blizzard (attempt ${i + 1}/${retries})...`);
      // Añadimos un timestamp para evitar cache de red/CDN
      const url = `https://worldofwarcraft.blizzard.com/es-es/news?t=${Date.now()}`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
          'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        }
      });

      console.log(`Blizzard response status: ${response.status} ${response.statusText}`);

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'No error body');
        console.error('Error response body snippet:', errorText.substring(0, 200));
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const html = await response.text();

      // Buscamos el marcador de forma más flexible
      let startMarker = 'model = ';
      let startIndex = html.indexOf(startMarker);

      if (startIndex === -1) {
        // Reintento con otra variante común
        startMarker = 'window.model = ';
        startIndex = html.indexOf(startMarker);
      }

      if (startIndex === -1) {
        console.error('HTML Snippet (first 500 chars):', html.substring(0, 500));
        throw new Error('Could not find news model marker (model = or window.model =) in HTML');
      }

      const jsonStart = startIndex + startMarker.length;

      // Extraemos el JSON buscando el balance de llaves { }
      // Esto es mucho más robusto que Regex o búsqueda de };
      let jsonText = '';
      let braceCount = 0;
      let started = false;
      let inString = false;
      let escape = false;

      for (let j = jsonStart; j < html.length; j++) {
        const char = html[j];
        jsonText += char;

        if (escape) {
          escape = false;
          continue;
        }

        if (char === '\\') {
          escape = true;
          continue;
        }

        if (char === '"') {
          inString = !inString;
          continue;
        }

        if (!inString) {
          if (char === '{') {
            braceCount++;
            started = true;
          } else if (char === '}') {
            braceCount--;
          }

          if (started && braceCount === 0) {
            break;
          }
        }
      }

      if (!jsonText || braceCount !== 0) {
        throw new Error('Failed to extract balanced JSON from HTML');
      }

      try {
        const model = JSON.parse(jsonText);
        if (!model.blogList || !model.blogList.blogs) {
          console.error('Model keys found:', Object.keys(model));
          if (model.blogList) console.error('blogList keys found:', Object.keys(model.blogList));
          throw new Error('News blogs not found in model structure');
        }

        console.log(`Successfully fetched ${model.blogList.blogs.length} blogs from Blizzard.`);
        return model.blogList.blogs;
      } catch (e) {
        console.error('JSON parse failed. Text length:', jsonText.length);
        console.error('JSON Snippet:', jsonText.substring(0, 150), '...');
        throw new Error(`Failed to parse news JSON: ${e.message}`);
      }
    } catch (err) {
      console.error(`Attempt ${i + 1} failed:`, err.message);
      if (i < retries - 1) {
        console.log(`Waiting ${delay / 1000}s before retrying...`);
        await new Promise(r => setTimeout(r, delay));
      } else {
        throw err;
      }
    }
  }
}

async function main() {
  console.log(`AI Summary Status: ${genAI ? 'ENABLED' : 'DISABLED (Missing GEMINI_API_KEY)'}`);
  try {
    const rawBlogs = await fetchNews();
    const dataDir = path.resolve('src/content/news');
    const dataPath = path.join(dataDir, 'latest.json');

    // Cargar historial existente
    let existingNews = [];
    if (fs.existsSync(dataPath)) {
      try {
        existingNews = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
        console.log(`Cargadas ${existingNews.length} noticias previas.`);
      } catch (e) {
        console.error("Error al leer noticias existentes, se reseteará el archivo.");
      }
    }

    // Re-normalizar categorías y slugs del historial existente también
    existingNews = existingNews.map(item => ({
      ...item,
      category: normalizeCategory(item.category || '', item.title || '', item.description || ''),
      slug: slugify(item.slug || item.title || item.id?.toString() || '')
    }));

    const fetchedNews = [];

    // Limitamos el procesamiento a las 5 noticias más recientes para ahorrar cuota
    const blogsToProcess = rawBlogs.slice(0, 5);
    let quotaExceeded = false;

    for (const blog of blogsToProcess) {
      if (quotaExceeded) {
        console.log(`  ⏩ Saltando "${blog.title}" porque se ha alcanzado el límite de cuota.`);
        // Añadimos la noticia sin resumen para procesarla en la siguiente ejecución
        const newsItem = {
          id: blog.id,
          title: blog.title || '',
          slug: slugify(blog.slug || blog.title || (blog.id ? blog.id.toString() : 'news')),
          description: blog.description || blog.subtitle || '',
          content: (blog.content || '').replace(/src="\//g, 'src="https://worldofwarcraft.blizzard.com/'),
          url: blog.url.startsWith('/') ? `https://worldofwarcraft.blizzard.com${blog.url}` : blog.url,
          image: blog.thumb?.url || blog.image?.url || blog.image || '',
          date: blog.published || blog.publish_at || blog.created_at || new Date().toISOString(),
          category: normalizeCategory(blog.category?.name || blog.category || 'WoW', blog.title || '', blog.description || ''),
          summary: null,
          summaryTitle: null
        };
        if (newsItem.image.startsWith('//')) newsItem.image = `https:${newsItem.image}`;
        fetchedNews.push(newsItem);
        continue;
      }

      // Mirar si ya tenemos esta noticia para no pedir resumen a la IA otra vez
      const existing = existingNews.find(n => n.id === blog.id);

      let imageUrl = blog.thumb?.url || blog.image?.url || blog.image || '';
      if (imageUrl.startsWith('//')) imageUrl = `https:${imageUrl}`;

      // Extraer categoría raw y normalizarla
      let rawCategory = blog.category || 'WoW';
      if (typeof rawCategory === 'object' && rawCategory !== null) rawCategory = rawCategory.name || 'WoW';

      const title = blog.title || '';
      const description = blog.description || blog.subtitle || '';
      const category = normalizeCategory(rawCategory, title, description);

      let bodyContent = blog.content || '';
      bodyContent = bodyContent.replace(/src="\//g, 'src="https://worldofwarcraft.blizzard.com/');

      const newsItem = {
        id: blog.id,
        title,
        slug: slugify(blog.slug || blog.title || (blog.id ? blog.id.toString() : 'news')),
        description,
        content: bodyContent,
        url: blog.url.startsWith('/') ? `https://worldofwarcraft.blizzard.com${blog.url}` : blog.url,
        image: imageUrl,
        date: blog.published || blog.publish_at || blog.created_at || new Date().toISOString(),
        category,
        summary: existing?.summary || null,
        summaryTitle: existing?.summaryTitle || null
      };

      // SOLO pedimos resumen si NO lo tenemos ya
      if (!newsItem.summary && genAI) {
        const generatedSummary = await generateSummary(newsItem.title, newsItem.content || newsItem.description);
        if (generatedSummary) {
          newsItem.summary = generatedSummary;
        } else {
          // Si generateSummary devuelve null (posible 429), marcamos para parar
          quotaExceeded = true;
        }
      }

      if (!newsItem.summaryTitle && genAI && !quotaExceeded) {
        const generatedTitle = await generateSummaryTitle(newsItem.title, newsItem.description);
        if (generatedTitle) {
          newsItem.summaryTitle = generatedTitle;
          console.log(`  📌 Título generado: "${newsItem.summaryTitle}"`);
          // Pausa obligatoria para respetar el Plan Gratuito (evita picos de consumo)
          await new Promise(resolve => setTimeout(resolve, 15000));
        } else {
          quotaExceeded = true;
        }
      }

      fetchedNews.push(newsItem);
    }

    // Combinar nuevas noticias con el historial
    const allNewsMap = new Map();

    // Mantenemos lo que ya teníamos (con categorías normalizadas)
    existingNews.forEach(item => allNewsMap.set(item.id, item));

    // Añadimos lo nuevo (sobrescribe si hay actualización de Blizzard)
    fetchedNews.forEach(item => allNewsMap.set(item.id, item));

    const finalNews = Array.from(allNewsMap.values())
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(dataPath, JSON.stringify(finalNews, null, 2));

    console.log(`✅ ¡Historial acumulado! Total de noticias en archivo: ${finalNews.length}`);
    console.log(`📂 Categorías usadas: ${[...new Set(finalNews.map(n => n.category))].join(', ')}`);
    if (!genAI) console.log('NOTA: No se generaron nuevos resúmenes (falta GEMINI_API_KEY).');

  } catch (err) {
    console.error('Fallo en la sincronización:', err);
    if (process.env.GITHUB_ACTIONS === 'true') {
      console.warn(`::warning::Fallo en la sincronización de noticias WoW (se reintentará en la próxima ejecución programada): ${err.message}`);
      process.exit(0);
    } else {
      process.exit(1);
    }
  }
}

main();
