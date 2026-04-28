/**
 * Import Generated Chapter Data to Database
 *
 * Imports all generated JSON files into PostgreSQL via Prisma:
 * - chapter_tags.json → ChapterTag table
 * - chapter_summaries.json → ChapterContent table
 * - chapter_questions.json → ChapterQuestion table
 * - tag_chapter_questions.json → TagChapterQuestion table
 *
 * Usage: npx ts-node scripts/import_to_database.ts
 */

import * as fs from 'fs';
import * as path from 'path';

// Import Prisma client from backend
// @ts-ignore
const { PrismaClient } = require('../backend/node_modules/@prisma/client');
const prisma = new PrismaClient();

interface ScoredTag {
  tag: string;
  score: number;
}

interface ChapterTags {
  topics: ScoredTag[];
  feelings: ScoredTag[];
  goingThrough: ScoredTag[];
  // Legacy v1 fields (backwards compatibility)
  challenges?: string[];
  lifeStages?: string[];
}

interface ChapterSummary {
  summary: string;
  leadingContext: string;
}

interface TagChapterQuestions {
  [chapterRef: string]: {
    [tag: string]: string[];
  };
}

/**
 * Import chapter tags
 */
async function importChapterTags() {
  console.log('\n📋 Importing Chapter Tags...');

  const filePath = path.join(__dirname, 'output', 'chapter_tags.json');
  const data: { [chapterRef: string]: ChapterTags } = JSON.parse(
    fs.readFileSync(filePath, 'utf-8')
  );

  let count = 0;
  const total = Object.keys(data).length;

  for (const [chapterRef, tags] of Object.entries(data)) {
    // Prepare all tag records for this chapter
    // Support both v2 (ScoredTag[]) and v1 (string[]) formats
    const isV2 = typeof tags.topics[0] === 'object';

    // Debug first chapter
    if (chapterRef === 'Genesis 1') {
      console.log('DEBUG Genesis 1:');
      console.log('  isV2:', isV2);
      console.log('  First topic:', JSON.stringify(tags.topics[0]));
      console.log('  First feeling:', JSON.stringify(tags.feelings[0]));
    }

    const tagRecords = [
      ...tags.topics.map(t => ({
        chapter: chapterRef,
        category: 'topics',
        tag: isV2 ? (t as ScoredTag).tag : (t as unknown as string),
        score: isV2 ? (t as ScoredTag).score : undefined
      })),
      ...tags.feelings.map(t => ({
        chapter: chapterRef,
        category: 'feelings',
        tag: isV2 ? (t as ScoredTag).tag : (t as unknown as string),
        score: isV2 ? (t as ScoredTag).score : undefined
      })),
      ...(tags.goingThrough || []).map(t => ({
        chapter: chapterRef,
        category: 'goingThrough',
        tag: isV2 ? (t as ScoredTag).tag : (t as unknown as string),
        score: isV2 ? (t as ScoredTag).score : undefined
      })),
      // Legacy v1 support
      ...(tags.challenges || []).map(tag => ({
        chapter: chapterRef,
        category: 'challenges',
        tag: typeof tag === 'string' ? tag : (tag as any).tag,
        score: undefined
      })),
      ...(tags.lifeStages || []).map(tag => ({
        chapter: chapterRef,
        category: 'lifeStages',
        tag: typeof tag === 'string' ? tag : (tag as any).tag,
        score: undefined
      }))
    ];

    // Debug first chapter's actual data being sent to Prisma
    if (chapterRef === 'Genesis 1') {
      console.log('DEBUG Genesis 1 - Data being sent to Prisma:');
      console.log(JSON.stringify(tagRecords.slice(0, 3), null, 2));
    }

    // Bulk insert tags for this chapter
    await prisma.chapterTag.createMany({
      data: tagRecords,
      skipDuplicates: true
    });

    count++;
    if (count % 100 === 0) {
      console.log(`  Progress: ${count}/${total} chapters`);
    }
  }

  console.log(`  ✅ Imported tags for ${total} chapters`);
}

/**
 * Import chapter summaries and context
 */
