import axios from 'axios';
import { getRedisClient } from './redis';

// Scripture API configuration
// Prefer environment variable to allow switching providers/versions.
// Example: https://rest.api.bible/v1
const SCRIPTURE_API_BASE = (process.env.BIBLE_API_BASE || 'https://rest.api.bible/v1').replace(/\/$/, '');
const API_KEY = process.env.BIBLE_API_KEY || '';

// Cache TTL - 90 days (Bible content rarely changes)
const BIBLE_CACHE_TTL = 60 * 60 * 24 * 90;

// Static fallback map for common versions (used only if dynamic lookup fails)
const BIBLE_ID_MAP: Record<string, string> = {
  'BSB': 'bba9f40183526463-01', // Berean Standard Bible
  'KJV': 'de4e12af7f28f599-01', // King James Version
  'WEB': '9879dbb7cfe39e4d-01', // World English Bible
  'LSV': '01b29f4b342acc35-01', // Literal Standard Version
  'ASV': '06125adad2d5898a-01', // American Standard Version
  'EMT': '55ec700d9e0d77ea-01', // English Majority Text Version
};

export interface BibleBook {
  id: string;
  name: string;
  abbreviation: string;
}

export interface BibleChapter {
  id: string;
  number: string;
  reference: string;
}

export interface BibleChapterContent {
  id: string;
  reference: string;
  content: string;
  verseCount: number;
}

async function fetchScriptureAPI(endpoint: string) {
  const url = `${SCRIPTURE_API_BASE}${endpoint}`;

  try {
    const response = await axios.get(url, {
      headers: {
        'api-key': API_KEY,
      },
    });
    return response.data;
  } catch (error) {
    console.error('Scripture API error:', error instanceof Error ? error.message : String(error));
    if (axios.isAxiosError(error)) {
      throw new Error(`Scripture API error: ${error.response?.status} ${error.response?.statusText || error.message}`);
    }
    throw error;
  }
}

async function resolveBibleId(version: string): Promise<string> {
  const redis = getRedisClient();
  const code = (version || 'BSB').toUpperCase();
  const cacheKey = `bible:versionId:${code}`;
  try {
    const cached = await redis.get(cacheKey);
    if (cached) return cached;
  } catch (e) {
    // cache read failure – continue
  }

  // Try dynamic versions list
  try {
    const list = await getAvailableVersions();
    const match = list.find(v => v.abbreviation.toUpperCase() === code);
    if (match && (match as any).id) {
      const id = (match as any).id as string;
      try { await redis.setex(cacheKey, 60 * 60 * 24, id); } catch {}
      return id;
    }
  } catch (e) {
    // ignore and fall back
  }

  // Fall back to hardcoded map
  return BIBLE_ID_MAP[code] || BIBLE_ID_MAP['BSB'];
}

function transformScriptureAPIContent(htmlContent: string): string {
  return htmlContent
    // Keep their clean HTML, just convert verse numbers to superscript unicode
    .replace(/<span[^>]*class="v"[^>]*data-number="(\d+)"[^>]*>\d+<\/span>/g, (_, num: string) => {
      const superscriptMap: Record<string, string> = {
        '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
        '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹'
      };
      return num.split('').map((digit: string) => superscriptMap[digit] || digit).join('');
    })
    .replace(/<span[^>]*data-number="(\d+)"[^>]*class="v"[^>]*>\d+<\/span>/g, (_, num: string) => {
      const superscriptMap: Record<string, string> = {
        '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
        '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹'
      };
      return num.split('').map((digit: string) => superscriptMap[digit] || digit).join('');
    })
    // Remove verse ID spans but keep the content
    .replace(/<span[^>]*id="[^"]*"[^>]*>(.*?)<\/span>/g, '$1')
    .trim();
}

