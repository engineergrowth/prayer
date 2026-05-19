import axios from 'axios';
import { getRedisClient } from './redis';
import { BibleAPIError, isBibleAPIError } from './bible-error-handler';

// Scripture API configuration
// Prefer environment variable to allow switching providers/versions.
// Example: https://rest.api.bible/v1
const SCRIPTURE_API_BASE = (process.env.BIBLE_API_BASE || 'https://rest.api.bible/v1').replace(/\/$/, '');
const API_KEY = process.env.BIBLE_API_KEY || '';

// Cache TTL - 30 days (Scripture API limits cache to 30 days)
const BIBLE_CACHE_TTL = 60 * 60 * 24 * 30;

// Static fallback map for common versions (used only if dynamic lookup fails)
// NOTE: If you have a Pro Plan API key, NLT and NKJV may take time to activate after payment
// The system uses dynamic lookup first, so these versions will be found automatically once available
// Run: node scripts/fetch-bible-version-ids.js to get current IDs from your API
const BIBLE_ID_MAP: Record<string, string> = {
  // Available versions - availability depends on your API plan:
  'BSB': 'bba9f40183526463-01', // Berean Standard Bible
  'KJV': 'de4e12af7f28f599-02', // King James Version (using latest -02)
  'NKJV': '63097d2a0a2f7db3-01', // New King James Version
  'WEB': '9879dbb7cfe39e4d-04', // World English Bible (using latest version -04)
  'ASV': '06125adad2d5898a-01', // American Standard Version
  'NLT': 'd6e14a625393b4da-01', // New Living Translation
  'NASB1995': 'b8ee27bcd1cae43a-01', // New American Standard Bible 1995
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
    console.error('[Bible API] Error fetching:', endpoint, error instanceof Error ? error.message : String(error));

    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const statusText = error.response?.statusText;

      // Subscription/auth errors
      if (status === 401 || status === 403) {
        throw new BibleAPIError(
          `Bible API subscription issue (${status}): ${statusText || 'Unauthorized'}`,
          status
        );
      }

      // Service unavailable
      if (status === 503 || status === 500) {
        throw new BibleAPIError(
          `Bible API temporarily unavailable (${status})`,
          503
        );
      }

      // Other API errors
      throw new BibleAPIError(
        `Bible API error (${status}): ${statusText || error.message}`,
        status || 503
      );
    }

    // Network errors
    throw new BibleAPIError('Unable to connect to Bible API', 503);
  }
}

