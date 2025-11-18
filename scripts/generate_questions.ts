/**
 * Generate Reflection Questions Script
 *
 * This script processes all 1,189 Bible chapters and generates 3 reflection questions
 * using Gemini 2.5-pro for highest quality.
 *
 * Output: scripts/output/chapter_questions.json
 *
 * Usage: npx ts-node scripts/generate_questions.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import { config } from 'dotenv';

// Load environment variables
config({ path: path.join(__dirname, '../backend/.env') });

// Import NLT Bible
const NLT_BIBLE = require('../NLT_bible.json');

interface QuestionsOutput {
  [chapterRef: string]: string[]; // Array of exactly 3 questions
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
const MODEL = 'gemini-2.5-flash'; // Using 2.5-flash for consistency and quality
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
 * Call Gemini API to generate reflection questions for a chapter
 */
async function generateQuestionsForChapter(
  book: string,
  chapter: string,
  chapterText: string
): Promise<string[]> {
  const chapterRef = `${book} ${chapter}`;

  const prompt = `You are a thoughtful Bible teacher creating reflection questions for personal study.

CHAPTER TO ANALYZE:
${book} ${chapter}

CHAPTER TEXT (NLT):
${chapterText}

TASK:
Write exactly 3 SHORT reflection questions based on the themes and truths in this chapter.

CRITICAL REQUIREMENTS:
1. Questions must be TRANSLATION-AGNOSTIC - work for any Bible version
2. NEVER quote specific verses, phrases, or words from the text
3. Focus on THEMES, not specific wording
4. Keep questions SHORT (10-15 words max)
5. Purely REFLECTIVE - help readers apply truth to their lives
6. Use simple, clear language (8th grade reading level)

QUESTION STRUCTURE:
- Start with: "What", "How", "Where", "When"
- Reference chapter themes conceptually, not specific verses
- Make it personal using "you/your"
- One sentence per question

BAD (too long, quotes text):
"How does the phrase 'God's unfailing love endures forever' in verse 5 encourage you today?"

GOOD (short, thematic, translation-agnostic):
"How does God's faithfulness in this chapter encourage you today?"

THEOLOGICAL PERSPECTIVE:
- Trinitarian evangelical Protestant
- Use "God," "Jesus," "Christ," "Holy Spirit"
- Warm and pastoral, not preachy

CRITICAL: Return ONLY valid JSON, nothing else. No explanation, no markdown.

Return this exact JSON format:
{
  "questions": [
    "First question here?",
    "Second question here?",
    "Third question here?"
  ]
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
        temperature: 0.7, // Higher for more creative, thoughtful questions
        maxOutputTokens: 8192, // Very high to prevent any truncation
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
  let result: any;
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
  if (!result.questions || !Array.isArray(result.questions)) {
    throw new Error(`Invalid response format for ${chapterRef}: missing questions array`);
  }

  if (result.questions.length !== 3) {
    throw new Error(`Invalid response for ${chapterRef}: expected 3 questions, got ${result.questions.length}`);
  }

  return result.questions;
}

/**
 * Main execution
 */
async function main() {
  console.log('❓ Chapter Reflection Questions Generation Script');
  console.log('================================================\n');
  console.log(`Model: ${MODEL}`);
  console.log(`Questions per chapter: 3\n`);

  // Create output directory
  const outputDir = path.join(__dirname, 'output');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const outputFile = path.join(outputDir, 'chapter_questions.json');

  // Load existing progress if resuming
  let existingQuestions: QuestionsOutput = {};
  if (fs.existsSync(outputFile)) {
    console.log('📂 Found existing progress file, resuming...\n');
    existingQuestions = JSON.parse(fs.readFileSync(outputFile, 'utf-8'));
  }

  // Get all chapters
  const allChapters: Array<{ book: string; chapter: string; ref: string }> = [];
  for (const book of Object.keys(NLT_BIBLE)) {
    for (const chapter of Object.keys(NLT_BIBLE[book])) {
      allChapters.push({ book, chapter, ref: `${book} ${chapter}` });
    }
  }

  console.log(`Total chapters to process: ${allChapters.length}`);
  const alreadyProcessed = Object.keys(existingQuestions).length;
  console.log(`Already processed: ${alreadyProcessed}`);
  console.log(`Remaining: ${allChapters.length - alreadyProcessed}\n`);

  let processedCount = alreadyProcessed;
  let errorCount = 0;

  // Process each chapter
  for (const { book, chapter, ref } of allChapters) {
    // Skip if already processed
    if (existingQuestions[ref]) {
      continue;
    }

    try {
      console.log(`[${processedCount + 1}/${allChapters.length}] Processing: ${ref}`);

      // Wrap generation in retry logic
      const questions = await retryWithBackoff(async () => {
        // Get chapter text
        const chapterText = getChapterText(book, chapter);

        // Generate questions
        return await generateQuestionsForChapter(book, chapter, chapterText);
      });

      // Save to output
      existingQuestions[ref] = questions;

      // Write to file after each chapter (for resumability)
      fs.writeFileSync(outputFile, JSON.stringify(existingQuestions, null, 2));

      processedCount++;

      console.log(`  ✅ Generated 3 questions`);
      console.log(`     1. ${questions[0].substring(0, 60)}...`);
      console.log(`     2. ${questions[1].substring(0, 60)}...`);
      console.log(`     3. ${questions[2].substring(0, 60)}...\n`);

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

  console.log('\n================================================');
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
