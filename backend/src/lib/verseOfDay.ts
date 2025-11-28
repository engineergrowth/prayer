import { Prisma } from '@prisma/client';
import { verseOfDayList } from './data/verse_of_day_list';
import { getPrismaClient } from './database';

const RECENT_VERSE_WINDOW = 180; // 6 months - with 1144 verses, ensures variety
const VERSE_TIME_ZONE = 'America/Los_Angeles'; // Changeover aligned to US Pacific time

function normalizeDateToTimeZone(date: Date, timeZone: string): Date {
  // Build a UTC date corresponding to midnight in the target time zone
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const partMap = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const year = Number(partMap.year);
  const month = Number(partMap.month) - 1; // zero-based
  const day = Number(partMap.day);

  return new Date(Date.UTC(year, month, day));
}

function getRandomItem<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

async function chooseVerseRef(): Promise<string> {
  const prisma = getPrismaClient();
  const recent = await prisma.verseOfDay.findMany({
    orderBy: { date: 'desc' },
    take: RECENT_VERSE_WINDOW,
    select: { verseRef: true },
  });

  const recentSet = new Set(recent.map((item) => item.verseRef));
  const available = verseOfDayList.filter((verse) => !recentSet.has(verse));

  const pool = available.length > 0 ? available : verseOfDayList;
  return getRandomItem(pool);
}

export async function getOrCreateVerseOfDay(date: Date = new Date()) {
  const prisma = getPrismaClient();
  const normalizedDate = normalizeDateToTimeZone(date, VERSE_TIME_ZONE);

  let entry = await prisma.verseOfDay.findUnique({
    where: { date: normalizedDate },
  });

  if (entry) {
    return entry;
  }

  const verseRef = await chooseVerseRef();

  try {
    entry = await prisma.verseOfDay.create({
      data: {
        date: normalizedDate,
        verseRef,
      },
    });
    return entry;
  } catch (error) {
    const prismaError = error as Prisma.PrismaClientKnownRequestError;
    if (prismaError?.code === 'P2002') {
      // Another request inserted the entry; fetch and return it
      const created = await prisma.verseOfDay.findUnique({
        where: { date: normalizedDate },
      });
      if (created) {
        return created;
      }
    }
    throw error;
  }
}
