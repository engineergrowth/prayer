const BIBLE_API_KEY = process.env.BIBLE_API_KEY || '';
const BIBLE_API_BASE = process.env.BIBLE_API_BASE || 'https://api.scripture.api.bible';

// Available Bible translations (free versions)
const BIBLE_VERSIONS: Record<string, string> = {
  'BSB': 'bba9f40183526463-01', // Berean Standard Bible (default - modern like NIV)
  'WEB': '9879dbb7cfe39e4d-01', // World English Bible (modern)
  'KJV': 'de4e12af7f28f599-02', // King James Version (traditional)
  'ASV': '06125adad2d5898a-01', // American Standard Version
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
  const response = await fetch(`${BIBLE_API_BASE}/v1${endpoint}`, {
    headers: {
      'api-key': BIBLE_API_KEY,
    },
  });

  if (!response.ok) {
    throw new Error(`Bible API error: ${response.status}`);
  }

  return response.json();
}

function getBibleId(version: string): string {
  return BIBLE_VERSIONS[version] || BIBLE_VERSIONS['BSB'];
}

export function getAvailableVersions(): { abbreviation: string; name: string }[] {
  return [
    { abbreviation: 'BSB', name: 'Berean Standard Bible' },
    { abbreviation: 'WEB', name: 'World English Bible' },
    { abbreviation: 'KJV', name: 'King James Version' },
    { abbreviation: 'ASV', name: 'American Standard Version' },
  ];
}

export async function getBibleBooks(version: string = 'BSB'): Promise<BibleBook[]> {
  const bibleId = getBibleId(version);
  const data: any = await fetchBibleAPI(`/bibles/${bibleId}/books`);

  return data.data.map((book: any) => ({
    id: book.id,
    name: book.name,
    abbreviation: book.abbreviation,
  }));
}

export async function getBookChapters(bookId: string, version: string = 'BSB'): Promise<BibleChapter[]> {
  const bibleId = getBibleId(version);
  const data: any = await fetchBibleAPI(`/bibles/${bibleId}/books/${bookId}/chapters`);

  // Filter out intro chapters (those with "intro" in the ID or non-numeric chapter numbers)
  return data.data
    .filter((chapter: any) => !chapter.id.includes('intro') && /^\d+$/.test(chapter.number))
    .map((chapter: any) => ({
      id: chapter.id,
      number: chapter.number,
      reference: chapter.reference,
    }));
}

export async function getChapterContent(chapterId: string, version: string = 'BSB'): Promise<BibleChapterContent> {
  const bibleId = getBibleId(version);
  const data: any = await fetchBibleAPI(`/bibles/${bibleId}/chapters/${chapterId}?content-type=text&include-verse-numbers=true`);

  const chapter = data.data;

  let cleanContent = chapter.content || '';

  // Convert verse numbers to superscript format
  cleanContent = cleanContent.replace(/\[(\d+)\]/g, (_match: string, num: string) => {
    const superscriptMap: Record<string, string> = {
      '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
      '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹'
    };
    return num.split('').map((digit: string) => superscriptMap[digit] || digit).join('');
  });

  // Detect different types of headings:
  // 1. Main chapter title (first non-empty line, no leading whitespace)
  // 2. Cross-references (in parentheses)
  // 3. Section titles (indented, like "The First Day")
  const lines = cleanContent.split('\n');
  let foundMainTitle = false;

  const processedLines = lines.map((line: string, index: number) => {
    const trimmed = line.trim();
    const hasLeadingWhitespace = line.startsWith('    '); // Section titles have 4+ spaces

    // Skip empty lines and verse numbers
    if (!trimmed || /^[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(trimmed)) {
      return line;
    }

    // Cross-references (lines starting with parentheses)
    if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
      return `##XREF##${trimmed}##/XREF##`;
    }

    // Main chapter title (first real line, no indent, before any verse numbers)
    if (!foundMainTitle && !hasLeadingWhitespace && /^[A-Z]/.test(trimmed)) {
      const isBeforeFirstVerse = lines.slice(0, index).every((l: string) =>
        !l.trim() || !/^[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(l.trim())
      );
      if (isBeforeFirstVerse) {
        foundMainTitle = true;
        return `##MAINTITLE##${trimmed}##/MAINTITLE##`;
      }
    }

    // Section titles (indented, short, no quotes/punctuation)
    const looksLikeTitle = hasLeadingWhitespace &&
                          /^[A-Z]/.test(trimmed) &&
                          trimmed.length < 80 &&
                          !trimmed.includes('"') &&
                          !trimmed.includes('"') &&
                          !trimmed.includes('"') &&
                          !/[,.]$/.test(trimmed);

    if (looksLikeTitle) {
      return `##TITLE##${trimmed}##/TITLE##`;
    }

    return line;
  });

  cleanContent = processedLines.join('\n');

  // Clean up excess whitespace but preserve paragraph breaks
  cleanContent = cleanContent.replace(/ {2,}/g, ' '); // Multiple spaces -> single space
  cleanContent = cleanContent.replace(/\n{3,}/g, '\n\n'); // Multiple newlines -> double newline
  cleanContent = cleanContent.trim();

  return {
    id: chapter.id,
    reference: chapter.reference,
    content: cleanContent,
    verseCount: chapter.verseCount || 0,
  };
}
