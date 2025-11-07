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
// NOTE: If you have a Pro Plan API key, NLT and NKJV may take time to activate after payment
// The system uses dynamic lookup first, so these versions will be found automatically once available
// Run: node scripts/fetch-bible-version-ids.js to get current IDs from your API
const BIBLE_ID_MAP: Record<string, string> = {
  // Available versions (confirmed in API):
  'KJV': 'de4e12af7f28f599-01', // King James Version
  'WEB': '9879dbb7cfe39e4d-04', // World English Bible (using latest version -04)
  'ASV': '06125adad2d5898a-01', // American Standard Version
  // Pro Plan versions (will be found via dynamic lookup once API access is activated):
  'BSB': 'bba9f40183526463-01', // Berean Standard Bible - Will be found dynamically when available
  'LSV': '01b29f4b342acc35-01', // Literal Standard Version - Will be found dynamically when available
  'EMT': '55ec700d9e0d77ea-01', // English Majority Text Version - Will be found dynamically when available
  'NLT': 'de4e12af7f28f599-01', // New Living Translation - Will be found dynamically when Pro Plan activates (fallback to KJV until then)
  'NKJV': 'de4e12af7f28f599-01', // New King James Version - Will be found dynamically when Pro Plan activates (fallback to KJV until then)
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

  // Try dynamic versions list (this will find versions even if not in BIBLE_ID_MAP)
  // Check both abbreviation and abbreviationLocal fields for matching
  try {
    const list = await getAvailableVersions();
    const match = list.find(v => {
      const abbrev = v.abbreviation.toUpperCase();
      const abbrevLocal = (v as any)._abbreviationLocal?.toUpperCase() || '';
      const abbrevFull = (v as any)._abbreviation?.toUpperCase() || '';
      return abbrev === code || abbrevLocal === code || abbrevFull === code || abbrevFull.includes(code);
    });
    if (match && (match as any).id) {
      const id = (match as any).id as string;
      try { await redis.setex(cacheKey, 60 * 60 * 24, id); } catch {}
      return id;
    }
  } catch (e) {
    // ignore and fall back
  }

  // Fall back to hardcoded map
  // If version not found, try BSB, then KJV, then WEB as ultimate fallback
  if (BIBLE_ID_MAP[code] && !BIBLE_ID_MAP[code].includes('NOT_AVAILABLE')) {
    return BIBLE_ID_MAP[code];
  }
  // If BSB not available, fall back to KJV, then WEB
  if (BIBLE_ID_MAP['BSB'] && !BIBLE_ID_MAP['BSB'].includes('NOT_AVAILABLE')) {
    return BIBLE_ID_MAP['BSB'];
  }
  if (BIBLE_ID_MAP['KJV']) {
    return BIBLE_ID_MAP['KJV'];
  }
  return BIBLE_ID_MAP['WEB'] || 'de4e12af7f28f599-01'; // Ultimate fallback to KJV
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
    
    // Approved versions for evangelical/non-denom Christians
    // Only include mainstream Protestant/evangelical translations
    const approvedAbbreviations = ['BSB', 'KJV', 'WEB', 'LSV', 'ASV', 'EMT', 'NLT', 'NKJV', 'NASB', 'AMP', 'CSB', 'NIV', 'ESV', 'NRSV'];
    
    const items: { id?: string; abbreviation: string; name: string; isDefault?: boolean }[] = (data?.data || [])
      .filter((b: any) => {
        // Filter to only approved evangelical/Protestant versions
        const abbrevLocal = String(b.abbreviationLocal || '').toUpperCase();
        const abbrev = String(b.abbreviation || '').toUpperCase();
        const name = String(b.name || b.description || '').toLowerCase();
        
        // Check if abbreviation matches approved list
        if (approvedAbbreviations.includes(abbrevLocal) || approvedAbbreviations.includes(abbrev)) {
          return true;
        }
        
        // Also check by name patterns for versions that might have different abbreviations
        const approvedNamePatterns = [
          'berean standard',
          'king james',
          'world english',
          'literal standard',
          'american standard',
          'majority text',
          'new living',
          'new king james',
          'new american standard',
          'amplified',
          'christian standard',
          'new international',
          'english standard',
          'new revised standard'
        ];
        
        return approvedNamePatterns.some(pattern => name.includes(pattern));
      })
      .map((b: any) => {
        // Prefer abbreviationLocal (cleaner, e.g. "BSB") over abbreviation (may have language prefix, e.g. "ENGBSB")
        // But also check both for matching
        const abbrevLocal = String(b.abbreviationLocal || '').toUpperCase();
        const abbrev = String(b.abbreviation || '').toUpperCase();
        // Use the cleaner abbreviation (without language prefix) if available
        const finalAbbrev = abbrevLocal || abbrev || String(b.id || '').toUpperCase();
        
        return {
          id: String(b.id || ''),
          abbreviation: finalAbbrev,
          name: String(b.name || b.description || ''),
          // Store both for matching purposes
          _abbreviationLocal: abbrevLocal,
          _abbreviation: abbrev,
        };
      });

    // Mark BSB as default if present (check both abbreviation and abbreviationLocal)
    const hasBSB = items.find(v => 
      v.abbreviation === 'BSB' || 
      (v as any)._abbreviationLocal === 'BSB' || 
      (v as any)._abbreviation === 'BSB' ||
      (v as any)._abbreviation?.includes('BSB')
    );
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
    // Only evangelical/Protestant versions appropriate for non-denom Christians
    // NOTE: BSB, LSV, EMT, NLT, NKJV may not be available in all API instances
    return [
      { abbreviation: 'BSB', name: 'Berean Standard Bible', isDefault: true },
      { abbreviation: 'KJV', name: 'King James Version' },
      { abbreviation: 'WEB', name: 'World English Bible' },
      { abbreviation: 'ASV', name: 'American Standard Version' },
      { abbreviation: 'LSV', name: 'Literal Standard Version' },
      { abbreviation: 'EMT', name: 'English Majority Text' },
      { abbreviation: 'NLT', name: 'New Living Translation' },
      { abbreviation: 'NKJV', name: 'New King James Version' },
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