async function importChapterContent() {
  console.log('\n📖 Importing Chapter Content (summaries + context)...');

  const filePath = path.join(__dirname, 'output', 'chapter_summaries.json');
  const data: { [chapterRef: string]: ChapterSummary } = JSON.parse(
    fs.readFileSync(filePath, 'utf-8')
  );

  let count = 0;
  const total = Object.keys(data).length;

  // Batch insert in chunks of 100 for performance
  const chunkSize = 100;
  const chapters = Object.entries(data);

  for (let i = 0; i < chapters.length; i += chunkSize) {
    const chunk = chapters.slice(i, i + chunkSize);

    await prisma.chapterContent.createMany({
      data: chunk.map(([chapterRef, content]) => ({
        chapter: chapterRef,
        summary: content.summary,
        leadingContext: content.leadingContext
      })),
      skipDuplicates: true
    });

    count += chunk.length;
    console.log(`  Progress: ${count}/${total} chapters`);
  }

  console.log(`  ✅ Imported content for ${total} chapters`);
}

/**
 * Import generic chapter questions
 */
async function importChapterQuestions() {
  console.log('\n❓ Importing Generic Chapter Questions...');

  const filePath = path.join(__dirname, 'output', 'chapter_questions.json');

  if (!fs.existsSync(filePath)) {
    console.log('  ⚠️  chapter_questions.json not found - skipping');
    return;
  }

  const data: { [chapterRef: string]: string[] } = JSON.parse(
    fs.readFileSync(filePath, 'utf-8')
  );

  let count = 0;
  const total = Object.keys(data).length;

  // Batch insert in chunks of 100 for performance
  const chunkSize = 100;
  const chapters = Object.entries(data);

  for (let i = 0; i < chapters.length; i += chunkSize) {
    const chunk = chapters.slice(i, i + chunkSize);

    await prisma.chapterQuestion.createMany({
      data: chunk.map(([chapterRef, questions]) => ({
        chapter: chapterRef,
        questions: questions
      })),
      skipDuplicates: true
    });

    count += chunk.length;
    console.log(`  Progress: ${count}/${total} chapters`);
  }

  console.log(`  ✅ Imported questions for ${total} chapters`);
}

/**
 * Import tag-specific chapter questions
 */
async function importTagChapterQuestions() {
  console.log('\n🏷️  Importing Tag-Specific Chapter Questions...');

  const filePath = path.join(__dirname, 'output', 'tag_chapter_questions.json');

  if (!fs.existsSync(filePath)) {
    console.log('  ⚠️  tag_chapter_questions.json not found - skipping');
    return;
  }

  const data: TagChapterQuestions = JSON.parse(
    fs.readFileSync(filePath, 'utf-8')
  );

  let count = 0;
  let totalPairs = 0;

  // Count total tag-chapter pairs
  for (const tags of Object.values(data)) {
    totalPairs += Object.keys(tags).length;
  }

  console.log(`  Total tag-chapter pairs: ${totalPairs}`);

  // Batch insert in chunks of 500 for performance
  const chunkSize = 500;
  const allRecords: Array<{ chapter: string; tag: string; questions: string[] }> = [];

  for (const [chapterRef, tags] of Object.entries(data)) {
    for (const [tag, questions] of Object.entries(tags)) {
      allRecords.push({
        chapter: chapterRef,
        tag,
        questions
      });
    }
  }

  for (let i = 0; i < allRecords.length; i += chunkSize) {
    const chunk = allRecords.slice(i, i + chunkSize);

    await prisma.tagChapterQuestion.createMany({
      data: chunk,
      skipDuplicates: true
    });

    count += chunk.length;
    if (count % 1000 === 0 || count === allRecords.length) {
      console.log(`  Progress: ${count}/${totalPairs} tag-chapter pairs`);
    }
  }

  console.log(`  ✅ Imported questions for ${totalPairs} tag-chapter pairs`);
}

/**
 * Main execution
 */
async function main() {
  console.log('🚀 Starting Database Import');
  console.log('===========================\n');

  const startTime = Date.now();

  try {
    // Import in order
    await importChapterTags();
    await importChapterContent();
    await importChapterQuestions();
    await importTagChapterQuestions();

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    console.log('\n===========================');
    console.log(`✅ Import Complete! (${duration}s)`);
    console.log('\nDatabase is ready for use!');

  } catch (error: any) {
    console.error('\n❌ Import failed:', error.message);
    console.error(error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Run the import
main();
