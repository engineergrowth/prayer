/**
 * Generate Chapter Tags Script
 *
 * This script processes all 1,189 Bible chapters and generates tags using Gemini 2.5-flash.
 * Tags are based on the actual NLT chapter text for maximum accuracy.
 *
 * Output: scripts/output/chapter_tags.json
 *
 * Usage: npx ts-node scripts/generate_tags.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import { config } from 'dotenv';

// Load environment variables
config({ path: path.join(__dirname, '../backend/.env') });

// Import NLT Bible
const NLT_BIBLE = require('../NLT_bible.json');

// Import tag taxonomy
const TAG_CATEGORIES = {
  topics: [
    // Core Foundations
    "Faith", "Grace", "The Gospel", "Love", "Prayer", "Worship",
    // Growing in Christ
    "Obedience", "Holiness", "Humility", "Service", "Wisdom", "Patience",
    // Facing Challenges
    "Peace", "Hope", "Comfort", "Perseverance", "Suffering", "Guidance",
    // Living Together
    "Community", "Family", "Unity", "Encouragement", "Justice", "Mercy",
    // Understanding God
    "God's Character", "God's Promises", "God's Will", "Salvation", "Redemption", "Eternal Life",
    // Daily Living
    "Forgiveness", "Thankfulness", "Contentment", "Courage", "Strength", "Rest"
  ],
  feelings: [
    // Positive
    "Joyful", "Peaceful", "Grateful", "Hopeful", "Encouraged", "Content",
    // Negative
    "Anxious", "Sad", "Angry", "Frustrated", "Overwhelmed", "Discouraged",
    // Complex
    "Confused", "Lonely", "Afraid", "Numb", "Restless", "Uncertain"
  ],
  challenges: [
    // Addiction & Recovery
    "Sobriety", "Addiction", "Recovery", "Temptation", "Relapse", "Cravings",
    // Mental Health
    "Depression", "Anxiety", "Trauma", "Grief", "Loss",
    // Relationships
    "Conflict", "Loneliness", "Divorce", "Betrayal", "Heartbreak",
    // Life Circumstances
    "Financial Stress", "Health Issues", "Job Loss", "Major Decisions",
    // Spiritual
    "Doubt", "Spiritual Dryness", "Unanswered Prayer"
  ],
  lifeStages: [
    // Faith Journey
    "New Believer", "Seeking", "Questioning Faith",
    // Relationships & Family
    "Dating", "Engaged", "Newlywed", "Marriage", "Parenting", "Empty Nest",
    // Life Stages
    "Career", "Retirement", "Illness", "Aging",
    // Major Transitions
    "Moving", "Loss of Loved One", "New Job", "Midlife", "Crisis"
  ]
};

interface ChapterTags {
  topics: string[];
  feelings: string[];
  challenges: string[];
  lifeStages: string[];
}

interface TagsOutput {
  [chapterRef: string]: ChapterTags;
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
const MODEL = 'gemini-2.5-flash'; // Using 2.5-flash for tags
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
 * Call Gemini API to generate tags for a chapter
 */