async function resolveBibleId(version: string): Promise<string> {
  const redis = getRedisClient();
  const code = (version || 'NLT').toUpperCase();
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
  // If version not found, try NLT, then KJV, then WEB as ultimate fallback
  if (BIBLE_ID_MAP[code] && !BIBLE_ID_MAP[code].includes('NOT_AVAILABLE')) {
    return BIBLE_ID_MAP[code];
  }
  // If NLT not available, fall back to KJV, then WEB
  if (BIBLE_ID_MAP['NLT'] && !BIBLE_ID_MAP['NLT'].includes('NOT_AVAILABLE')) {
    return BIBLE_ID_MAP['NLT'];
  }
  if (BIBLE_ID_MAP['KJV']) {
    return BIBLE_ID_MAP['KJV'];
  }
  return BIBLE_ID_MAP['WEB'] || '9879dbb7cfe39e4d-04'; // Ultimate fallback to WEB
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

export async function getAvailableVersions(): Promise<{ id?: string; abbreviation: string; name: string; description?: string; isDefault?: boolean }[]> {
  const redis = getRedisClient();
  const cacheKey = 'bible:versions:list:v7'; // v7 - added NKJV support
  try {
    const cached = await redis.get(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch {}

  try {
    const data = await fetchScriptureAPI('/bibles');

    // Log what we got from the API for debugging
    console.log(`[Bible Versions] API returned ${data?.data?.length || 0} total versions`);

    // WHITELIST: Only these exact version IDs are approved for evangelical/non-denom Christians
    const approvedVersionIds = new Set([
      'bba9f40183526463-01', // Berean Standard Bible (BSB) - may not be available with all API plans
      'de4e12af7f28f599-02', // King James Version (KJV) - latest
      'de4e12af7f28f599-01', // King James Version (KJV) - backup
      '63097d2a0a2f7db3-01', // New King James Version (NKJV)
      '9879dbb7cfe39e4d-04', // World English Bible (WEB) - latest
      '9879dbb7cfe39e4d-03', // World English Bible (WEB) - backup
      '9879dbb7cfe39e4d-02', // World English Bible (WEB) - backup
      '9879dbb7cfe39e4d-01', // World English Bible (WEB) - backup
      '06125adad2d5898a-01', // American Standard Version (ASV)
      'd6e14a625393b4da-01', // New Living Translation (NLT)
      'b8ee27bcd1cae43a-01', // New American Standard Bible 1995 (NASB1995)
    ]);
    // Also allow by abbreviation for versions with rotating IDs (e.g., NASB1995/NASB2020)
    const approvedAbbreviations = new Set<string>([
      'BSB', 'KJV', 'NKJV', 'WEB', 'ASV', 'NLT', 'NASB1995', 'NASB95'
    ]);

    // User-friendly descriptions for each Bible version
    // We validate availability against the API but provide clean, consistent naming
    const versionInfo: Record<string, { abbreviation: string; name: string; description: string }> = {
      'bba9f40183526463-01': {
        abbreviation: 'BSB',
        name: 'Berean Standard Bible',
        description: 'Modern literal translation drawing from the best available manuscripts',
      },
      'de4e12af7f28f599-02': {
        abbreviation: 'KJV',
        name: 'King James Version',
        description: 'Classic 1611 translation with traditional language and enduring literary beauty',
      },
      'de4e12af7f28f599-01': {
        abbreviation: 'KJV',
        name: 'King James Version',
        description: 'Classic 1611 translation with traditional language and enduring literary beauty',
      },
      '63097d2a0a2f7db3-01': {
        abbreviation: 'NKJV',
        name: 'New King James Version',
        description: 'Modern update of the KJV maintaining majestic style with contemporary clarity',
      },
      '9879dbb7cfe39e4d-04': {
        abbreviation: 'WEB',
        name: 'World English Bible',
        description: 'Modern public domain translation based on the American Standard Version',
      },
      '9879dbb7cfe39e4d-03': {
        abbreviation: 'WEB',
        name: 'World English Bible',
        description: 'Modern public domain translation based on the American Standard Version',
      },
      '9879dbb7cfe39e4d-02': {
        abbreviation: 'WEB',
        name: 'World English Bible',
        description: 'Modern public domain translation based on the American Standard Version',
      },
      '9879dbb7cfe39e4d-01': {
        abbreviation: 'WEB',
        name: 'World English Bible',
        description: 'Modern public domain translation based on the American Standard Version',
      },
      '06125adad2d5898a-01': {
        abbreviation: 'ASV',
        name: 'American Standard Version',
        description: 'Scholarly 1901 translation known for accuracy and formal equivalence',
      },
      'd6e14a625393b4da-01': {
        abbreviation: 'NLT',
        name: 'New Living Translation',
        description: 'Contemporary English translation balancing accuracy with natural readability',
      },
      'b8ee27bcd1cae43a-01': {
        abbreviation: 'NASB1995',
        name: 'New American Standard Bible',
        description: 'Highly literal 1995 translation preferred for in-depth Bible study',
      },
    };

    // Map IDs to abbreviations for quick lookup
    const idToAbbreviation: Record<string, string> = Object.fromEntries(
      Object.entries(versionInfo).map(([id, info]) => [id, info.abbreviation])
    );

    const items: { id?: string; abbreviation: string; name: string; isDefault?: boolean }[] = (data?.data || [])
      .filter((b: any) => {
        // Only include versions in our whitelist by ID OR by known abbreviation
        const id = String(b.id || '');
        const abbr = String(b.abbreviationLocal || b.abbreviation || '').toUpperCase();
        const nameStr = String(b.name || b.description || '').toUpperCase();
        // Only include NASB if it is specifically the 1995 edition
        if (abbr.startsWith('NASB')) {
          const is95 = abbr === 'NASB1995' || abbr === 'NASB95' || nameStr.includes('1995');
          if (!is95) return false;
        }
        return approvedVersionIds.has(id) || approvedAbbreviations.has(abbr);
      })
      .map((b: any) => {
        const id = String(b.id || '');
        const abbrRaw = String(b.abbreviationLocal || b.abbreviation || '').toUpperCase();
        const nameStr = String(b.name || b.description || '');

        // Use our clean version info if we have it, otherwise normalize from API
        if (versionInfo[id]) {
          return {
            id: id,
            abbreviation: versionInfo[id].abbreviation,
            name: versionInfo[id].name,
            description: versionInfo[id].description,
          };
        }

        // Fallback: Normalize NASB variants for versions not in our hardcoded list
        const abbr = abbrRaw.startsWith('NASB') && nameStr.toUpperCase().includes('1995')
          ? 'NASB1995'
          : (idToAbbreviation[id] || abbrRaw || 'UNKNOWN');
        return {
          id: id,
          abbreviation: abbr,
          name: String(b.name || b.description || ''),
        };
      });

    // DEDUPLICATE by abbreviation (keep the latest version ID, which is higher -0X number)
    const deduped = new Map<string, any>();
    for (const item of items) {
      const existing = deduped.get(item.abbreviation);
      if (!existing) {
        deduped.set(item.abbreviation, item);
      } else {
        // Keep the one with the higher version number (e.g., -04 > -01)
        const existingVer = existing.id?.match(/-(\d+)$/)?.[1] || '0';
        const currentVer = item.id?.match(/-(\d+)$/)?.[1] || '0';
        if (parseInt(currentVer) > parseInt(existingVer)) {
          deduped.set(item.abbreviation, item);
        }
      }
    }

    const uniqueItems = Array.from(deduped.values());

    // Log what versions we found after filtering
    console.log(`[Bible Versions] After filtering: found ${uniqueItems.length} approved versions:`,
      uniqueItems.map(v => v.abbreviation).join(', '));

    // Mark NLT as default if present, otherwise BSB, otherwise first item
    const hasNLT = uniqueItems.find(v =>
      v.abbreviation === 'NLT' ||
      (v as any)._abbreviationLocal === 'NLT' ||
      (v as any)._abbreviation === 'NLT' ||
      (v as any)._abbreviation?.includes('NLT')
    );
    const hasBSB = uniqueItems.find(v => v.abbreviation === 'BSB');
    if (hasNLT) hasNLT.isDefault = true;
    else if (hasBSB) hasBSB.isDefault = true;
    else if (uniqueItems.length > 0) uniqueItems[0].isDefault = true;

    try { await redis.setex(cacheKey, 60 * 60 * 24, JSON.stringify(uniqueItems)); } catch {}
    // Also cache id lookup for quick resolution
    try {
      for (const v of uniqueItems) {
        if (v.id && v.abbreviation) {
          await redis.setex(`bible:versionId:${v.abbreviation}`, 60 * 60 * 24, v.id);
        }
      }
    } catch {}

    return uniqueItems;
  } catch (e) {
    // Fallback to the static list if API call fails
    // Only evangelical/Protestant versions appropriate for non-denom Christians
    console.error('[Bible Versions] API call failed, using fallback list:', e);
    return [
      {
        abbreviation: 'NLT',
        name: 'New Living Translation',
        description: 'Contemporary English translation balancing accuracy with natural readability',
        isDefault: true
      },
      {
        abbreviation: 'BSB',
        name: 'Berean Standard Bible',
        description: 'Modern literal translation drawing from the best available manuscripts'
      },
      {
        abbreviation: 'NASB1995',
        name: 'New American Standard Bible',
        description: 'Highly literal 1995 translation preferred for in-depth Bible study'
      },
      {
        abbreviation: 'KJV',
        name: 'King James Version',
        description: 'Classic 1611 translation with traditional language and enduring literary beauty'
      },
      {
        abbreviation: 'NKJV',
        name: 'New King James Version',
        description: 'Modern update of the KJV maintaining majestic style with contemporary clarity'
      },
      {
        abbreviation: 'WEB',
        name: 'World English Bible',
        description: 'Modern public domain translation based on the American Standard Version'
      },
      {
        abbreviation: 'ASV',
        name: 'American Standard Version',
        description: 'Scholarly 1901 translation known for accuracy and formal equivalence'
      },
    ];
  }
}

export async function getBibleBooks(version: string = 'NLT'): Promise<BibleBook[]> {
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
    // If the translation is not available, fall back to NLT
    if (version !== 'NLT') {
      console.warn(`Books not found for ${version}, falling back to NLT`);
      return getBibleBooks('NLT');
    }
    // If NLT also fails, propagate the error
    throw error;
  }
}

export async function getBookChapters(bookId: string, version: string = 'NLT'): Promise<BibleChapter[]> {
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
    // If the book/chapters don't exist in the requested translation, fall back to NLT
    if (version !== 'NLT') {
      console.warn(`Chapters for ${bookId} not found in ${version}, falling back to NLT`);
      return getBookChapters(bookId, 'NLT');
    }
    // If NLT also fails, propagate the error
    throw error;
  }
}

export async function getChapterContent(chapterId: string, version: string = 'NLT'): Promise<BibleChapterContent> {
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
    // fall back to NLT (default translation)
    if (version !== 'NLT') {
      console.warn(`Chapter ${chapterId} not found in ${version}, falling back to NLT`);
      return getChapterContent(chapterId, 'NLT');
    }
    // If NLT also fails, propagate the error
    throw error;
  }
}

