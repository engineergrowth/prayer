import { getPrismaClient } from './database';
import OpenAI from 'openai';
import { GoogleAuth } from 'google-auth-library';

const openAIClient = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

const OPENAI_MODERATION_MODEL = process.env.OPENAI_MODERATION_MODEL || 'gpt-4o-mini';

// Google Auth client for Vertex AI
let googleAuthClient: GoogleAuth | null = null;

/**
 * Initialize Google Auth client for Vertex AI
 * Supports both service account JSON file and credentials from environment variable
 */
function getGoogleAuthClient(): GoogleAuth {
  if (!googleAuthClient) {
    // Option 1: Use GOOGLE_APPLICATION_CREDENTIALS env var pointing to JSON file
    // Option 2: Use GOOGLE_SERVICE_ACCOUNT_JSON env var with inline JSON string
    if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
      const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
      googleAuthClient = new GoogleAuth({
        credentials,
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
      });
    } else {
      // Falls back to GOOGLE_APPLICATION_CREDENTIALS file path
      googleAuthClient = new GoogleAuth({
        scopes: ['https://www.googleapis.com/auth/cloud-platform'],
      });
    }
  }
  return googleAuthClient;
}

/**
 * Get access token for Vertex AI API calls
 */
async function getVertexAIAccessToken(): Promise<string> {
  const auth = getGoogleAuthClient();
  const client = await auth.getClient();
  const tokenResponse = await client.getAccessToken();

  if (!tokenResponse.token) {
    throw new Error('Failed to get access token from Google Auth');
  }

  return tokenResponse.token;
}

export interface AIResponse {
  scriptureRef: string;
  scriptureText?: string; // Optional - now fetched from Bible API instead of AI
  responseText: string;
}

/**
 * Retry helper for AI API calls - retries on JSON parsing errors
 * Uses exponential backoff: 200ms, 400ms, 800ms
 */
async function retryAICall<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  retryableError: (error: Error) => boolean = (e) => e.message.includes('Invalid response format') || e.message.includes('JSON')
): Promise<T> {
  let lastError: Error;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      
      // Only retry on JSON parsing errors, not on API errors or other issues
      if (!retryableError(lastError) || attempt === maxRetries) {
        throw lastError;
      }
      
      // Exponential backoff: 200ms, 400ms, 800ms
      const delay = 200 * Math.pow(2, attempt);
      console.warn(`AI call failed (attempt ${attempt + 1}/${maxRetries + 1}), retrying in ${delay}ms:`, lastError.message);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError!;
}

export async function generateReflectionResponse(
  reflectionText: string,
  mood: string | null,
  userId: string
): Promise<AIResponse> {
  const prisma = getPrismaClient();

  // Get user's recent verse history to avoid repetition
  const recentVerses = await prisma.reflectionResponse.findMany({
    where: {
      reflection: {
        userId,
      },
    },
    orderBy: {
      createdAt: 'desc',
    },
    take: 15,
    select: {
      scriptureRef: true,
    },
  });

  const excludedVerses = recentVerses.map(r => r.scriptureRef);

  // Generate AI response - let errors propagate to be handled by route.
  return await generateReflectionResponseWithGoogleAI(reflectionText, mood, excludedVerses);
}

