import axios from 'axios';

// Scripture API configuration
const SCRIPTURE_API_BASE = 'https://api.scripture.api.bible/v1';
const API_KEY = process.env.BIBLE_API_KEY || '';

// Map our version names to scripture.api.bible IDs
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

function getBibleId(version: string): string {
  return BIBLE_ID_MAP[version.toUpperCase()] || BIBLE_ID_MAP['BSB'];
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

export async function getAvailableVersions(): Promise<{ abbreviation: string; name: string; isDefault?: boolean }[]> {
  return [
    { abbreviation: 'BSB', name: 'Berean Standard Bible', isDefault: true },
    { abbreviation: 'KJV', name: 'King James Version', isDefault: false },
    { abbreviation: 'WEB', name: 'World English Bible', isDefault: false },
    { abbreviation: 'LSV', name: 'Literal Standard Version', isDefault: false },
    { abbreviation: 'ASV', name: 'American Standard Version', isDefault: false },
    { abbreviation: 'EMT', name: 'English Majority Text', isDefault: false },
  ];
}

export async function getBibleBooks(version: string = 'BSB'): Promise<BibleBook[]> {
  const bibleId = getBibleId(version);
  const data = await fetchScriptureAPI(`/bibles/${bibleId}/books`);

  return data.data.map((book: any) => ({
    id: book.id,
    name: book.name,
    abbreviation: book.abbreviation,
  }));
}

export async function getBookChapters(bookId: string, version: string = 'BSB'): Promise<BibleChapter[]> {
  const bibleId = getBibleId(version);
  const data = await fetchScriptureAPI(`/bibles/${bibleId}/books/${bookId}/chapters`);

  return data.data
    .filter((chapter: any) => chapter.number !== 'intro') // Skip intro chapters
    .map((chapter: any) => ({
      id: chapter.id,
      number: chapter.number,
      reference: chapter.reference,
    }));
}

export async function getChapterContent(chapterId: string, version: string = 'BSB'): Promise<BibleChapterContent> {
  const bibleId = getBibleId(version);
  
  // Fetch with HTML content and formatting options
  const params = new URLSearchParams({
    'content-type': 'html',
    'include-notes': 'false',
    'include-titles': 'true',
    'include-chapter-numbers': 'false',
    'include-verse-numbers': 'true',
    'include-verse-spans': 'false',
  });

  const data = await fetchScriptureAPI(`/bibles/${bibleId}/chapters/${chapterId}?${params}`);
  const chapter = data.data;

  // Transform scripture.api.bible HTML to our format
  const transformedContent = transformScriptureAPIContent(chapter.content);

  return {
    id: chapter.id,
    reference: chapter.reference,
    content: transformedContent,
    verseCount: chapter.verseCount || 0,
  };
}
