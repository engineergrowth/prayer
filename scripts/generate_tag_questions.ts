/**
 * Generate Tag-Specific Reflection Questions Script
 *
 * For each chapter, generate 3 reflection questions for EACH tag assigned to it.
 * Questions are tailored to why the user clicked that specific tag.
 *
 * Output: scripts/output/tag_chapter_questions.json
 *
 * Usage: npx ts-node scripts/generate_tag_questions.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import { config } from 'dotenv';

// Load environment variables
config({ path: path.join(__dirname, '../backend/.env') });

// Import NLT Bible
const NLT_BIBLE = require('../NLT_bible.json');

// Import generated tags
const CHAPTER_TAGS = require('./output/chapter_tags.json');

interface TagQuestions {
  [chapterRef: string]: {
    [tag: string]: string[]; // Array of exactly 3 questions
  };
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
const MODEL = 'gemini-2.5-flash';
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
 * Get tag context explanation for the prompt
 */
function getTagContext(tag: string): string {
  // Topic descriptions
  const topicContext: { [key: string]: string } = {
    'Faith': 'The user wants to deepen their trust in God',
    'Grace': 'The user is exploring God\'s unmerited favor',
    'The Gospel': 'The user wants to understand the good news of Jesus',
    'Love': 'The user is reflecting on God\'s love or loving others',
    'Prayer': 'The user wants to grow in their prayer life',
    'Worship': 'The user desires to worship God more fully',
    'Obedience': 'The user wants to follow God more faithfully',
    'Holiness': 'The user is pursuing godly living',
    'Humility': 'The user is learning to humble themselves',
    'Service': 'The user wants to serve God and others',
    'Wisdom': 'The user is seeking godly wisdom',
    'Patience': 'The user needs patience in their circumstances',
    'Peace': 'The user is searching for inner peace',
    'Hope': 'The user needs hope in difficult times',
    'Comfort': 'The user is hurting and needs God\'s comfort',
    'Perseverance': 'The user needs strength to keep going',
    'Suffering': 'The user is going through suffering',
    'Guidance': 'The user needs direction from God',
    'Community': 'The user is thinking about fellowship and togetherness',
    'Family': 'The user is focused on family relationships',
    'Unity': 'The user desires unity in relationships',
    'Encouragement': 'The user needs or wants to give encouragement',
    'Justice': 'The user cares about justice and righteousness',
    'Mercy': 'The user is exploring God\'s mercy',
    'God\'s Character': 'The user wants to know God better',
    'God\'s Promises': 'The user is clinging to God\'s promises',
    'God\'s Will': 'The user wants to understand and follow God\'s will',
    'Salvation': 'The user is thinking about being saved',
    'Redemption': 'The user is reflecting on God\'s redemption',
    'Eternal Life': 'The user is considering eternity',
    'Forgiveness': 'The user needs forgiveness or wants to forgive',
    'Thankfulness': 'The user wants to cultivate gratitude',
    'Contentment': 'The user desires contentment',
    'Courage': 'The user needs courage to face something',
    'Strength': 'The user needs strength from God',
    'Rest': 'The user needs rest and renewal'
  };

  // Feeling descriptions
  const feelingContext: { [key: string]: string } = {
    'Joyful': 'The user is feeling joyful',
    'Peaceful': 'The user is feeling peaceful',
    'Grateful': 'The user is feeling grateful',
    'Hopeful': 'The user is feeling hopeful',
    'Encouraged': 'The user is feeling encouraged',
    'Content': 'The user is feeling content',
    'Anxious': 'The user is feeling anxious or worried',
    'Sad': 'The user is feeling sad',
    'Angry': 'The user is feeling angry',
    'Frustrated': 'The user is feeling frustrated',
    'Overwhelmed': 'The user is feeling overwhelmed',
    'Discouraged': 'The user is feeling discouraged',
    'Confused': 'The user is feeling confused',
    'Lonely': 'The user is feeling lonely',
    'Afraid': 'The user is feeling afraid',
    'Numb': 'The user is feeling emotionally numb',
    'Restless': 'The user is feeling restless',
    'Uncertain': 'The user is feeling uncertain'
  };

  // Challenge descriptions
  const challengeContext: { [key: string]: string } = {
    'Sobriety': 'The user is in recovery, pursuing sobriety',
    'Addiction': 'The user is struggling with addiction',
    'Recovery': 'The user is in recovery from addiction',
    'Temptation': 'The user is facing strong temptation',
    'Relapse': 'The user has relapsed or fears relapse',
    'Cravings': 'The user is experiencing cravings',
    'Depression': 'The user is struggling with depression',
    'Anxiety': 'The user is struggling with anxiety',
    'Trauma': 'The user is processing trauma',
    'Grief': 'The user is grieving a loss',
    'Loss': 'The user has experienced a significant loss',
    'Conflict': 'The user is in conflict with someone',
    'Loneliness': 'The user is experiencing loneliness',
    'Divorce': 'The user is going through divorce',
    'Betrayal': 'The user has been betrayed',
    'Heartbreak': 'The user is experiencing heartbreak',
    'Financial Stress': 'The user is facing financial difficulties',
    'Health Issues': 'The user is dealing with health problems',
    'Job Loss': 'The user has lost their job',
    'Major Decisions': 'The user is facing a major decision',
    'Doubt': 'The user is experiencing spiritual doubt',
    'Spiritual Dryness': 'The user feels distant from God',
    'Unanswered Prayer': 'The user is struggling with unanswered prayers'
  };

  // Life stage descriptions
  const lifeStageContext: { [key: string]: string } = {
    'New Believer': 'The user is a new Christian',
    'Seeking': 'The user is seeking God',
    'Questioning Faith': 'The user is questioning their faith',
    'Dating': 'The user is in a dating relationship',
    'Engaged': 'The user is engaged to be married',
    'Newlywed': 'The user is newly married',
    'Marriage': 'The user is focused on their marriage',
    'Parenting': 'The user is a parent',
    'Empty Nest': 'The user\'s children have grown and left home',
    'Career': 'The user is focused on their career',
    'Retirement': 'The user is retired or approaching retirement',
    'Illness': 'The user is dealing with illness',
    'Aging': 'The user is reflecting on aging',
    'Moving': 'The user is moving or has recently moved',
    'Loss of Loved One': 'The user has lost a loved one',
    'New Job': 'The user has a new job',
    'Midlife': 'The user is in midlife',
    'Crisis': 'The user is in crisis'
  };

  return topicContext[tag] || feelingContext[tag] || challengeContext[tag] || lifeStageContext[tag] || `The user clicked on the "${tag}" tag`;
}