/**
 * Get verse text for a specific verse reference
 * Example: "John 3:16" -> returns "For God so loved the world..."
 * Uses Bible API and caches in Redis
 */
export async function getVerseText(verseRef: string, version: string = 'NLT'): Promise<string> {
  const redis = getRedisClient();
  const cacheKey = `bible:verse:${version}:${verseRef}`;

  try {
    // Check Redis cache first
    const cached = await redis.get(cacheKey);
    if (cached) {
      return cached;
    }

    // Get Bible ID for this version
    const bibleId = await resolveBibleId(version);

    // Convert verse reference to API format
    // Example: "John 3:16" -> "JHN.3.16"
    const verseId = convertVerseRefToId(verseRef);

    // Fetch verse from API
    const response = await fetchScriptureAPI(`/bibles/${bibleId}/verses/${verseId}?content-type=text&include-notes=false&include-titles=false&include-chapter-numbers=false&include-verse-numbers=false&include-verse-spans=false`);

    const verseText = response.data?.content?.trim() || '';

    // Cache for 90 days
    await redis.setex(cacheKey, BIBLE_CACHE_TTL, verseText);

    return verseText;
  } catch (error) {
    console.error(`Error fetching verse ${verseRef} in ${version}:`, error);
    // Fallback to NLT if other version fails
    if (version !== 'NLT') {
      return getVerseText(verseRef, 'NLT');
    }
    throw new Error(`Unable to fetch verse: ${verseRef}`);
  }
}