export async function getAvailableVersions(): Promise<{ id?: string; abbreviation: string; name: string; isDefault?: boolean }[]> {
  const redis = getRedisClient();
  const cacheKey = 'bible:versions:list';
  try {
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch {}

  try {
    const data = await fetchScriptureAPI('/bibles');
    const items: { id?: string; abbreviation: string; name: string; isDefault?: boolean }[] = (data?.data || []).map((b: any) => ({
      id: String(b.id || ''),
      abbreviation: String(b.abbreviationLocal || b.abbreviation || b.id || '').toUpperCase(),
      name: String(b.name || b.description || ''),
    }));

    // Mark BSB as default if present, else first item
    const hasBSB = items.find(v => v.abbreviation === 'BSB');
    if (hasBSB) hasBSB.isDefault = true;
    else if (items.length > 0) items[0].isDefault = true;

    try { await redis.setex(cacheKey, 60 * 60 * 24, JSON.stringify(items)); } catch {}
    // Also cache id lookup for quick resolution
    try {
      for (const v of items) {
        if (v.id && v.abbreviation) {
          await redis.setex(`bible:versionId:${v.abbreviation}`, 60 * 60 * 24, v.id);
        }
      }
    } catch {}

    return items;
  } catch (e) {
    // Fallback to the static list if API call fails
    return [
      { abbreviation: 'BSB', name: 'Berean Standard Bible', isDefault: true },
      { abbreviation: 'KJV', name: 'King James Version' },
      { abbreviation: 'WEB', name: 'World English Bible' },
      { abbreviation: 'LSV', name: 'Literal Standard Version' },
      { abbreviation: 'ASV', name: 'American Standard Version' },
      { abbreviation: 'EMT', name: 'English Majority Text' },
    ];
  }
}

export async function getBibleBooks(version: string = 'BSB'): Promise<BibleBook[]> {
  const redis = getRedisClient();
  const cacheKey = `bible:books:${version}`;

  // Try to get from cache first
  try {
    const cached = await redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (error) {
    console.error('Redis cache read error for books:', error);
    // Continue to API call if cache fails
  }

  // Fetch from API
  const bibleId = await resolveBibleId(version);

  try {
    const data = await fetchScriptureAPI(`/bibles/${bibleId}/books`);

    const books = data.data.map((book: any) => ({
      id: book.id,
      name: book.name,
      abbreviation: book.abbreviation,
    }));

    // Cache the result
    try {
      await redis.setex(cacheKey, BIBLE_CACHE_TTL, JSON.stringify(books));
    } catch (error) {
      console.error('Redis cache write error for books:', error);
      // Don't fail the request if cache write fails
    }

    return books;
  } catch (error) {
    // If the translation is not available, fall back to BSB
    if (version !== 'BSB') {
      console.warn(`Books not found for ${version}, falling back to BSB`);
      return getBibleBooks('BSB');
    }
    // If BSB also fails, propagate the error
    throw error;
  }
}

export async function getBookChapters(bookId: string, version: string = 'BSB'): Promise<BibleChapter[]> {
  const redis = getRedisClient();
  const cacheKey = `bible:chapters:${version}:${bookId}`;

  // Try to get from cache first
  try {
    const cached = await redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (error) {
    console.error('Redis cache read error for chapters:', error);
    // Continue to API call if cache fails
  }

  // Fetch from API
  const bibleId = await resolveBibleId(version);

  try {
    const data = await fetchScriptureAPI(`/bibles/${bibleId}/books/${bookId}/chapters`);

    const chapters = data.data
      .filter((chapter: any) => chapter.number !== 'intro') // Skip intro chapters
      .map((chapter: any) => ({
        id: chapter.id,
        number: chapter.number,
        reference: chapter.reference,
      }));

    // Cache the result
    try {
      await redis.setex(cacheKey, BIBLE_CACHE_TTL, JSON.stringify(chapters));
    } catch (error) {
      console.error('Redis cache write error for chapters:', error);
      // Don't fail the request if cache write fails
    }

    return chapters;
  } catch (error) {
    // If the book/chapters don't exist in the requested translation, fall back to BSB
    if (version !== 'BSB') {
      console.warn(`Chapters for ${bookId} not found in ${version}, falling back to BSB`);
      return getBookChapters(bookId, 'BSB');
    }
    // If BSB also fails, propagate the error
    throw error;
  }
}

export async function getChapterContent(chapterId: string, version: string = 'BSB'): Promise<BibleChapterContent> {
  const redis = getRedisClient();
  const cacheKey = `bible:content:${version}:${chapterId}`;

  // Try to get from cache first
  try {
    const cached = await redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (error) {
    console.error('Redis cache read error for content:', error);
    // Continue to API call if cache fails
  }

  // Fetch from API
  const bibleId = await resolveBibleId(version);

  // Fetch with HTML content and formatting options
  const params = new URLSearchParams({
    'content-type': 'html',
    'include-notes': 'false',
    'include-titles': 'true',
    'include-chapter-numbers': 'false',
    'include-verse-numbers': 'true',
    'include-verse-spans': 'false',
  });

  try {
    const data = await fetchScriptureAPI(`/bibles/${bibleId}/chapters/${chapterId}?${params}`);
    const chapter = data.data;

    // Transform scripture.api.bible HTML to our format
    const transformedContent = transformScriptureAPIContent(chapter.content);

    const result = {
      id: chapter.id,
      reference: chapter.reference,
      content: transformedContent,
      verseCount: chapter.verseCount || 0,
    };

    // Cache the result
    try {
      await redis.setex(cacheKey, BIBLE_CACHE_TTL, JSON.stringify(result));
    } catch (error) {
      console.error('Redis cache write error for content:', error);
      // Don't fail the request if cache write fails
    }

    return result;
  } catch (error) {
    // If the chapter doesn't exist in the requested translation (outlier case),
    // fall back to BSB (default translation)
    if (version !== 'BSB') {
      console.warn(`Chapter ${chapterId} not found in ${version}, falling back to BSB`);
      return getChapterContent(chapterId, 'BSB');
    }
    // If BSB also fails, propagate the error
    throw error;
  }
}