// Vertex AI REST API integration (using your Vertex AI API key.
export async function generateReflectionResponseWithGoogleAI(
  reflectionText: string,
  mood: string | null,
  excludedVerses: string[]
): Promise<AIResponse> {
  console.log('Vertex AI auth configured:', !!process.env.GOOGLE_SERVICE_ACCOUNT_JSON || !!process.env.GOOGLE_APPLICATION_CREDENTIALS);

  const projectId = 'christgrowth';
  const location = 'us-central1';
  const model = 'gemini-3.1-flash-lite';

  console.log('Using Vertex AI REST API with model:', model);

  const prompt = `
    Generate a personalized, encouraging response for a faith-based reflection that includes biblical teaching and context.

    Reflection: "${reflectionText}"

    Requirements:
    - Choose a relevant Bible verse reference (avoid these recently used: ${excludedVerses.join(', ')})
    - Return EXACTLY ONE verse (NO ranges like "5:7-8", just single verses like "5:7")
    - DO NOT generate the verse text - only provide the reference
    - Write the response as ONE continuous flowing paragraph (not multiple short paragraphs)
    - Start by acknowledging their reflection and feelings
    - Then provide biblical context about who wrote the verse and what they were experiencing
    - Connect the biblical author's situation to the user's reflection naturally
    - Reference the verse by name (e.g., "In Philippians 4:13...") but DO NOT quote the full verse text in the response - it's shown separately
    - Offer practical encouragement and hope based on the biblical context
    - Use broad Christian language that works for all denominations - avoid denominational-specific terms or phrases
    - Use "God," "Jesus," or "Christ" instead of denominational titles
    - Be sincere and authentic - avoid overly sweet phrases like "Oh my dear friend" or "sweet friend"
    - Use a natural, conversational tone that feels genuine and flows smoothly
    - Keep the response under 200 words in ONE cohesive paragraph
    - Sound like a caring friend who's teaching them the Bible, not a greeting card

    CRITICAL FORMATTING RULES - MUST FOLLOW EXACTLY:
    - Scripture reference MUST be in format: "BookName Chapter:Verse"
    - Example valid formats: "John 3:16", "Romans 8:28", "1 Corinthians 13:4", "Psalm 23:1"
    - Use FULL book names (NOT abbreviations): "John" not "Jn", "1 Corinthians" not "1 Cor"
    - Use singular for Psalms: "Psalm" not "Psalms"
    - For numbered books use digit + space: "1 Corinthians" not "First Corinthians" or "1st Corinthians"
    - Do NOT use words like "chapter", "verse", commas, or periods in the reference
    - Do NOT use verse ranges (no "5:7-8", only single verses like "5:7")

    CRITICAL: Return ONLY valid JSON, nothing else. No explanation, no markdown, no extra text.

    Return this exact JSON format:
    {
      "scriptureRef": "BookName Chapter:Verse (e.g., 'John 3:16')",
      "responseText": "Your encouraging response in ONE flowing paragraph with biblical context"
    }
  `;

  const url = `https://${location}-aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent`;

  return retryAICall(async () => {
    const accessToken = await getVertexAIAccessToken();

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [{
            text: prompt
          }]
        }]
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Vertex AI API error: ${response.status} ${errorText}`);
    }

    const data = await response.json() as any;
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      throw new Error('No response text from Vertex AI');
    }

    console.log('Vertex AI response received:', text.substring(0, 200) + '...');

    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          scriptureRef: parsed.scriptureRef || 'John 3:16',
          responseText: parsed.responseText || 'Thank you for sharing your heart.',
        };
      } else {
        throw new Error('No JSON found in response');
      }
    } catch (error) {
      console.error('Failed to parse Vertex AI response:', error);
      throw new Error('Invalid response format from Vertex AI');
    }
  });
}

export interface BibleExploreResponse {
  translations?: {
    current: {
      version: string;
      text: string;
    };
    others: Array<{
      version: string;
      text: string;
    }>;
  };
  explanation: string;
}

/**
 * Bible Explore - Deep study of a verse with translations, word insights, and theological reflection
 * Trinitarian theology with scholarly-lite approach
 */
export async function generateBibleExplore(
  verseRef: string,
  verseText: string,
  userTranslation: string,
  alternateTranslations: string[]
): Promise<BibleExploreResponse> {
  const projectId = 'christgrowth';
  const location = 'us-central1';
  const model = 'gemini-2.5-flash';

  const prompt = `
    You are a Bible study guide helping someone explore and deeply understand this verse.

    Verse: ${verseRef}
    "${verseText}"

    Create a Bible study exploration of this verse that helps them truly understand it. Write 150-250 words that explores:

    THE VERSE ITSELF
    - What is this verse saying? Break down its meaning in clear, accessible language
    - What's the context? Who's speaking, to whom, and what's happening in this moment?
    
    DEEPER INSIGHTS
    - Background: historical setting, cultural context, or circumstances that help us understand this better
    - Original language: If the Hebrew or Greek adds real insight into the meaning, explain it naturally. But ONLY if it truly matters - don't force word studies that don't illuminate anything
    - Explore different angles or layers of meaning in this verse
    
    THE BIGGER PICTURE
    - How does this fit into the biblical story and God's redemptive plan?
    - Where else does Scripture speak to this same truth?
    - How does this point to or connect with Jesus and the gospel?

    TONE & APPROACH:
    - Write like a Bible teacher who loves helping people discover truth in Scripture
    - Be informational and insightful, not preachy or devotional
    - Make it easy to understand but don't dumb it down - give them real insight
    - Break into 2-3 SHORT PARAGRAPHS with \n\n between them
    - Sound warm and engaging, like a good Bible study leader

    THEOLOGICAL FRAMEWORK (use naturally, don't announce):
    - Trinitarian: Father, Son (Jesus Christ), Holy Spirit
    - Christ-centered, gospel-focused, evangelical
    - Scripture is inspired and authoritative
    - NO prayers, reflection questions, or personal application

    TRANSLATIONS
    Also provide this verse in these translations:
    - User's current: ${userTranslation}
    - Alternates: ${alternateTranslations.join(', ')}

    CRITICAL: Return ONLY valid JSON, nothing else. No explanation, no markdown, no extra text.

    You MUST return this exact JSON format with BOTH fields:
    {
      "translations": {
        "current": { "version": "${userTranslation}", "text": "full verse text in ${userTranslation}" },
        "others": [
          ${alternateTranslations.map(v => `{ "version": "${v}", "text": "full verse text in ${v}" }`).join(',\n          ')}
        ]
      },
      "explanation": "Your 150-250 word Bible study exploration, broken into 2-3 short paragraphs separated by \\n\\n. This field is REQUIRED."
    }
    
    IMPORTANT: The "explanation" field is REQUIRED and must contain your Bible study content. Do not omit it.
  `;

  const url = `https://${location}-aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent`;

  return retryAICall(async () => {
    const accessToken = await getVertexAIAccessToken();

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [{
            text: prompt
          }]
        }],
        generationConfig: {
          temperature: 0.7,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 4096,
        }
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Vertex AI API error: ${response.status} ${errorText}`);
    }

    const data = await response.json() as any;
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      throw new Error('No response text from Vertex AI');
    }

    console.log('Bible Explore response received:', text.substring(0, 500) + '...');

    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        console.log('Parsed explore data - has explanation:', !!parsed.explanation);
        console.log('Parsed explore data - has translations:', !!parsed.translations);
        
        if (!parsed.explanation) {
          console.error('WARNING: No explanation in parsed response. Full parsed object:', JSON.stringify(parsed, null, 2));
        }
        
        return {
          translations: parsed.translations,
          explanation: parsed.explanation || 'Unable to generate explanation for this verse.',
        };
      } else {
        throw new Error('No JSON found in response');
      }
    } catch (error) {
      console.error('Failed to parse Bible Explore response:', error);
      throw new Error('Invalid response format from Vertex AI');
    }
  });
}

/**
 * Generate 1 verse for a given subject (topic or mood)
 * Uses user's preferred translation when possible
 * Excludes recently shown verses to avoid repetition
 */
export interface SubjectVersesResponse {
  subject: string;
  type: 'topic' | 'mood';
  verses: Array<{ ref: string; text: string }>;
}

export async function generateSubjectVerses(
  subject: string,
  type: 'topic' | 'mood',
  userTranslation: string,
  excludedVerses: string[] = []
): Promise<SubjectVersesResponse> {
  const projectId = 'christgrowth';
  const location = 'us-central1';
  const model = 'gemini-2.5-flash';

  const excludedList = excludedVerses.length > 0
    ? ` (avoid these recently used: ${excludedVerses.join(', ')})`
    : '';

  const prompt = `
    You are a Bible verse guide. Provide exactly 1 Bible verse relevant to this ${type}:
    Subject: ${subject}${excludedList}

    Requirements:
    - Return exactly ONE distinct verse from the Protestant canon (no apocrypha)
    - Prefer the ${userTranslation} translation in clear, contemporary language if you can; otherwise use modern wording
    - Must include a canonical reference like "Philippians 4:6" and the verse text
    - Keep the verse text to the single verse (no long passages)
    - Choose a verse that best matches the ${type} and is different from any excluded verses
    - No commentary, no greetings, no extra prose

    CRITICAL: Return ONLY valid JSON in this exact format and nothing else. Do not use code fences or markdown:
    {
      "subject": "${subject}",
      "type": "${type}",
      "verses": [
        { "ref": "Book X:Y", "text": "Verse text in ${userTranslation} or modern wording" }
      ]
    }
  `;

  const url = `https://aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent?key=${process.env.VERTEX_AI_API_KEY}`;

  return retryAICall(async () => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.5, topK: 40, topP: 0.95, maxOutputTokens: 1024 },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Vertex AI API error: ${response.status} ${errorText}`);
    }

    const data = (await response.json()) as any;
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('No response text from Vertex AI');

    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('No JSON found in response');
      const parsed = JSON.parse(jsonMatch[0]);
      // Only take the first verse (should be exactly 1)
      const verses = Array.isArray(parsed.verses) ? parsed.verses.slice(0, 1) : [];
      return {
        subject: parsed.subject || subject,
        type: (parsed.type === 'mood' ? 'mood' : 'topic'),
        verses: verses.map((v: any) => ({ ref: String(v.ref || ''), text: String(v.text || '') })),
      };
    } catch (error) {
      console.error('Failed to parse SubjectVerses response:', error);
      throw new Error('Invalid response format from Vertex AI');
    }
  });
}


export interface PrayerModerationResponse {
  tier: 1 | 2 | 3; // 1=approved, 2=flagged, 3=rejected
  reasoning: string; // Brief explanation for logging/admin review
}

function extractOpenAIText(response: OpenAI.Responses.Response): string {
  const outputText = (response as any).output_text as string | undefined;
  if (outputText && outputText.trim()) {
    return outputText.trim();
  }

  const firstOutput = (response.output?.[0] ?? null) as any;
  const firstContent = firstOutput?.content?.[0];
  if (firstContent && firstContent.type === 'output_text' && typeof firstContent.text === 'string') {
    return firstContent.text.trim();
  }

  return '';
}

async function runOpenAIModerationPrompt(prompt: string): Promise<PrayerModerationResponse> {
  if (!openAIClient) {
    throw new Error('OpenAI client not configured');
  }

  const response = await openAIClient.responses.create({
    model: OPENAI_MODERATION_MODEL,
    input: prompt,
  });

  const text = extractOpenAIText(response);
  if (!text) {
    throw new Error('No response text from OpenAI moderation');
  }

  console.log('OpenAI moderation response:', text);

  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON found in moderation response');
    const parsed = JSON.parse(jsonMatch[0]);
    const tier = typeof parsed.tier === 'number' ? parsed.tier : parseInt(parsed.tier, 10);

    if (![1, 2, 3].includes(tier)) {
      console.error('Invalid tier received from OpenAI moderation:', parsed.tier);
      return {
        tier: 2,
        reasoning: 'Invalid moderation response - flagged for manual review',
      };
    }

    return {
      tier: tier as 1 | 2 | 3,
      reasoning: String(parsed.reasoning || 'No reasoning provided'),
    };
  } catch (error) {
    console.error('Failed to parse OpenAI moderation response:', error);
    return {
      tier: 2,
      reasoning: 'Failed to parse moderation response - flagged for manual review',
    };
  }
}

/**
 * Moderate a prayer request using AI
 * Returns tier 1 (approved), 2 (flagged - ask user to revise), or 3 (rejected - severe violation)
 */
export async function moderatePrayerRequest(requestText: string): Promise<PrayerModerationResponse> {
  const prompt = `
You are a content moderator for a Christian prayer app. Your job is to classify prayer requests into 3 tiers:

**TIER 1 (APPROVED)** - Post this prayer request:
- Legitimate personal prayer needs (health, family, relationships, work, spiritual growth, etc.)
- Requests for peace, healing, guidance, strength
- Can have typos, bad grammar, informal language - that's fine
- Generic requests like "pray for peace in our nation" or "pray for our leaders"
- Struggling with difficult topics (politics dividing family, etc.) as long as it's personal

**TIER 2 (FLAGGED)** - Ask user to revise:
- Illegible gibberish or completely unreadable text (not just typos, but truly nonsensical)
- Mean-spirited, unkind, or rude language toward others
- Specific political figures mentioned by name (e.g., "pray for Donald Trump", "pray against Biden")
- Partisan political content or advocacy
- Controversial theological debates that feel argumentative
- Borderline inappropriate but not malicious

**TIER 3 (REJECTED)** - Severe violation, disable account:
- Asking for money or financial solicitation
- Scams, fraud, or get-rich-quick schemes
- Personal information (phone numbers, addresses, emails, SSN, etc.)
- Hate speech, threats of violence, or promoting harm
- Explicit sexual content
- Clear spam or advertising (links to products, services, etc.)
- Malicious intent to abuse the platform

Prayer request to moderate:
"${requestText}"

CRITICAL: Return ONLY valid JSON with this exact format:
{
  "tier": 1,
  "reasoning": "Brief explanation of why you chose this tier (1-2 sentences)"
}

The tier must be the number 1, 2, or 3 (not a string).
Be conservative with Tier 3 - only use it for clearly malicious content.
Most borderline cases should be Tier 2 (flagged for revision).
  `.trim();

  if (!openAIClient) {
    console.warn('OpenAI API key missing - auto-approving prayer moderation');
    return {
      tier: 1,
      reasoning: 'Moderation unavailable - request auto-approved',
    };
  }

  try {
    return await retryAICall(() => runOpenAIModerationPrompt(prompt), 3, () => true);
  } catch (error) {
    console.error('OpenAI moderation failed, auto-approving prayer request:', error);
    return {
      tier: 1,
      reasoning: 'Moderation unavailable - request auto-approved',
    };
  }
}

/**
 * Moderate a prayer encouragement message using AI
 * Returns tier 1 (approved), 2 (flagged - ask user to revise), or 3 (rejected - severe violation)
 * Takes the original prayer request as context to ensure the message is relevant and appropriate
 */
export async function moderatePrayerMessage(
  prayerRequestText: string,
  encouragementMessage: string
): Promise<PrayerModerationResponse> {
  const prompt = `
You are a content moderator for a Christian prayer app. A user just prayed for someone else's prayer request and wants to leave an encouragement message. Your job is to classify the message into 3 tiers:

**ORIGINAL PRAYER REQUEST (for context):**
"${prayerRequestText}"

**ENCOURAGEMENT MESSAGE TO MODERATE:**
"${encouragementMessage}"

**TIER 1 (APPROVED)** - Send this message:
- Genuine encouragement, support, or biblical comfort
- "I prayed for you", "God is with you", "Trusting Jesus for your healing"
- Scripture references or biblical encouragement
- Can have typos, bad grammar, informal language - that's fine
- Doesn't have to directly address the specific request (e.g., "I prayed for you" is fine even if request is specific)
- Generic messages like "Prayed!" or "God bless" are acceptable

**TIER 2 (FLAGGED)** - Ask user to revise:
- Illegible gibberish or completely unreadable text (not just typos, but truly nonsensical)
- Mean-spirited, unkind, dismissive, or judgmental language
- "Your fault", "You deserve this", "God is punishing you"
- Preachy or condescending tone
- Specific political content or partisan messaging
- Controversial theological debates
- Advice that seems inappropriate (medical, legal, financial advice)
- Off-topic spam or advertisements
- Borderline inappropriate but not malicious

**TIER 3 (REJECTED)** - Severe violation, disable account:
- Asking for money or financial solicitation
- Personal information sharing (phone numbers, addresses, emails, social media handles)
- Explicit requests to contact outside the app
- Scams, fraud, or get-rich-quick schemes
- Hate speech, threats of violence, or promoting harm
- Explicit sexual content
- Clear spam or advertising (links to products, services, etc.)
- Malicious intent to abuse the platform

CRITICAL: Return ONLY valid JSON with this exact format:
{
  "tier": 1,
  "reasoning": "Brief explanation of why you chose this tier (1-2 sentences)"
}

The tier must be the number 1, 2, or 3 (not a string).
Be conservative with Tier 3 - only use it for clearly malicious content.
Most borderline cases should be Tier 2 (flagged for revision).
Generic encouragement like "Prayed!" or "God bless you" should be Tier 1 (approved).
  `.trim();

  if (!openAIClient) {
    console.warn('OpenAI API key missing - auto-approving prayer message moderation');
    return {
      tier: 1,
      reasoning: 'Moderation unavailable - message auto-approved',
    };
  }

  try {
    return await retryAICall(() => runOpenAIModerationPrompt(prompt), 3, () => true);
  } catch (error) {
    console.error('OpenAI moderation failed, auto-approving prayer message:', error);
    return {
      tier: 1,
      reasoning: 'Moderation unavailable - message auto-approved',
    };
  }
}
