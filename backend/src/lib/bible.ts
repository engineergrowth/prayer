import axios from 'axios';

// Our self-hosted Bible API
let BIBLE_API_BASE = process.env.BIBLE_API_URL || 'http://localhost:3001/api';

// Ensure the URL has a protocol (Railway sometimes strips it)
if (!BIBLE_API_BASE.startsWith('http://') && !BIBLE_API_BASE.startsWith('https://')) {
  BIBLE_API_BASE = `https://${BIBLE_API_BASE}`;
}

// Map old version names to new ones
const VERSION_MAP: Record<string, string> = {
  'BSB': 'WEB', // BSB not available, use WEB as replacement (both modern)
  'WEB': 'WEB',
  'KJV': 'KJV',
  'ASV': 'ASV',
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

async function fetchBibleAPI(endpoint: string) {
  const url = `${BIBLE_API_BASE}${endpoint}`;
  console.log('Fetching Bible API:', url);

  const headers: any = {};

  // Add API key if configured
  const apiKey = process.env.BIBLE_API_KEY;
  console.log('API Key status:', {
    exists: !!apiKey,
    first8: apiKey ? apiKey.substring(0, 8) : 'none',
    headerWillBeSent: !!apiKey
  });

  if (apiKey) {
    headers['x-api-key'] = apiKey;
  }

  try {
    const response = await axios.get(url, { headers });
    return response.data;
  } catch (error) {
    console.error('Bible API axios error:', error instanceof Error ? error.message : String(error));
    console.error('URL attempted:', url);
    if (axios.isAxiosError(error)) {
      throw new Error(`Bible API error: ${error.response?.status} ${error.response?.statusText || error.message}`);
    }
    throw error;
  }
}

function getVersion(version: string): string {
  return VERSION_MAP[version] || 'WEB';
}

export async function getAvailableVersions(): Promise<{ abbreviation: string; name: string; isDefault?: boolean }[]> {
  try {
    const data = await fetchBibleAPI('/versions');
    return data as { abbreviation: string; name: string; isDefault?: boolean }[];
  } catch (error) {
    // Fallback to defaults if API is down
    return [
      { abbreviation: 'WEB', name: 'World English Bible', isDefault: true },
      { abbreviation: 'KJV', name: 'King James Version' },
      { abbreviation: 'ASV', name: 'American Standard Version' },
    ];
  }
}

export async function getBibleBooks(version: string = 'WEB'): Promise<BibleBook[]> {
  const ver = getVersion(version);
  const data: any = await fetchBibleAPI(`/books/${ver}`);

  return data.map((book: any) => ({
    id: book.id,
    name: book.name,
    abbreviation: book.id, // Use book ID as abbreviation
  }));
}

export async function getBookChapters(bookId: string, version: string = 'WEB'): Promise<BibleChapter[]> {
  const ver = getVersion(version);
  const books: any = await fetchBibleAPI(`/books/${ver}`);
  const book = books.find((b: any) => b.id === bookId);

  if (!book) {
    throw new Error(`Book ${bookId} not found`);
  }

  // Generate chapters 1 to N
  const chapters: BibleChapter[] = [];
  for (let i = 1; i <= book.chapters; i++) {
    chapters.push({
      id: `${bookId}.${i}`,
      number: i.toString(),
      reference: `${book.name} ${i}`,
    });
  }

  return chapters;
}

export async function getChapterContent(chapterId: string, version: string = 'WEB'): Promise<BibleChapterContent> {
  // Parse chapterId like "Gen.1" or similar
  const [bookId, chapterNum] = chapterId.split('.');
  const ver = getVersion(version);

  const data: any = await fetchBibleAPI(`/chapter/${ver}/${bookId}/${chapterNum}`);

  // Our new API returns HTML with paragraph formatting
  // Convert <p> and <sup> to special markers for Flutter
  let content = data.content || '';

  // Convert HTML to formatted text with markers
  content = content
    .replace(/<p>/g, '\n')  // Single line break for paragraphs
    .replace(/<\/p>/g, '')
    .replace(/<sup>(\d+)<\/sup>/g, (_match: string, num: string) => {
      // Convert to superscript numbers
      const superscriptMap: Record<string, string> = {
        '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
        '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹'
      };
      return num.split('').map((digit: string) => superscriptMap[digit] || digit).join('');
    })
    .trim();

  return {
    id: chapterId,
    reference: `${data.bookName} ${data.chapter}`,
    content,
    verseCount: data.verses.length,
  };
}