async function generateTagsForChapter(
  book: string,
  chapter: string,
  chapterText: string
): Promise<ChapterTags> {
  const chapterRef = `${book} ${chapter}`;

  const prompt = `Tag this Bible chapter. Be GENEROUS - include all relevant themes, even secondary ones.

CHAPTER: ${book} ${chapter}

TEXT:
${chapterText}

VALID TAGS (use exact spelling):
topics: ${TAG_CATEGORIES.topics.join(', ')}
feelings: ${TAG_CATEGORIES.feelings.join(', ')}
challenges: ${TAG_CATEGORIES.challenges.join(', ')}
lifeStages: ${TAG_CATEGORIES.lifeStages.join(', ')}

RULES:
- Include 6-15 tags total
- Tag primary AND secondary themes
- If a theme appears even once, tag it
- Think: "Would someone searching this tag find value here?"

Return ONLY JSON:
{
  "topics": ["tag1", "tag2"],
  "feelings": ["tag1"],
  "challenges": [],
  "lifeStages": ["tag1"]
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
        temperature: 0.3, // Lower temperature for consistent tagging
        maxOutputTokens: 4096, // Very high limit to prevent truncation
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
    console.error(`  Full response: ${JSON.stringify(data, null, 2)}`);
    throw new Error(`No response text from AI for ${chapterRef} (finishReason: ${finishReason})`);
  }

  // Check if response was truncated - throw error to trigger retry
  if (finishReason === 'MAX_TOKENS') {
    console.error(`  Response truncated! finishReason: ${finishReason}`);
    throw new Error(`Response truncated (MAX_TOKENS) for ${chapterRef}`);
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
  let tags: ChapterTags;
  try {
    tags = JSON.parse(cleanedText);
  } catch (parseError: any) {
    // Try one more time with more aggressive cleaning
    try {
      // Replace smart quotes with regular quotes
      cleanedText = cleanedText
        .replace(/[\u2018\u2019]/g, "'")  // Smart single quotes
        .replace(/[\u201C\u201D]/g, '"')  // Smart double quotes
        .replace(/[\u2013\u2014]/g, '-'); // Em/en dashes

      tags = JSON.parse(cleanedText);
    } catch (secondError: any) {
      console.error(`  JSON parsing error for ${chapterRef}:`);
      console.error(`  Raw response (first 300 chars): ${text.substring(0, 300)}`);
      console.error(`  Cleaned text (first 300 chars): ${cleanedText.substring(0, 300)}`);
      throw new Error(`Failed to parse JSON for ${chapterRef}: ${parseError.message}`);
    }
  }

  // Validate response structure
  if (!tags.topics || !Array.isArray(tags.topics)) {
    throw new Error(`Invalid response format for ${chapterRef}: missing topics array`);
  }

  if (!tags.feelings || !Array.isArray(tags.feelings)) {
    throw new Error(`Invalid response format for ${chapterRef}: missing feelings array`);
  }

  if (!tags.challenges || !Array.isArray(tags.challenges)) {
    throw new Error(`Invalid response format for ${chapterRef}: missing challenges array`);
  }

  if (!tags.lifeStages || !Array.isArray(tags.lifeStages)) {
    throw new Error(`Invalid response format for ${chapterRef}: missing lifeStages array`);
  }

  // Filter out invalid tags (AI sometimes makes up tags not in our lists)
  const validTopics = new Set(TAG_CATEGORIES.topics);
  const validFeelings = new Set(TAG_CATEGORIES.feelings);
  const validChallenges = new Set(TAG_CATEGORIES.challenges);
  const validLifeStages = new Set(TAG_CATEGORIES.lifeStages);

  const originalCount = tags.topics.length + tags.feelings.length + tags.challenges.length + tags.lifeStages.length;

  tags.topics = tags.topics.filter(tag => validTopics.has(tag));
  tags.feelings = tags.feelings.filter(tag => validFeelings.has(tag));
  tags.challenges = tags.challenges.filter(tag => validChallenges.has(tag));
  tags.lifeStages = tags.lifeStages.filter(tag => validLifeStages.has(tag));

  const filteredCount = tags.topics.length + tags.feelings.length + tags.challenges.length + tags.lifeStages.length;

  if (filteredCount < originalCount) {
    console.log(`  ⚠️  Filtered out ${originalCount - filteredCount} invalid tag(s)`);
  }

  return tags;
}

/**
 * Main execution
 */
async function main() {
  console.log('🏷️  Chapter Tags Generation Script');
  console.log('==================================\n');
  console.log(`Model: ${MODEL}`);
  console.log(`Total categories: 4`);
  console.log(`Total tags: 97\n`);

  // Create output directory
  const outputDir = path.join(__dirname, 'output');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const outputFile = path.join(outputDir, 'chapter_tags.json');

  // Load existing progress if resuming
  let existingTags: TagsOutput = {};
  if (fs.existsSync(outputFile)) {
    console.log('📂 Found existing progress file, resuming...\n');
    existingTags = JSON.parse(fs.readFileSync(outputFile, 'utf-8'));
  }

  // Get all chapters
  const allChapters: Array<{ book: string; chapter: string; ref: string }> = [];
  for (const book of Object.keys(NLT_BIBLE)) {
    for (const chapter of Object.keys(NLT_BIBLE[book])) {
      allChapters.push({ book, chapter, ref: `${book} ${chapter}` });
    }
  }

  console.log(`Total chapters to process: ${allChapters.length}`);
  const alreadyProcessed = Object.keys(existingTags).length;
  console.log(`Already processed: ${alreadyProcessed}`);
  console.log(`Remaining: ${allChapters.length - alreadyProcessed}\n`);

  let processedCount = alreadyProcessed;
  let errorCount = 0;

  // Process each chapter
  for (const { book, chapter, ref } of allChapters) {
    // Skip if already processed
    if (existingTags[ref]) {
      continue;
    }

    try {
      console.log(`[${processedCount + 1}/${allChapters.length}] Processing: ${ref}`);

      // Wrap generation in retry logic
      const tags = await retryWithBackoff(async () => {
        // Get chapter text
        const chapterText = getChapterText(book, chapter);

        // Generate tags
        return await generateTagsForChapter(book, chapter, chapterText);
      });

      // Save to output
      existingTags[ref] = tags;

      // Write to file after each chapter (for resumability)
      fs.writeFileSync(outputFile, JSON.stringify(existingTags, null, 2));

      processedCount++;

      console.log(`  ✅ Tags: ${tags.topics.length} topics, ${tags.feelings.length} feelings, ${tags.challenges.length} challenges, ${tags.lifeStages.length} life stages\n`);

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

  console.log('\n==================================');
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
