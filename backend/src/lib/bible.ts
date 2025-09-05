import { getPrismaClient } from './database';

export interface BiblePassage {
  reference: string;
  text: string;
}

export async function getVerseOfDay(): Promise<BiblePassage> {
  const prisma = getPrismaClient();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  // Check if we already have a verse for today
  let vod = await prisma.verseOfDay.findUnique({
    where: { date: today },
  });
  
  if (!vod) {
    // Generate a new verse of the day
    const newVerse = await generateVerseOfDay();
    
    vod = await prisma.verseOfDay.create({
      data: {
        reference: newVerse.reference,
        text: newVerse.text,
        date: today,
      },
    });
  }
  
  return {
    reference: vod.reference,
    text: vod.text,
  };
}

export async function getBiblePassage(reference: string): Promise<BiblePassage> {
  const prisma = getPrismaClient();
  
  // Check cache first
  const cached = await prisma.biblePassageCache.findUnique({
    where: { reference },
  });
  
  if (cached) {
    return {
      reference: cached.reference,
      text: cached.text,
    };
  }
  
  // Fetch from Bible API (mock implementation)
  const passage = await fetchBiblePassage(reference);
  
  // Cache the result
  await prisma.biblePassageCache.create({
    data: {
      reference: passage.reference,
      text: passage.text,
    },
  });
  
  return passage;
}

async function generateVerseOfDay(): Promise<BiblePassage> {
  // Mock implementation - in production, integrate with Bible API
  const verses = [
    {
      reference: "John 3:16",
      text: "For God so loved the world that he gave his one and only Son, that whoever believes in him shall not perish but have eternal life."
    },
    {
      reference: "Jeremiah 29:11",
      text: "For I know the plans I have for you, declares the Lord, plans to prosper you and not to harm you, to give you hope and a future."
    },
    {
      reference: "Philippians 4:13",
      text: "I can do all things through Christ who strengthens me."
    },
    {
      reference: "Romans 8:28",
      text: "And we know that in all things God works for the good of those who love him, who have been called according to his purpose."
    },
    {
      reference: "Isaiah 40:31",
      text: "But those who hope in the Lord will renew their strength. They will soar on wings like eagles; they will run and not grow weary, they will walk and not be faint."
    },
    {
      reference: "Matthew 11:28",
      text: "Come to me, all you who are weary and burdened, and I will give you rest."
    },
    {
      reference: "Psalm 23:1-3",
      text: "The Lord is my shepherd, I lack nothing. He makes me lie down in green pastures, he leads me beside quiet waters, he refreshes my soul."
    },
    {
      reference: "2 Corinthians 12:9",
      text: "But he said to me, 'My grace is sufficient for you, for my power is made perfect in weakness.'"
    },
    {
      reference: "Proverbs 3:5-6",
      text: "Trust in the Lord with all your heart and lean not on your own understanding; in all your ways submit to him, and he will make your paths straight."
    },
    {
      reference: "1 Corinthians 13:4-7",
      text: "Love is patient, love is kind. It does not envy, it does not boast, it is not proud. It does not dishonor others, it is not self-seeking, it is not easily angered, it keeps no record of wrongs. Love does not delight in evil but rejoices with the truth. It always protects, always trusts, always hopes, always perseveres."
    }
  ];
  
  // Select verse based on day of year for consistency
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / (1000 * 60 * 60 * 24));
  const verseIndex = dayOfYear % verses.length;
  
  return verses[verseIndex];
}

async function fetchBiblePassage(reference: string): Promise<BiblePassage> {
  // Mock implementation - in production, integrate with Bible API like Scripture API
  const mockPassages: Record<string, BiblePassage> = {
    "John 3:16": {
      reference: "John 3:16",
      text: "For God so loved the world that he gave his one and only Son, that whoever believes in him shall not perish but have eternal life."
    },
    "Psalm 23": {
      reference: "Psalm 23",
      text: "The Lord is my shepherd, I lack nothing. He makes me lie down in green pastures, he leads me beside quiet waters, he refreshes my soul. He guides me along the right paths for his name's sake. Even though I walk through the darkest valley, I will fear no evil, for you are with me; your rod and your staff, they comfort me. You prepare a table before me in the presence of my enemies. You anoint my head with oil; my cup overflows. Surely your goodness and love will follow me all the days of my life, and I will dwell in the house of the Lord forever."
    },
    "Matthew 6:9-13": {
      reference: "Matthew 6:9-13",
      text: "This, then, is how you should pray: 'Our Father in heaven, hallowed be your name, your kingdom come, your will be done, on earth as it is in heaven. Give us today our daily bread. And forgive us our debts, as we also have forgiven our debtors. And lead us not into temptation, but deliver us from the evil one.'"
    }
  };
  
  const passage = mockPassages[reference];
  if (passage) {
    return passage;
  }
  
  // Fallback for unknown references
  return {
    reference,
    text: `Passage not found: ${reference}. Please check the reference and try again.`
  };
}

// Production Bible API integration would look like this:
/*
async function fetchBiblePassageFromAPI(reference: string): Promise<BiblePassage> {
  const apiKey = process.env.BIBLE_API_KEY;
  const baseUrl = process.env.BIBLE_API_BASE;
  
  if (!apiKey || !baseUrl) {
    throw new Error('Bible API not configured');
  }
  
  try {
    const response = await fetch(`${baseUrl}/v1/bibles/de4e12af7f28f599-02/search?query=${encodeURIComponent(reference)}`, {
      headers: {
        'api-key': apiKey,
      },
    });
    
    if (!response.ok) {
      throw new Error(`Bible API error: ${response.status}`);
    }
    
    const data = await response.json();
    
    if (data.data?.passages?.length > 0) {
      const passage = data.data.passages[0];
      return {
        reference: passage.reference,
        text: passage.text,
      };
    }
    
    throw new Error('Passage not found');
  } catch (error) {
    console.error('Bible API error:', error);
    throw new Error('Failed to fetch Bible passage');
  }
}
*/