/**
 * Call Gemini API to generate tag-specific questions for a chapter
 */
async function generateTagQuestionsForChapter(
  book: string,
  chapter: string,
  tag: string,
  chapterText: string
): Promise<string[]> {
  const chapterRef = `${book} ${chapter}`;
  const tagContext = getTagContext(tag);

  const prompt = `You are a thoughtful Bible teacher creating reflection questions for personal study.

CHAPTER: ${book} ${chapter}

CHAPTER TEXT (NLT):
${chapterText}

USER CONTEXT:
${tagContext}

The user clicked the "${tag}" tag and was given this chapter. Generate 3 SHORT reflection questions that connect this chapter's themes to WHY they clicked this tag.

CRITICAL REQUIREMENTS:
1. Questions must be TRANSLATION-AGNOSTIC - work for any Bible version
2. NEVER quote specific verses, phrases, or words from the text
3. Focus on THEMES, not specific wording
4. Keep questions SHORT (10-15 words max)
5. Connect chapter themes to the "${tag}" tag specifically
6. Use simple, clear language (8th grade reading level)
7. Make it deeply personal to their situation

QUESTION STRUCTURE:
- Start with: "What", "How", "Where", "When"
- Reference chapter themes conceptually, not specific verses
- Make it personal using "you/your"
- One sentence per question
- Tie directly to why they clicked "${tag}"

EXAMPLE (for Psalm 23 + "Anxiety" tag):
✅ "How does God's presence in this chapter calm your anxious heart?"
✅ "What fear are you facing that needs God's guidance today?"
✅ "Where do you need to experience God's comfort right now?"

EXAMPLE (for Proverbs 23 + "Sobriety" tag):
✅ "How does this chapter's warning about excess speak to your recovery?"
✅ "What boundaries might God be calling you to set?"
✅ "Where do you need wisdom to resist temptation today?"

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
        temperature: 0.7,
        maxOutputTokens: 8192,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Vertex AI API error for ${chapterRef} + ${tag}: ${response.status} ${errorText}`);
  }

  const data = await response.json() as any;

  // Debug: Check finish reason
  const finishReason = data.candidates?.[0]?.finishReason;
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text) {
    console.error(`  No response text from AI for ${chapterRef} + ${tag}`);
    console.error(`  Finish reason: ${finishReason}`);
    throw new Error(`No response text from AI for ${chapterRef} + ${tag} (finishReason: ${finishReason})`);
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
      console.error(`  JSON parsing error for ${chapterRef} + ${tag}:`);
      console.error(`  Raw response (first 300 chars): ${text.substring(0, 300)}`);
      console.error(`  Cleaned text (first 300 chars): ${cleanedText.substring(0, 300)}`);
      throw new Error(`Failed to parse JSON for ${chapterRef} + ${tag}: ${parseError.message}`);
    }
  }

  // Validate response structure
  if (!result.questions || !Array.isArray(result.questions)) {
    throw new Error(`Invalid response format for ${chapterRef} + ${tag}: missing questions array`);
  }

  if (result.questions.length !== 3) {
    throw new Error(`Invalid response for ${chapterRef} + ${tag}: expected 3 questions, got ${result.questions.length}`);
  }

  return result.questions;
}

