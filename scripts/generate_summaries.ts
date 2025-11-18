/**
 * Generate Chapter Summaries Script
 *
 * This script processes all 1,189 Bible chapters and generates:
 * - Chapter summary (what happens in this chapter)
 * - Leading context (what led up to this chapter from previous chapters)
 * - Key themes (3-5 theme labels)
 *
 * Uses Gemini 2.5-flash with actual chapter text for accuracy.
 *
 * Output: scripts/output/chapter_summaries.json
 *
 * Usage: npx ts-node scripts/generate_summaries.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import { config } from 'dotenv';

// Load environment variables
config({ path: path.join(__dirname, '../backend/.env') });

// Import NLT Bible
const NLT_BIBLE = require('../NLT_bible.json');

interface ChapterSummary {
  summary: string;          // 3-4 sentences: what happens in this chapter
  leadingContext: string;   // 2-3 sentences: what led up to this (empty for chapter 1)
}

interface SummariesOutput {
  [chapterRef: string]: ChapterSummary;
}

/**
 * Retry wrapper with exponential backoff
 */
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 2000
): Promise<T> {
  let lastError: Error;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;

      if (attempt === maxRetries) {
        throw lastError;
      }

      const delay = baseDelay * Math.pow(2, attempt); // 2s, 4s, 8s
      console.error(`  ⚠️  Attempt ${attempt + 1}/${maxRetries + 1} failed: ${error.message}`);
      console.error(`  ⏳ Retrying in ${delay / 1000}s...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError!;
}

// Vertex AI configuration
const PROJECT_ID = 'gen-lang-client-0817718377';
const LOCATION = 'us-central1';
const MODEL = 'gemini-2.5-flash'; // Using 2.5-flash for summaries
const API_KEY = process.env.VERTEX_AI_API_KEY;

if (!API_KEY) {
  console.error('ERROR: VERTEX_AI_API_KEY not found in environment variables');
  process.exit(1);
}

/**
 * Get chapter text from NLT Bible
 */
function getChapterText(book: string, chapter: string): string {
  const verses = NLT_BIBLE[book]?.[chapter];
  if (!verses) {
    throw new Error(`Chapter not found: ${book} ${chapter}`);
  }

  // Concatenate all verses with verse numbers
  return Object.entries(verses)
    .map(([verseNum, text]) => `${verseNum}. ${text}`)
    .join('\n');
}

/**
 * Get ALL previous chapters text for full context (using Gemini's 1M context window)
 */
function getPreviousChaptersText(book: string, currentChapter: string): string {
  const chapterNum = parseInt(currentChapter);

  // For chapter 1, return empty
  if (chapterNum === 1) {
    return '';
  }

  // Get ALL previous chapters for full context
  const previousChapters: string[] = [];

  for (let i = 1; i < chapterNum; i++) {
    const prevChapterText = getChapterText(book, i.toString());
    previousChapters.push(`\n=== ${book} ${i} ===\n${prevChapterText}`);
  }

  return previousChapters.join('\n\n');
}

/**
 * Call Gemini API to generate summary and context for a chapter
 */
async function generateSummaryForChapter(
  book: string,
  chapter: string,
  chapterText: string,
  previousChaptersText: string
): Promise<ChapterSummary> {
  const chapterRef = `${book} ${chapter}`;
  const isFirstChapter = chapter === '1';

  const prompt = `Summarize this Bible chapter with full context.

CURRENT CHAPTER: ${book} ${chapter}

CURRENT CHAPTER TEXT:
${chapterText}

${!isFirstChapter ? `ALL PREVIOUS CHAPTERS (for context):
${previousChaptersText}` : ''}

TASK:
1. **summary**: 3-4 warm, clear sentences explaining what happens in THIS chapter
2. **leadingContext**: ${isFirstChapter ? 'Empty string "" (first chapter)' : '1 paragraph (3-8 sentences) summarizing the story so far. Write like you are helping a friend understand what happened before this chapter. Use simple, clear language - avoid theological jargon. Be thorough enough that someone jumping into this chapter understands the context.'}

TONE:
- Warm and clear, like explaining to a friend
- Use everyday language (8th-9th grade reading level)
- Avoid: theological jargon, fancy words
- Avoid: slang
- Avoid: modern analogies
- Good examples: God\'s faithfulness, Jesus taught, the disciples learned

THEOLOGICAL:
- Trinitarian evangelical Protestant
- Present what the text says clearly

Return ONLY JSON:
{
  "summary": "3-4 sentences...",
  "leadingContext": "${isFirstChapter ? '' : '2-3 sentences...'}"
}`;

  const url = `https://aiplatform.googleapis.com/v1/projects/${PROJECT_ID}/locations/${LOCATION}/publishers/google/models/${MODEL}:generateContent?key=${API_KEY}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{
        role: 'user',
        parts: [{ text: prompt }]
      }],
      generationConfig: {
        temperature: 0.5, // Moderate for consistent but natural summaries
        maxOutputTokens: 2048, // Increased for detailed summaries + context
        responseMimeType: 'application/json'
      }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Vertex AI API error for ${chapterRef}: ${response.status} ${errorText}`);
  }

  const data = await response.json() as any;

  // Debug: Check finish reason
  const finishReason = data.candidates?.[0]?.finishReason;
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text) {
    console.error(`  No response text from AI for ${chapterRef}`);
    console.error(`  Finish reason: ${finishReason}`);
    throw new Error(`No response text from AI for ${chapterRef} (finishReason: ${finishReason})`);
  }

  if (finishReason === 'MAX_TOKENS') {
    console.log(`  Warning: Response may be truncated (MAX_TOKENS)`);
  }

  // Parse JSON response with robust cleaning
  let cleanedText = text.trim();

  // Remove markdown code blocks
  cleanedText = cleanedText.replace(/```json\n?/g, '').replace(/```\n?/g, '');

  // Remove any text before the first {
  const firstBrace = cleanedText.indexOf('{');
  if (firstBrace > 0) {
    cleanedText = cleanedText.substring(firstBrace);
  }

  // Remove any text after the last }
  const lastBrace = cleanedText.lastIndexOf('}');
  if (lastBrace !== -1 && lastBrace < cleanedText.length - 1) {
    cleanedText = cleanedText.substring(0, lastBrace + 1);
  }

  // Remove any control characters that might break parsing
  cleanedText = cleanedText.replace(/[\x00-\x1F\x7F]/g, '');

  // Try to parse
  let result: ChapterSummary;
  try {
    result = JSON.parse(cleanedText);
  } catch (parseError: any) {
    // Try one more time with more aggressive cleaning
    try {
      // Replace smart quotes with regular quotes
      cleanedText = cleanedText
        .replace(/[\u2018\u2019]/g, "'")  // Smart single quotes
        .replace(/[\u201C\u201D]/g, '"')  // Smart double quotes
        .replace(/[\u2013\u2014]/g, '-'); // Em/en dashes

      result = JSON.parse(cleanedText);
    } catch (secondError: any) {
      console.error(`  JSON parsing error for ${chapterRef}:`);
      console.error(`  Raw response (first 300 chars): ${text.substring(0, 300)}`);
      console.error(`  Cleaned text (first 300 chars): ${cleanedText.substring(0, 300)}`);
      throw new Error(`Failed to parse JSON for ${chapterRef}: ${parseError.message}`);
    }
  }

  // Validate response structure
  if (!result.summary || typeof result.summary !== 'string') {
    throw new Error(`Invalid response format for ${chapterRef}: missing or invalid summary`);
  }

  if (result.leadingContext === undefined) {
    throw new Error(`Invalid response format for ${chapterRef}: missing leadingContext`);
  }

  return result;
}

/**
 * Main execution
 */
async function main() {
  console.log('📝 Chapter Summaries Generation Script');
  console.log('======================================\n');
  console.log(`Model: ${MODEL}`);
  console.log(`Context: Up to 3 previous chapters\n`);

  // Create output directory
  const outputDir = path.join(__dirname, 'output');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const outputFile = path.join(outputDir, 'chapter_summaries.json');

  // Load existing progress if resuming
  let existingSummaries: SummariesOutput = {};
  if (fs.existsSync(outputFile)) {
    console.log('📂 Found existing progress file, resuming...\n');
    existingSummaries = JSON.parse(fs.readFileSync(outputFile, 'utf-8'));
  }

  // Get all chapters
  const allChapters: Array<{ book: string; chapter: string; ref: string }> = [];
  for (const book of Object.keys(NLT_BIBLE)) {
    for (const chapter of Object.keys(NLT_BIBLE[book])) {
      allChapters.push({ book, chapter, ref: `${book} ${chapter}` });
    }
  }

  console.log(`Total chapters to process: ${allChapters.length}`);
  const alreadyProcessed = Object.keys(existingSummaries).length;
  console.log(`Already processed: ${alreadyProcessed}`);
  console.log(`Remaining: ${allChapters.length - alreadyProcessed}\n`);

  let processedCount = alreadyProcessed;
  let errorCount = 0;

  // Process each chapter
  for (const { book, chapter, ref } of allChapters) {
    // Skip if already processed
    if (existingSummaries[ref]) {
      continue;
    }

    try {
      console.log(`[${processedCount + 1}/${allChapters.length}] Processing: ${ref}`);

      // Wrap generation in retry logic
      const summary = await retryWithBackoff(async () => {
        // Get current chapter text
        const chapterText = getChapterText(book, chapter);

        // Get previous chapters text for context
        const previousChaptersText = getPreviousChaptersText(book, chapter);

        // Generate summary and context
        return await generateSummaryForChapter(
          book,
          chapter,
          chapterText,
          previousChaptersText
        );
      });

      // Save to output
      existingSummaries[ref] = summary;

      // Write to file after each chapter (for resumability)
      fs.writeFileSync(outputFile, JSON.stringify(existingSummaries, null, 2));

      processedCount++;

      console.log(`  ✅ Summary: ${summary.summary.substring(0, 80)}...`);
      console.log(`     Context: ${summary.leadingContext ? summary.leadingContext.substring(0, 60) + '...' : '(empty - first chapter)'}\n`);

      // Rate limiting: 1 second delay between calls (60 calls/minute)
      await new Promise(resolve => setTimeout(resolve, 1000));

    } catch (error: any) {
      errorCount++;
      console.error(`  ❌ FAILED after all retries for ${ref}:`, error.message);
      console.error(`  Moving to next chapter...\n`);

      // Longer delay after complete failure
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }

  console.log('\n======================================');
  console.log('✅ Generation Complete!');
  console.log(`Total processed: ${processedCount}`);
  console.log(`Errors: ${errorCount}`);
  console.log(`Output file: ${outputFile}`);
}

// Run the script
main().catch((error: any) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
