/**
 * Generate Chapter Tags Script (v2)
 *
 * Processes all 1,189 Bible chapters and generates tags + relevance scores
 * using Gemini 2.5-flash. Tags are assigned from the USER'S perspective —
 * "would this chapter genuinely help someone in this state?" — not just
 * whether a theme appears in the text.
 *
 * Changes from v1:
 * - 3 tabs instead of 4 (Topics, Feelings, I'm Going Through)
 * - 81 tags total (down from 97, with new additions: Shame, Burnout, Singleness, Widowhood, Prodigal)
 * - Every tag now includes a relevance score 1-10
 * - Strict rubric with real Bible anchors to keep scores consistent across chapters
 * - Interpretive tagging — AI makes theological judgment calls
 * - Empty arrays are valid and expected for genealogies, census chapters, etc.
 * - Two-step reasoning before tagging to prevent pattern-matching errors
 * - Floor raised to 6, 4-5 tier removed entirely
 * - Caps: max 8 topics, 5 feelings, 6 goingThrough
 *
 * Output: scripts/output/chapter_tags.json
 * Usage:  npx ts-node scripts/generate_tags.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import { config } from 'dotenv';
import { GoogleAuth } from 'google-auth-library';

// Load environment variables
config({ path: path.join(__dirname, '.env') });

// Import NLT Bible
const NLT_BIBLE = require('../NLT_bible.json');

// ─── Taxonomy ────────────────────────────────────────────────────────────────

const TAG_CATEGORIES = {
  topics: [
    "Faith", "Grace", "The Gospel", "Love", "Prayer", "Worship",
    "Obedience", "Holiness", "Humility", "Service", "Wisdom", "Patience",
    "Peace", "Hope", "Comfort", "Perseverance", "Suffering", "Guidance",
    "Community", "Family", "Unity", "Justice", "Mercy", "Salvation",
    "Redemption", "Forgiveness", "Thankfulness", "Contentment", "Courage",
    "Strength", "Rest", "Doubt"
  ],
  feelings: [
    "Joyful", "Peaceful", "Grateful", "Hopeful", "Encouraged", "Content",
    "Anxious", "Sad", "Angry", "Frustrated", "Overwhelmed", "Discouraged",
    "Confused", "Lonely", "Afraid", "Numb", "Restless", "Uncertain"
  ],
  goingThrough: [
    "Temptation", "Grief", "Conflict", "Betrayal", "Heartbreak", "Trauma",
    "Financial Stress", "Health Issues", "Major Decisions", "Spiritual Dryness",
    "Unanswered Prayer", "Addiction", "Depression", "Anxiety", "Loneliness",
    "Divorce", "Shame", "Burnout", "New Believer", "Seeking", "Questioning Faith",
    "Prodigal", "Marriage", "Parenting", "Crisis", "Loss of Loved One",
    "Aging", "Illness", "Singleness", "Widowhood"
  ]
};

// ─── Types ────────────────────────────────────────────────────────────────────

interface ScoredTag {
  tag: string;
  score: number;
}

interface Reasoning {
  purpose: string;
  beneficiary: string;
  doesNotAddress: string;
}

interface ChapterTags {
  reasoning: Reasoning;
  topics: ScoredTag[];
  feelings: ScoredTag[];
  goingThrough: ScoredTag[];
}

interface TagsOutput {
  [chapterRef: string]: ChapterTags;
}

// ─── Retry helper ─────────────────────────────────────────────────────────────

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
      if (attempt === maxRetries) throw lastError;
      const delay = baseDelay * Math.pow(2, attempt);
      console.error(`  ⚠️  Attempt ${attempt + 1}/${maxRetries + 1} failed: ${error.message}`);
      console.error(`  ⏳ Retrying in ${delay / 1000}s...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError!;
}

// ─── Vertex AI config & auth ──────────────────────────────────────────────────

const PROJECT_ID = 'christgrowth';
const LOCATION = 'us-central1';
const MODEL = 'gemini-2.5-flash-lite';

let googleAuthClient: GoogleAuth | null = null;

function getGoogleAuthClient(): GoogleAuth {
  if (!googleAuthClient) {
    if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
      const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
      credentials.private_key = credentials.private_key.replace(/\\n/g, '\n');
      googleAuthClient = new GoogleAuth({
        credentials,
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
      });
    } else {
      googleAuthClient = new GoogleAuth({
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
      });
    }
  }
  return googleAuthClient;
}

async function getVertexAIAccessToken(): Promise<string> {
  const auth = getGoogleAuthClient();
  const client = await auth.getClient();
  const tokenResponse = await client.getAccessToken();
  if (!tokenResponse.token) throw new Error('Failed to get access token from Google Auth');
  return tokenResponse.token;
}

// ─── Bible text helper ────────────────────────────────────────────────────────

function getChapterText(book: string, chapter: string): string {
  const verses = NLT_BIBLE[book]?.[chapter];
  if (!verses) throw new Error(`Chapter not found: ${book} ${chapter}`);
  return Object.entries(verses)
    .map(([verseNum, text]) => `${verseNum}. ${text}`)
    .join('\n');
}

// ─── Core tagging function ────────────────────────────────────────────────────

async function generateTagsForChapter(
  book: string,
  chapter: string,
  chapterText: string
): Promise<ChapterTags> {
  const chapterRef = `${book} ${chapter}`;

  const prompt = `You are tagging Bible chapters for a Christian app to help users find chapters that meet them where they are.

CHAPTER: ${chapterRef}
TEXT:
${chapterText}

════════════════════════════════════════
STEP 1 — REASON FIRST (required)
════════════════════════════════════════

Before tagging, answer these three questions. Be brief — 1-2 sentences each.

1. What is this chapter's primary purpose or message?
2. What specific type of person would genuinely benefit from reading this chapter?
3. Name 2-3 emotional states or life situations this chapter does NOT speak to.

Your tags must be consistent with your Step 1 answers. If you said a situation doesn't fit in Step 1, you cannot tag it in Step 2.

════════════════════════════════════════
STEP 2 — TAG
════════════════════════════════════════

Tag from the USER'S perspective. The question for every tag: "Would this chapter genuinely help someone in this state right now?"

CATEGORIES:
- TOPICS: Timeless themes worth studying. "Is this a substantive theme someone would gain from studying?"
- FEELINGS: Emotional state right now. "Would this chapter help someone feeling this today?" NOT whether the emotion appears in the text.
- GOING THROUGH: Ongoing situation or struggle. "Would this genuinely speak to someone in this situation?"

SCORING — only include tags that score 6 or above. Do not include anything below 6.
10 — Definitive passage. Every pastor points here first. (Psalm 23 → Afraid, Romans 8 → Shame, James 1 → Doubt)
8-9 — Directly and powerfully addresses this need. (Isaiah 40 → Burnout/9, Ruth 1 → Widowhood/10, Luke 15 → Prodigal/10)
6-7 — Meaningfully touches this need. Someone genuinely benefits even if not the primary focus. (Genesis 1 → Rest/6, Acts 2 → New Believer/7)
Below 6 — Do not include.

CAPS — do not exceed these limits:
- topics: max 8 tags
- feelings: max 5 tags
- goingThrough: max 6 tags

CATEGORY BOUNDARIES — each tag belongs to exactly one category:
- Shame → goingThrough ONLY (never feelings)
- Family → topics ONLY (never goingThrough)
- Crisis → only if the chapter helps someone in PERSONAL crisis, not because dramatic events occur in the text
- Unanswered Prayer → only if the chapter directly addresses prayers seeming unanswered, not just because prayer occurs
- Conflict → relational conflict between people, NOT military battles

NOT TAGS — these concepts do not exist in the taxonomy, do not use them:
Covenant, Promise, Sin, Creation, Awe, Purpose, Consecration, Purity, Redemptive History

ANXIOUS vs ANXIETY / LONELY vs LONELINESS:
- Anxious (feelings) = feeling anxious today. Anxiety (goingThrough) = ongoing anxiety disorder/chronic worry. Pick one, not both.
- Lonely (feelings) = feeling alone today. Loneliness (goingThrough) = prolonged isolation season. Pick one, not both.

════════════════════════════════════════
TAG DEFINITIONS
════════════════════════════════════════

TOPICS — only valid in "topics" array:
Faith — Trusting God is the central lesson or challenge. NOT chapters that merely mention belief.
Grace — God's unmerited favor is the main teaching. NOT any chapter where God acts kindly.
The Gospel — Directly presents Jesus's life, death, resurrection and what it means for humanity.
Love — Biblical love (for God, others, enemies) is a main theme. NOT chapters mentioning love in passing.
Prayer — Teaches or models prayer as central. NOT chapters where prayer briefly occurs.
Worship — Teaches what worship is, or is itself an act of praise (many Psalms). NOT background worship scenes.
Obedience — Obeying God is the central challenge or lesson, not just present.
Holiness — Being set apart for God, pursuing purity, living differently from the world.
Humility — Humility is taught, modeled, or contrasted with pride as a main theme.
Service — Serving others, using gifts for community, or sacrificial living is central.
Wisdom — Practical godly discernment and navigating life well according to God's principles.
Patience — Patient endurance and waiting on God. NOT chapters with a long timeline.
Peace — God's peace that passes understanding, not circumstantial calm.
Hope — Biblical hope as confidence in God's promises. NOT optimism or positive outcomes.
Comfort — God as comforter, or the chapter itself is words of divine comfort.
Perseverance — Explicitly calls believers to press on and not give up.
Suffering — Why suffering happens and the biblical perspective on pain. For study, not immediate crisis.
Guidance — How God leads and directs his people is central, not just present.
Community — Importance of church, fellowship, or living life together with other believers.
Family — What the Bible says about family relationships — parents, children, siblings. Topics ONLY.
Unity — Call to unity among believers, reconciliation, or breaking down division.
Justice — God's call to care for the poor and oppressed is central. NOT chapters mentioning fairness.
Mercy — God's compassion and the call to show mercy. NOT any chapter where God is kind.
Salvation — What salvation is, how it works, what it means to be saved.
Redemption — How God restores and transforms what was lost or broken.
Forgiveness — Receiving God's forgiveness or extending forgiveness to others.
Thankfulness — Gratitude and giving thanks is a central practice or teaching.
Contentment — Being satisfied in God regardless of circumstances. NOT chapters with happy outcomes.
Courage — Acting in faith despite fear. NOT just chapters where someone is brave.
Strength — True strength from God, power in weakness. NOT human strength.
Rest — Biblical rest, sabbath, ceasing from striving. NOT chapters where people sleep.
Doubt — Takes doubt seriously and moves toward trust. NOT chapters with uncertain outcomes.

FEELINGS — only valid in "feelings" array. Shame is NOT a feelings tag.
Joyful — Someone feeling joyful who wants to deepen or express it. Chapters overflowing with joy.
Peaceful — Someone feeling at peace who wants to understand its source in God.
Grateful — Someone feeling thankful wanting to express gratitude toward God.
Hopeful — Someone feeling hopeful who wants to anchor that hope in something solid.
Encouraged — Someone feeling uplifted who wants to build on that encouragement.
Content — Someone feeling satisfied and at rest in their current season.
Anxious — Feeling anxious TODAY, in this moment. Chapters that calm and redirect to God. NOT chronic anxiety.
Sad — Feeling sad right now. Chapters that acknowledge pain and point to God's nearness.
Angry — Feeling angry right now. Chapters giving space to anger while pointing toward God.
Frustrated — Feeling frustrated or stuck right now. Chapters offering perspective or redirection.
Overwhelmed — Feeling overwhelmed today. Chapters speaking to God's sufficiency at our limit.
Discouraged — Losing heart today. Chapters speaking to someone tempted to give up.
Confused — Feeling confused about what God is doing right now.
Lonely — Feeling alone TODAY, this moment. NOT prolonged isolation (use Loneliness).
Afraid — Feeling fear RIGHT NOW. Chapters pointing directly to God's protection and presence.
Numb — Feeling emotionally flat or disconnected. Chapters that gently reawaken.
Restless — Feeling unsettled or spiritually agitated today.
Uncertain — Unsure about the future or what lies ahead. Different from Confused (which is about now).

GOING THROUGH — only valid in "goingThrough" array:
Temptation — Actively struggling with temptation. Chapters helping someone resist, not just featuring temptation.
Grief — Processing grief over loss or death. Chapters giving space to grief and pointing to comfort.
Conflict — Navigating relational conflict with another person. NOT military battles.
Betrayal — Been betrayed by someone trusted. Chapters speaking to holding onto God when people fail you.
Heartbreak — Romantic heartbreak or painful end of a close relationship.
Trauma — For someone processing the lasting effects of deep harm — abuse, violence, devastating loss, or shattering events that have left wounds. Chapters about healing, God's presence in the aftermath, and restoration of the broken. Examples: Psalm 22 (abandoned, surrounded by enemies, crying out from the depths) → Trauma 8. Lamentations 1 (sitting in ruins after destruction, no one to comfort) → Trauma 9. Genesis 50 (Joseph forgiving his brothers after years of harm) → Trauma 8. NOT chapters about general suffering or hardship — Trauma is specifically about lasting wounds from harmful events.
Financial Stress — Under financial pressure. Chapters about God's provision. NOT chapters mentioning money.
Health Issues — Dealing with illness or chronic pain — own or a loved one's.
Major Decisions — Facing a significant life decision. Chapters about seeking God's will.
Spiritual Dryness — For someone who feels personally distant from God, unable to sense his presence or feel anything spiritually, in a prolonged dry season of faith. NOT chapters that feel procedurally dry or repetitive to read — the tag is about the reader's experience, not the chapter's content. NOT chapters about Israel's unfaithfulness or judgment. Leviticus rituals, census lists, and genealogies are not Spiritual Dryness chapters.
Unanswered Prayer — Wrestling with prayers seeming unanswered. NOT chapters where prayer merely occurs.
Addiction — Struggling with addiction or compulsive behavior. Chapters about freedom and God's power to deliver.
Depression — For someone in an ongoing season of depression — persistent low mood, hopelessness, inability to feel joy, or loss of will to continue. NOT sadness (use Sad for that). The Bible doesn't use the word depression but these chapters speak directly to it: Psalm 88 (crying out with no answer, darkness as only friend) → Depression 9. 1 Kings 19 (Elijah under the tree wanting to die) → Depression 10. Lamentations 3 (sitting in darkness, hope crushed) → Depression 8. Jonah 4 (wanting to die after disappointment) → Depression 7. Look for chapters where a person hits absolute bottom and God meets them there.
Anxiety — Ongoing anxiety disorder or chronic worry. NOT feeling anxious today (use Anxious).
Loneliness — Prolonged season of isolation, feeling unseen. NOT feeling alone today (use Lonely).
Divorce — Going through or recovering from divorce.
Shame — Chapters that directly speak to someone carrying personal shame or guilt about their own actions or identity — lifting it, restoring identity, removing condemnation. NOT chapters where characters sin or face judgment. NOT chapters where hardship or doubt is present. Score 6 is not enough certainty — only tag Shame if you are confident this chapter genuinely helps someone carrying personal shame. If there is any doubt at all, do not tag it.
Burnout — Chapters that directly invite someone depleted from overwork, caregiving, or sustained pressure to lay down their burdens and rest in God. NOT chapters where characters face hardship, suffering, or judgment. NOT chapters about waiting or enduring difficult circumstances. NOT chapters about perseverance through difficulty. NOT chapters calling people to love, serve, or live righteously — Matthew 5 and Romans 12 are commissioning chapters, not rest chapters. Only tag if the chapter's primary message is an explicit invitation to rest — not just that rest is possible, but that God is calling the weary to stop striving.
New Believer — Recently came to faith. Foundational chapters for understanding what it means to follow Jesus.
Seeking — Spiritually curious but not yet a believer. Chapters showing God is open to those who seek him.
Questioning Faith — Held faith but now seriously questioning it. Different from Seeking — this person believed and is now uncertain.
Prodigal — Walked away from faith and wants to return. Chapters about restoration and coming home to God.
Marriage — Married and wanting biblical wisdom or navigating a difficult season in marriage.
Parenting — Parent wanting guidance, encouragement, or wisdom in raising children.
Crisis — Helps someone whose personal life is falling apart right now — sudden emergency, devastating news, everything collapsing at once. NOT chapters where dramatic biblical events occur to characters in the story. Genesis 6-8 (the flood) is not a Crisis chapter even though it describes catastrophe. Genesis 19 (Sodom) is not a Crisis chapter. Ask: does this chapter help a person sitting in their own crisis today, or does it just describe a crisis that happened to someone in the Bible?
Loss of Loved One — Recently lost someone close through death. More specific than Grief.
Aging — Navigating growing older — own aging or caring for aging parents.
Illness — For someone dealing with serious or chronic illness — their own diagnosis, a frightening medical situation, or walking alongside someone who is sick. Examples: Psalm 41 (blessed is he who considers the sick; prayer from a sick bed) → Illness 9. 2 Kings 20 (Hezekiah's illness and healing) → Illness 9. John 9 (man born blind, suffering not punishment) → Illness 8. James 5 (anointing and prayer for the sick) → Illness 9. NOT chapters about general suffering — only when illness specifically is the context.
Singleness — For someone who is single and navigating that season — whether contentedly or with longing. Chapters that speak to wholeness, identity, and purpose outside of romantic relationship. Examples: 1 Corinthians 7 (Paul's teaching on singleness as a gift) → Singleness 10. Ruth 1 (Naomi and Ruth as women navigating life without husbands) → Singleness 7. Psalm 68 (God sets the lonely in families) → Singleness 7. NOT chapters that merely feature unmarried people — only chapters that speak meaningfully to the experience of singleness.
Widowhood — Lost a spouse through death. NOT characters cast out or abandoned — must be spousal death specifically.

════════════════════════════════════════
OUTPUT FORMAT
════════════════════════════════════════

Return ONLY valid JSON with a reasoning field followed by tags. The reasoning captures your Step 1 answers. Tags follow from the reasoning.

{
  "reasoning": {
    "purpose": "What this chapter is primarily about",
    "beneficiary": "Who specifically benefits from reading it",
    "doesNotAddress": "2-3 states or situations this chapter does NOT speak to"
  },
  "topics": [
    { "tag": "Faith", "score": 9 }
  ],
  "feelings": [
    { "tag": "Hopeful", "score": 8 }
  ],
  "goingThrough": [
    { "tag": "Grief", "score": 7 }
  ]
}`;

  const accessToken = await getVertexAIAccessToken();
  const url = `https://${LOCATION}-aiplatform.googleapis.com/v1/projects/${PROJECT_ID}/locations/${LOCATION}/publishers/google/models/${MODEL}:generateContent`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      contents: [{
        role: 'user',
        parts: [{ text: prompt }]
      }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 4096,
        responseMimeType: 'application/json'
      }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Vertex AI API error for ${chapterRef}: ${response.status} ${errorText}`);
  }

  const data = await response.json() as any;
  const finishReason = data.candidates?.[0]?.finishReason;
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text) {
    throw new Error(`No response text from AI for ${chapterRef} (finishReason: ${finishReason})`);
  }
  if (finishReason === 'MAX_TOKENS') {
    throw new Error(`Response truncated (MAX_TOKENS) for ${chapterRef}`);
  }

  // ── Parse JSON ──────────────────────────────────────────────────────────────

  let cleanedText = text.trim();
  cleanedText = cleanedText.replace(/```json\n?/g, '').replace(/```\n?/g, '');

  const firstBrace = cleanedText.indexOf('{');
  if (firstBrace > 0) cleanedText = cleanedText.substring(firstBrace);

  const lastBrace = cleanedText.lastIndexOf('}');
  if (lastBrace !== -1 && lastBrace < cleanedText.length - 1) {
    cleanedText = cleanedText.substring(0, lastBrace + 1);
  }

  cleanedText = cleanedText.replace(/[\x00-\x1F\x7F]/g, '');

  let raw: any;
  try {
    raw = JSON.parse(cleanedText);
  } catch {
    try {
      cleanedText = cleanedText
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/[\u2013\u2014]/g, '-');
      raw = JSON.parse(cleanedText);
    } catch (secondError: any) {
      console.error(`  Raw response (first 300 chars): ${text.substring(0, 300)}`);
      throw new Error(`Failed to parse JSON for ${chapterRef}: ${secondError.message}`);
    }
  }

  if (!Array.isArray(raw.topics)) throw new Error(`Missing topics array for ${chapterRef}`);
  if (!Array.isArray(raw.feelings)) throw new Error(`Missing feelings array for ${chapterRef}`);
  if (!Array.isArray(raw.goingThrough)) throw new Error(`Missing goingThrough array for ${chapterRef}`);

  // ── Validate and filter scored tags ────────────────────────────────────────

  const validTopics = new Set(TAG_CATEGORIES.topics);
  const validFeelings = new Set(TAG_CATEGORIES.feelings);
  const validGoingThrough = new Set(TAG_CATEGORIES.goingThrough);

  function validateScoredTags(arr: any[], validSet: Set<string>, category: string, cap: number): ScoredTag[] {
    const valid = arr.filter((item: any) => {
      if (typeof item !== 'object' || !item.tag || typeof item.score !== 'number') {
        console.log(`  ⚠️  Skipping malformed ${category} entry: ${JSON.stringify(item)}`);
        return false;
      }
      if (!validSet.has(item.tag)) {
        console.log(`  ⚠️  Skipping invalid ${category} tag: "${item.tag}"`);
        return false;
      }
      const floor = item.tag === 'Shame' || item.tag === 'Crisis' ? 8 : 5;
      if (item.score < floor) {
        console.log(`  ⚠️  Dropped below-floor ${category} tag: "${item.tag}" (score: ${item.score}, floor: ${floor})`);
        return false;
      }
      if (item.score > 10) {
        console.log(`  ⚠️  Skipping out-of-range score for "${item.tag}": ${item.score}`);
        return false;
      }
      return true;
    }).map((item: any) => ({
      tag: item.tag,
      score: Math.round(item.score)
    }));

    // Sort by score descending then enforce cap
    valid.sort((a, b) => b.score - a.score);
    if (valid.length > cap) {
      console.log(`  ⚠️  Capping ${category} from ${valid.length} to ${cap} tags`);
      return valid.slice(0, cap);
    }
    return valid;
  }

  const reasoning: Reasoning = {
    purpose: raw.reasoning?.purpose || '',
    beneficiary: raw.reasoning?.beneficiary || '',
    doesNotAddress: raw.reasoning?.doesNotAddress || ''
  };

  const tags: ChapterTags = {
    reasoning,
    topics: validateScoredTags(raw.topics, validTopics, 'topics', 8),
    feelings: validateScoredTags(raw.feelings, validFeelings, 'feelings', 5),
    goingThrough: validateScoredTags(raw.goingThrough, validGoingThrough, 'goingThrough', 6)
  };

  // Log reasoning so we can see why the model made its choices
  console.log(`  💭 Purpose: ${reasoning.purpose}`);
  console.log(`  👤 Helps: ${reasoning.beneficiary}`);
  console.log(`  ✗  Not: ${reasoning.doesNotAddress}`);

  return tags;
}

// ─── Stats helper ─────────────────────────────────────────────────────────────

function logStats(tags: ChapterTags): string {
  const total = tags.topics.length + tags.feelings.length + tags.goingThrough.length;
  const avgScore = total === 0 ? 0 : (
    [...tags.topics, ...tags.feelings, ...tags.goingThrough]
      .reduce((sum, t) => sum + t.score, 0) / total
  ).toFixed(1);
  return `${tags.topics.length} topics, ${tags.feelings.length} feelings, ${tags.goingThrough.length} goingThrough — ${total} total (avg score: ${avgScore})`;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('🏷️  Chapter Tags Generation Script (v2)');
  console.log('========================================\n');
  console.log(`Model:      ${MODEL}`);
  console.log(`Project:    ${PROJECT_ID}`);
  console.log(`Categories: 3 (Topics, Feelings, I'm Going Through)`);
  console.log(`Tags:       ${TAG_CATEGORIES.topics.length + TAG_CATEGORIES.feelings.length + TAG_CATEGORIES.goingThrough.length} total`);
  console.log(`Floor:      5 (tags below 5 dropped; Shame/Crisis require 8)`);
  console.log(`Caps:       8 topics / 5 feelings / 6 goingThrough\n`);

  const outputDir = path.join(__dirname, 'output');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  const outputFile = path.join(outputDir, 'chapter_tags.json');

  let existingTags: TagsOutput = {};
  if (fs.existsSync(outputFile)) {
    console.log('📂 Found existing progress file, resuming...\n');
    existingTags = JSON.parse(fs.readFileSync(outputFile, 'utf-8'));
  }

  const allChapters: Array<{ book: string; chapter: string; ref: string }> = [];
  for (const book of Object.keys(NLT_BIBLE)) {
    for (const chapter of Object.keys(NLT_BIBLE[book])) {
      allChapters.push({ book, chapter, ref: `${book} ${chapter}` });
    }
  }

  const alreadyProcessed = Object.keys(existingTags).length;
  console.log(`Total chapters:     ${allChapters.length}`);
  console.log(`Already processed:  ${alreadyProcessed}`);
  console.log(`Remaining:          ${allChapters.length - alreadyProcessed}\n`);

  let processedCount = alreadyProcessed;
  let errorCount = 0;

  for (const { book, chapter, ref } of allChapters) {
    if (existingTags[ref]) continue;

    try {
      console.log(`[${processedCount + 1}/${allChapters.length}] ${ref}`);

      const tags = await retryWithBackoff(async () => {
        const chapterText = getChapterText(book, chapter);
        return await generateTagsForChapter(book, chapter, chapterText);
      });

      existingTags[ref] = tags;
      fs.writeFileSync(outputFile, JSON.stringify(existingTags, null, 2));

      processedCount++;
      console.log(`  ✅ ${logStats(tags)}\n`);

      await new Promise(resolve => setTimeout(resolve, 1000));

    } catch (error: any) {
      errorCount++;
      console.error(`  ❌ FAILED after all retries for ${ref}: ${error.message}\n`);
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }

  console.log('========================================');
  console.log('✅ Generation Complete!');
  console.log(`Processed: ${processedCount}`);
  console.log(`Errors:    ${errorCount}`);
  console.log(`Output:    ${outputFile}`);
}

main().catch((error: any) => {
  console.error('Fatal error:', error);
  process.exit(1);
});