/**
 * Main execution
 */
async function main() {
  console.log('🏷️  Tag-Specific Chapter Questions Generation Script');
  console.log('====================================================\n');
  console.log(`Model: ${MODEL}`);
  console.log(`Questions per tag-chapter pair: 3\n`);

  // Create output directory
  const outputDir = path.join(__dirname, 'output');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const outputFile = path.join(outputDir, 'tag_chapter_questions.json');

  // Load existing progress if resuming
  let existingQuestions: TagQuestions = {};
  if (fs.existsSync(outputFile)) {
    console.log('📂 Found existing progress file, resuming...\n');
    existingQuestions = JSON.parse(fs.readFileSync(outputFile, 'utf-8'));
  }

  // Build list of all tag-chapter pairs
  const tagChapterPairs: Array<{ book: string; chapter: string; ref: string; tag: string; category: string }> = [];

  for (const [chapterRef, tags] of Object.entries(CHAPTER_TAGS)) {
    // Split on LAST space to handle multi-word book names (e.g., "1 Chronicles 23")
    const lastSpaceIndex = chapterRef.lastIndexOf(' ');
    const book = chapterRef.substring(0, lastSpaceIndex);
    const chapter = chapterRef.substring(lastSpaceIndex + 1);

    // Type assertion for tags object
    const chapterTags = tags as {
      topics: string[];
      feelings: string[];
      challenges: string[];
      lifeStages: string[];
    };

    // Add all tags from all categories
    const allTags = [
      ...chapterTags.topics.map((t: string) => ({ tag: t, category: 'topics' })),
      ...chapterTags.feelings.map((t: string) => ({ tag: t, category: 'feelings' })),
      ...chapterTags.challenges.map((t: string) => ({ tag: t, category: 'challenges' })),
      ...chapterTags.lifeStages.map((t: string) => ({ tag: t, category: 'lifeStages' }))
    ];

    for (const { tag, category } of allTags) {
      tagChapterPairs.push({ book, chapter, ref: chapterRef, tag, category });
    }
  }

  console.log(`Total tag-chapter pairs to process: ${tagChapterPairs.length}`);

  // Count already processed
  let alreadyProcessed = 0;
  for (const chapterRef of Object.keys(existingQuestions)) {
    alreadyProcessed += Object.keys(existingQuestions[chapterRef]).length;
  }

  console.log(`Already processed: ${alreadyProcessed}`);
  console.log(`Remaining: ${tagChapterPairs.length - alreadyProcessed}\n`);

  let processedCount = alreadyProcessed;
  let errorCount = 0;

  // Process each tag-chapter pair
  for (const { book, chapter, ref, tag, category } of tagChapterPairs) {
    // Skip if already processed
    if (existingQuestions[ref]?.[tag]) {
      continue;
    }

    try {
      console.log(`[${processedCount + 1}/${tagChapterPairs.length}] Processing: ${ref} + "${tag}" (${category})`);

      // Wrap generation in retry logic
      const questions = await retryWithBackoff(async () => {
        // Get chapter text
        const chapterText = getChapterText(book, chapter);

        // Generate tag-specific questions
        return await generateTagQuestionsForChapter(book, chapter, tag, chapterText);
      });

      // Save to output
      if (!existingQuestions[ref]) {
        existingQuestions[ref] = {};
      }
      existingQuestions[ref][tag] = questions;

      // Write to file after each pair (for resumability)
      fs.writeFileSync(outputFile, JSON.stringify(existingQuestions, null, 2));

      processedCount++;

      console.log(`  ✅ Generated 3 tag-specific questions`);
      console.log(`     1. ${questions[0].substring(0, 60)}...`);
      console.log(`     2. ${questions[1].substring(0, 60)}...`);
      console.log(`     3. ${questions[2].substring(0, 60)}...\n`);

      // Rate limiting: 1 second delay between calls (60 calls/minute)
      await new Promise(resolve => setTimeout(resolve, 1000));

    } catch (error: any) {
      errorCount++;
      console.error(`  ❌ FAILED after all retries for ${ref} + ${tag}:`, error.message);
      console.error(`  Moving to next pair...\n`);

      // Longer delay after complete failure
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }

  console.log('\n====================================================');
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