/**
 * Convert human-readable verse reference to API ID format
 * Examples:
 * - "John 3:16" -> "JHN.3.16"
 * - "1 Corinthians 13:4" -> "1CO.13.4"
 * - "Psalm 23:1" -> "PSA.23.1"
 */
function convertVerseRefToId(verseRef: string): string {
  // Book abbreviation mapping for scripture.api.bible
  const bookMap: Record<string, string> = {
    // Old Testament
    'Genesis': 'GEN', 'Exodus': 'EXO', 'Leviticus': 'LEV', 'Numbers': 'NUM', 'Deuteronomy': 'DEU',
    'Joshua': 'JOS', 'Judges': 'JDG', 'Ruth': 'RUT',
    '1 Samuel': '1SA', '2 Samuel': '2SA', '1 Kings': '1KI', '2 Kings': '2KI',
    '1 Chronicles': '1CH', '2 Chronicles': '2CH', 'Ezra': 'EZR', 'Nehemiah': 'NEH', 'Esther': 'EST',
    'Job': 'JOB', 'Psalm': 'PSA', 'Psalms': 'PSA', 'Proverbs': 'PRO', 'Ecclesiastes': 'ECC', 'Song of Solomon': 'SNG', 'Song of Songs': 'SNG',
    'Isaiah': 'ISA', 'Jeremiah': 'JER', 'Lamentations': 'LAM', 'Ezekiel': 'EZK', 'Daniel': 'DAN',
    'Hosea': 'HOS', 'Joel': 'JOL', 'Amos': 'AMO', 'Obadiah': 'OBA', 'Jonah': 'JON', 'Micah': 'MIC',
    'Nahum': 'NAM', 'Habakkuk': 'HAB', 'Zephaniah': 'ZEP', 'Haggai': 'HAG', 'Zechariah': 'ZEC', 'Malachi': 'MAL',
    // New Testament
    'Matthew': 'MAT', 'Mark': 'MRK', 'Luke': 'LUK', 'John': 'JHN',
    'Acts': 'ACT', 'Romans': 'ROM',
    '1 Corinthians': '1CO', '2 Corinthians': '2CO', 'Galatians': 'GAL', 'Ephesians': 'EPH',
    'Philippians': 'PHP', 'Colossians': 'COL', '1 Thessalonians': '1TH', '2 Thessalonians': '2TH',
    '1 Timothy': '1TI', '2 Timothy': '2TI', 'Titus': 'TIT', 'Philemon': 'PHM',
    'Hebrews': 'HEB', 'James': 'JAS', '1 Peter': '1PE', '2 Peter': '2PE',
    '1 John': '1JN', '2 John': '2JN', '3 John': '3JN', 'Jude': 'JUD', 'Revelation': 'REV',
  };

  // Parse reference: SINGLE VERSE ONLY (e.g., "John 3:16", "1 Corinthians 13:4")
  const match = verseRef.match(/^(.+?)\s+(\d+):(\d+)$/);
  if (!match) {
    throw new Error(`Invalid verse reference format: ${verseRef}. Expected format: "BookName Chapter:Verse"`);
  }

  const [, bookName, chapter, verse] = match;
  const bookCode = bookMap[bookName.trim()];

  if (!bookCode) {
    throw new Error(`Unknown book: ${bookName}. Must use full book names like "John", "1 Corinthians", "Psalm"`);
  }

  return `${bookCode}.${chapter}.${verse}`;
}
