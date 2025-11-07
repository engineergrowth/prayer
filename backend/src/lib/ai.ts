import { getPrismaClient } from './database';

export interface AIResponse {
  scriptureRef: string;
  scriptureText: string;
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

  // Generate AI response - let errors propagate to be handled by route
  return await generateReflectionResponseWithGoogleAI(reflectionText, mood, excludedVerses);
}

// Vertex AI REST API integration (using your Vertex AI API key)
export async function generateReflectionResponseWithGoogleAI(
  reflectionText: string,
  mood: string | null,
  excludedVerses: string[]
): Promise<AIResponse> {
  console.log('Vertex AI API Key exists:', !!process.env.VERTEX_AI_API_KEY);

  const projectId = 'gen-lang-client-0817718377';
  const location = 'us-central1';
  const model = 'gemini-2.5-flash-lite';

  console.log('Using Vertex AI REST API with model:', model);

  const prompt = `
    Generate a personalized, encouraging response for a faith-based reflection that includes biblical teaching and context.

    Reflection: "${reflectionText}"

    Requirements:
    - Provide a relevant Bible verse in modern, easy-to-understand English (avoid these recently used: ${excludedVerses.join(', ')})
    - Use contemporary language for the verse text - no "thee," "thou," or archaic phrasing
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

    CRITICAL: Return ONLY valid JSON, nothing else. No explanation, no markdown, no extra text.

    Return this exact JSON format:
    {
      "scriptureRef": "Book Chapter:Verse",
      "scriptureText": "The actual verse text",
      "responseText": "Your encouraging response in ONE flowing paragraph with biblical context"
    }
  `;

  const url = `https://aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent?key=${process.env.VERTEX_AI_API_KEY}`;

  return retryAICall(async () => {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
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
          scriptureText: parsed.scriptureText || 'For God so loved the world...',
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
  const projectId = 'gen-lang-client-0817718377';
  const location = 'us-central1';
  const model = 'gemini-2.5-flash-lite';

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

  const url = `https://aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent?key=${process.env.VERTEX_AI_API_KEY}`;

  return retryAICall(async () => {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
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

// Background (deterministic, neutral context only)
export interface BibleBackgroundResponse {
  literaryGenre: string;
  bookStructure: string;
  textualContext: string;
  historicalContext: string;
  crossReferences?: string[];
  studyQuestions: string[];
  reflectionQuestions?: string[];
  debatedPoints?: Array<{ topic: string; summary: string }>;
}

export async function generateBibleBackground(
  verseRef: string,
  verseText: string,
  bookFacts: Record<string, any>,
  allowedCrossRefs: string[]
): Promise<BibleBackgroundResponse> {
  const projectId = 'gen-lang-client-0817718377';
  const location = 'us-central1';
  const model = 'gemini-2.5-flash-lite';

  const prompt = `
You are a Bible study assistant for Trinitarian Protestant Christians (evangelical and non-denominational).
Provide neutral, factual background to help readers begin study of a Bible verse.
Do not interpret, apply, or express opinions. Do not include lexical/word studies.

CRITICAL: Determine literary genre based on the BOOK the verse is from. Use these classifications:
- Law/Torah: Genesis, Exodus, Leviticus, Numbers, Deuteronomy
- Historical Narrative: Joshua, Judges, Ruth, 1 Samuel, 2 Samuel, 1 Kings, 2 Kings, 1 Chronicles, 2 Chronicles, Ezra, Nehemiah, Esther
- Poetry: Psalms, Song of Songs (Song of Solomon)
- Wisdom Literature: Proverbs, Ecclesiastes, Job
- Prophecy: Isaiah, Jeremiah, Lamentations, Ezekiel, Daniel (prophetic sections), Hosea, Joel, Amos, Obadiah, Jonah, Micah, Nahum, Habakkuk, Zephaniah, Haggai, Zechariah, Malachi
- Gospel: Matthew, Mark, Luke, John
- Epistolary (Letter): Romans, 1 Corinthians, 2 Corinthians, Galatians, Ephesians, Philippians, Colossians, 1 Thessalonians, 2 Thessalonians, 1 Timothy, 2 Timothy, Titus, Philemon, Hebrews, James, 1 Peter, 2 Peter, 1 John, 2 John, 3 John, Jude
- Apocalyptic: Daniel (apocalyptic sections), Revelation

Return ONLY JSON with these fields (no extra text; do not use code fences or markdown):
{
  "bookStructure": "1–2 sentences describing where this verse fits within the book's structure or thematic section (e.g., 'This verse appears in the section on [theme]', 'Part of [larger passage/teaching]', 'Within the narrative about [event]'). If uncertain, write 'Placement within book structure is not clearly specified.'",
  "textualContext": "2–3 hedged sentences about author, audience, purpose, and placement within the book (e.g., 'evangelical scholars commonly note…', 'often understood as…', 'not specified'). Avoid exact years.",
  "historicalContext": "2–3 hedged sentences about cultural/political/geographical setting and broad timeframe if commonly noted (e.g., 'commonly dated to…', 'some place earlier/later'). Avoid precise dating unless near‑universal; still hedge. If specific historical context is not available, write 'Historical context for this passage is not widely documented' rather than saying it doesn't exist.",
  "crossReferences": ["Book X:Y", "Book A:B–C"],
  "studyQuestions": ["4–6 neutral, research‑inviting prompts with no application"],
  "reflectionQuestions": ["4–6 devotional prompts that invite personal reflection without imposing interpretation"],
  "debatedPoints": [{"topic": "string", "summary": "1–2 sentence neutral description of commonly noted debate among evangelical scholars, if applicable"}]
}

Updated JSON schema (ASCII-only; prefer this exact shape over any earlier example):
{
  "bookStructure": "1-2 sentences describing where this verse fits within the book's structure or thematic section (e.g., 'Appears within [theme]', 'Part of [larger passage/teaching]', 'Within the narrative about [event]'). If uncertain, write 'Placement within book structure is not clearly specified.'",
  "textualContext": "2-3 hedged sentences about author, audience, purpose, and placement within the book (e.g., 'commonly noted...', 'often understood as...', 'not specified'). Avoid exact years.",
  "historicalContext": "2-3 hedged sentences about cultural/political/geographical setting and broad timeframe if commonly noted (e.g., 'commonly dated to...', 'some place earlier/later'). Avoid precise dating unless near-universal; still hedge. If specific historical context is not available, write 'Historical context for this passage is not widely documented' rather than saying it doesn't exist.",
  "crossReferences": ["Book X:Y", "Book A:B-C"],
  "studyQuestions": ["4-6 neutral, research-inviting prompts with no application"],
  "reflectionQuestions": ["4-6 devotional prompts that invite personal reflection without imposing interpretation"],
  "debatedPoints": [{"topic": "string", "summary": "1-2 sentence neutral description of commonly noted debate among Protestant scholars, if applicable"}]
}


Strict Rules:
- Use ONLY the provided Book Facts. If a detail is not present, write "not specified" (do not guess).
- CrossReferences: choose 0–4 from Allowed Cross References ONLY. If none apply, return an empty array or omit the field.
- StudyQuestions: Write 4–6 neutral, academic prompts like "What is noted about…", "Where does this fit within…", "Which passages elsewhere echo…?" Never ask for personal application. ONLY include if you can craft meaningful study questions. If unsure or questions would be forced/generic, return an empty array or omit the field entirely.
- ReflectionQuestions: Write 4–6 devotional/applicational prompts that invite personal reflection WITHOUT imposing specific interpretation. Examples: "How might this verse comfort you when facing [situation]?", "What does this reveal about God's character that encourages you today?", "When in your life might you need to remember this truth?", "How could this passage change the way you view [common struggle]?". ONLY include if you can craft meaningful reflection prompts. If unsure or questions would be forced/generic, return an empty array or omit the field entirely.
- DebatedPoints: Include 0–3 items ONLY if the debate is commonly noted among evangelical scholars. If none apply, return an empty array or omit the field. Avoid skeptical framings (e.g., 'did not happen'). Prefer hedged phrasing: 'many… others…'.
- No opinions, preaching, or lexical/word studies in study sections.

Additional Guidance:
- Do NOT force a fixed number of questions. Include studyQuestions and reflectionQuestions only when they are genuinely meaningful for this specific verse. If the verse is brief or lacks sufficient context, return an empty array or omit the field.
- ReflectionQuestions tone: warm, pastoral, and caring (similar to the reflections feature), concise and considerate.
- DebatedPoints: consider commonly noted debates within broader Protestant scholarship (evangelical and non-denominational), not limited to a single subtradition.
- Style: Vary sentence openings in bookStructure/textualContext/historicalContext. Avoid repeating phrases like "This verse..." in consecutive sentences.

Verse: ${verseRef}
Text: "${verseText}"
Book Facts: ${JSON.stringify(bookFacts)}
Allowed Cross References: ${JSON.stringify(allowedCrossRefs)}
`;

  const url = `https://aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent?key=${process.env.VERTEX_AI_API_KEY}`;

  return retryAICall(async () => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          topK: 1,
          topP: 0.9,
          maxOutputTokens: 1024,
        },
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
      
      // Derive literary genre directly from book name (factual, no AI needed)
      const bookMatch = verseRef.match(/^[^0-9:]+/);
      const bookName = (bookMatch ? bookMatch[0] : verseRef).trim();
      
      const bookToGenre: Record<string, string> = {
        // Law/Torah
        'Genesis': 'Law/Torah', 'Exodus': 'Law/Torah', 'Leviticus': 'Law/Torah', 
        'Numbers': 'Law/Torah', 'Deuteronomy': 'Law/Torah',
        // Historical Narrative
        'Joshua': 'Historical Narrative', 'Judges': 'Historical Narrative', 'Ruth': 'Historical Narrative',
        '1 Samuel': 'Historical Narrative', '2 Samuel': 'Historical Narrative',
        '1 Kings': 'Historical Narrative', '2 Kings': 'Historical Narrative',
        '1 Chronicles': 'Historical Narrative', '2 Chronicles': 'Historical Narrative',
        'Ezra': 'Historical Narrative', 'Nehemiah': 'Historical Narrative', 'Esther': 'Historical Narrative',
        // Poetry
        'Psalms': 'Poetry', 'Psalm': 'Poetry', 'Song of Songs': 'Poetry', 'Song of Solomon': 'Poetry',
        // Wisdom Literature
        'Proverbs': 'Wisdom Literature', 'Ecclesiastes': 'Wisdom Literature', 'Job': 'Wisdom Literature',
        // Prophecy
        'Isaiah': 'Prophecy', 'Jeremiah': 'Prophecy', 'Lamentations': 'Prophecy', 'Ezekiel': 'Prophecy',
        'Daniel': 'Prophecy', 'Hosea': 'Prophecy', 'Joel': 'Prophecy', 'Amos': 'Prophecy',
        'Obadiah': 'Prophecy', 'Jonah': 'Prophecy', 'Micah': 'Prophecy', 'Nahum': 'Prophecy',
        'Habakkuk': 'Prophecy', 'Zephaniah': 'Prophecy', 'Haggai': 'Prophecy', 'Zechariah': 'Prophecy', 'Malachi': 'Prophecy',
        // Gospel
        'Matthew': 'Gospel', 'Mark': 'Gospel', 'Luke': 'Gospel', 'John': 'Gospel',
        // Epistolary (Letter)
        'Romans': 'Epistolary (Letter)', '1 Corinthians': 'Epistolary (Letter)', '2 Corinthians': 'Epistolary (Letter)',
        'Galatians': 'Epistolary (Letter)', 'Ephesians': 'Epistolary (Letter)', 'Philippians': 'Epistolary (Letter)',
        'Colossians': 'Epistolary (Letter)', '1 Thessalonians': 'Epistolary (Letter)', '2 Thessalonians': 'Epistolary (Letter)',
        '1 Timothy': 'Epistolary (Letter)', '2 Timothy': 'Epistolary (Letter)', 'Titus': 'Epistolary (Letter)',
        'Philemon': 'Epistolary (Letter)', 'Hebrews': 'Epistolary (Letter)', 'James': 'Epistolary (Letter)',
        '1 Peter': 'Epistolary (Letter)', '2 Peter': 'Epistolary (Letter)', '1 John': 'Epistolary (Letter)',
        '2 John': 'Epistolary (Letter)', '3 John': 'Epistolary (Letter)', 'Jude': 'Epistolary (Letter)',
        // Apocalyptic
        'Revelation': 'Apocalyptic'
      };
      
      // Get genre directly from book name (100% consistent, no AI variance)
      const genre = bookToGenre[bookName] || 'Historical Narrative'; // Default to most common

      const resp: BibleBackgroundResponse = {
        literaryGenre: genre,
        bookStructure: String(parsed.bookStructure || 'Placement within book structure is not clearly specified.'),
        textualContext: String(parsed.textualContext || ''),
        historicalContext: String(parsed.historicalContext || 'Historical context for this passage is not widely documented.'),
        studyQuestions: [], // Initialize as empty, populate only if meaningful questions exist
      };
      if (Array.isArray(parsed.crossReferences)) {
        resp.crossReferences = parsed.crossReferences.slice(0, 4).map((r: any) => String(r));
      }
      if (Array.isArray(parsed.studyQuestions) && parsed.studyQuestions.length > 0) {
        resp.studyQuestions = parsed.studyQuestions.slice(0, 8).map((q: any) => String(q));
      }
      if (Array.isArray(parsed.reflectionQuestions) && parsed.reflectionQuestions.length > 0) {
        resp.reflectionQuestions = parsed.reflectionQuestions.slice(0, 8).map((q: any) => String(q));
      }
      if (Array.isArray(parsed.debatedPoints)) {
        resp.debatedPoints = parsed.debatedPoints.slice(0, 3).map((p: any) => ({
          topic: String(p.topic || ''),
          summary: String(p.summary || ''),
        }));
      }
      return resp;
    } catch (e) {
      console.error('Failed to parse Bible Background response:', e);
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
  const projectId = 'gen-lang-client-0817718377';
  const location = 'us-central1';
  const model = 'gemini-2.5-flash-lite';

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

/**
 * Generate 1 chapter for a given subject (topic or mood)
 * Returns chapter reference only (no full chapter text - too long)
 * Excludes recently shown chapters to avoid repetition
 */
export interface SubjectChaptersResponse {
  subject: string;
  type: 'topic' | 'mood';
  chapters: Array<{ ref: string }>;
}

export async function generateSubjectChapters(
  subject: string,
  type: 'topic' | 'mood',
  userTranslation: string,
  excludedChapters: string[] = []
): Promise<SubjectChaptersResponse> {
  const projectId = 'gen-lang-client-0817718377';
  const location = 'us-central1';
  const model = 'gemini-2.5-flash-lite';

  const excludedList = excludedChapters.length > 0
    ? ` (avoid these recently used: ${excludedChapters.join(', ')})`
    : '';

  const prompt = `
    You are a Bible chapter guide. Provide exactly 1 Bible CHAPTER relevant to this ${type}:
    Subject: ${subject}${excludedList}

    Requirements:
    - Return exactly ONE distinct chapter from the Protestant canon (no apocrypha)
    - Must include a canonical chapter reference like "Romans 8" or "John 3" (chapter only, no verse numbers)
    - Choose a chapter that best matches the ${type} and provides full context for this topic/mood
    - The chapter should be different from any excluded chapters
    - Return ONLY the chapter reference (e.g., "Romans 8"), NOT the full text (chapters are too long)
    - No commentary, no greetings, no extra prose

    CRITICAL: Return ONLY valid JSON in this exact format and nothing else:
    {
      "subject": "${subject}",
      "type": "${type}",
      "chapters": [
        { "ref": "Book Chapter" }
      ]
    }

    Examples of valid chapter references:
    - "Romans 8"
    - "John 3"
    - "Psalm 23"
    - "Genesis 1"
  `;

  const url = `https://aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent?key=${process.env.VERTEX_AI_API_KEY}`;

  return retryAICall(async () => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.5, topK: 40, topP: 0.95, maxOutputTokens: 512 },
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
      // Only take the first chapter (should be exactly 1)
      const chapters = Array.isArray(parsed.chapters) ? parsed.chapters.slice(0, 1) : [];
      return {
        subject: parsed.subject || subject,
        type: (parsed.type === 'mood' ? 'mood' : 'topic'),
        chapters: chapters.map((c: any) => ({ ref: String(c.ref || '') })),
      };
    } catch (error) {
      console.error('Failed to parse SubjectChapters response:', error);
      throw new Error('Invalid response format from Vertex AI');
    }
  });
}

export interface PrayerModerationResponse {
  tier: 1 | 2 | 3; // 1=approved, 2=flagged, 3=rejected
  reasoning: string; // Brief explanation for logging/admin review
}

/**
 * Moderate a prayer request using AI
 * Returns tier 1 (approved), 2 (flagged - ask user to revise), or 3 (rejected - severe violation)
 */
export async function moderatePrayerRequest(requestText: string): Promise<PrayerModerationResponse> {
  const projectId = 'gen-lang-client-0817718377';
  const location = 'us-central1';
  const model = 'gemini-2.5-flash-lite';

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

  const url = `https://aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent?key=${process.env.VERTEX_AI_API_KEY}`;

  return retryAICall(async () => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3, // Lower temperature for more consistent moderation
          topK: 20,
          topP: 0.9,
          maxOutputTokens: 256,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Vertex AI API error: ${response.status} ${errorText}`);
    }

    const data = (await response.json()) as any;
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('No response text from Vertex AI');

    console.log('Prayer moderation response:', text);

    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('No JSON found in moderation response');
      const parsed = JSON.parse(jsonMatch[0]);

      const tier = typeof parsed.tier === 'number' ? parsed.tier : parseInt(parsed.tier, 10);

      if (![1, 2, 3].includes(tier)) {
        console.error('Invalid tier received:', parsed.tier);
        // Default to Tier 2 (flagged) if we get an invalid response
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
      console.error('Failed to parse moderation response:', error);
      // If parsing fails, default to Tier 2 (safer than approving or rejecting)
      return {
        tier: 2,
        reasoning: 'Failed to parse moderation response - flagged for manual review',
      };
    }
  });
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
  const projectId = 'gen-lang-client-0817718377';
  const location = 'us-central1';
  const model = 'gemini-2.5-flash-lite';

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

  const url = `https://aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent?key=${process.env.VERTEX_AI_API_KEY}`;

  return retryAICall(async () => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3, // Lower temperature for more consistent moderation
          topK: 20,
          topP: 0.9,
          maxOutputTokens: 256,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Vertex AI API error: ${response.status} ${errorText}`);
    }

    const data = (await response.json()) as any;
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('No response text from Vertex AI');

    console.log('Prayer message moderation response:', text);

    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('No JSON found in moderation response');
      const parsed = JSON.parse(jsonMatch[0]);

      const tier = typeof parsed.tier === 'number' ? parsed.tier : parseInt(parsed.tier, 10);

      if (![1, 2, 3].includes(tier)) {
        console.error('Invalid tier received:', parsed.tier);
        // Default to Tier 2 (flagged) if we get an invalid response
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
      console.error('Failed to parse message moderation response:', error);
      // If parsing fails, default to Tier 2 (safer than approving or rejecting)
      return {
        tier: 2,
        reasoning: 'Failed to parse moderation response - flagged for manual review',
      };
    }
  });
}

/**
 * Generate Bible background for a chapter (not a verse)
 * Similar to generateBibleBackground but scoped to entire chapter
 */
export async function generateChapterBackground(
  chapterRef: string,
  bookFacts: Record<string, any>,
  allowedCrossRefs: string[]
): Promise<BibleBackgroundResponse> {
  const projectId = 'gen-lang-client-0817718377';
  const location = 'us-central1';
  const model = 'gemini-2.5-flash-lite';

  const prompt = `
You are a Bible study assistant for Trinitarian Protestant Christians (evangelical and non-denominational).
Provide neutral, factual background to help readers begin study of a Bible CHAPTER.
Do not interpret, apply, or express opinions. Do not include lexical/word studies.

CRITICAL: Determine literary genre based on the BOOK the chapter is from. Use these classifications:
- Law/Torah: Genesis, Exodus, Leviticus, Numbers, Deuteronomy
- Historical Narrative: Joshua, Judges, Ruth, 1 Samuel, 2 Samuel, 1 Kings, 2 Kings, 1 Chronicles, 2 Chronicles, Ezra, Nehemiah, Esther
- Poetry: Psalms, Song of Songs (Song of Solomon)
- Wisdom Literature: Proverbs, Ecclesiastes, Job
- Prophecy: Isaiah, Jeremiah, Lamentations, Ezekiel, Daniel (prophetic sections), Hosea, Joel, Amos, Obadiah, Jonah, Micah, Nahum, Habakkuk, Zephaniah, Haggai, Zechariah, Malachi
- Gospel: Matthew, Mark, Luke, John
- Epistolary (Letter): Romans, 1 Corinthians, 2 Corinthians, Galatians, Ephesians, Philippians, Colossians, 1 Thessalonians, 2 Thessalonians, 1 Timothy, 2 Timothy, Titus, Philemon, Hebrews, James, 1 Peter, 2 Peter, 1 John, 2 John, 3 John, Jude
- Apocalyptic: Daniel (apocalyptic sections), Revelation

Return ONLY JSON with these fields (no extra text; do not use code fences or markdown):
{
  "bookStructure": "1–2 sentences describing where this chapter fits within the book's structure or flow (e.g., 'This chapter appears in the section on [theme]', 'Part of [larger narrative]', 'Within [major division]'). If uncertain, write 'Placement within book structure is not clearly specified.'",
  "textualContext": "2–3 hedged sentences about what happens in this chapter, the author's focus, audience, and purpose (e.g., 'evangelical scholars commonly note…', 'often understood as…', 'not specified'). Avoid exact years. Focus on the CHAPTER as a whole.",
  "historicalContext": "2–3 hedged sentences about cultural/political/geographical setting and broad timeframe if commonly noted (e.g., 'commonly dated to…', 'some place earlier/later'). Avoid precise dating unless near‑universal; still hedge. If specific historical context is not available, write 'Historical context for this passage is not widely documented' rather than saying it doesn't exist.",
  "crossReferences": ["Book Chapter", "Book Chapter"],
  "studyQuestions": ["3–6 neutral, research‑inviting prompts about this CHAPTER with no personal application"],
  "reflectionQuestions": ["3–6 devotional prompts that invite personal reflection without imposing interpretation"],
  "debatedPoints": [{"topic": "string", "summary": "1–2 sentence neutral description of commonly noted debate among evangelical scholars, if applicable"}]
}

Updated JSON schema (ASCII-only; prefer this exact shape over any earlier example):
{
  "bookStructure": "1-2 sentences describing where this chapter fits within the book's structure or flow (e.g., 'Appears within [theme]', 'Part of [larger narrative]', 'Within [major division]'). If uncertain, write 'Placement within book structure is not clearly specified.'",
  "textualContext": "2-3 hedged sentences about what happens in this chapter, the author's focus, audience, and purpose (e.g., 'commonly noted...', 'often understood as...', 'not specified'). Avoid exact years. Focus on the CHAPTER as a whole.",
  "historicalContext": "2-3 hedged sentences about cultural/political/geographical setting and broad timeframe if commonly noted (e.g., 'commonly dated to...', 'some place earlier/later'). Avoid precise dating unless near-universal; still hedge. If specific historical context is not available, write 'Historical context for this passage is not widely documented' rather than saying it doesn't exist.",
  "crossReferences": ["Book Chapter", "Book Chapter"],
  "studyQuestions": ["3-6 neutral, research-inviting prompts about this CHAPTER with no personal application"],
  "reflectionQuestions": ["3-6 devotional prompts that invite personal reflection without imposing interpretation"],
  "debatedPoints": [{"topic": "string", "summary": "1-2 sentence neutral description of commonly noted debate among Protestant scholars, if applicable"}]
}

Strict Rules:
- Use ONLY the provided Book Facts. If a detail is not present, write "not specified" (do not guess).
- CrossReferences: Choose 0–4 chapter-level references (e.g., "Romans 5", "John 1") from Allowed Cross References ONLY. If none apply, return an empty array.
- StudyQuestions: Write 3–6 neutral, academic prompts about the chapter like "What themes are developed in this chapter?", "How does this chapter fit into the book's larger narrative?", "Which other passages echo the themes in this chapter?" Never ask for personal application. ONLY include if you can craft meaningful study questions. If unsure or questions would be forced/generic, return an empty array or omit the field entirely.
- ReflectionQuestions: Write 3–6 devotional/applicational prompts that invite personal reflection WITHOUT imposing specific interpretation. Examples: "How might the truths in this chapter comfort you when facing [situation]?", "What does this chapter reveal about God's character?", "When in your life might you need to remember these promises?", "How could this passage change the way you view [common struggle]?". ONLY include if you can craft meaningful reflection prompts. If unsure or questions would be forced/generic, return an empty array or omit the field entirely.
- DebatedPoints: Include items ONLY if the debate is commonly noted among evangelical scholars. If none apply, return an empty array. Avoid skeptical framings (e.g., 'did not happen'). Prefer hedged phrasing: 'many… others…'.
- No opinions, preaching, or lexical/word studies in study sections.
- Focus on the CHAPTER as a whole, not individual verses within it.

Additional Guidance:
- Do NOT force a fixed number of questions. Include studyQuestions and reflectionQuestions only when they are genuinely meaningful for this chapter. If content would be generic or forced, return an empty array or omit the field.
- ReflectionQuestions tone: warm, pastoral, and caring (similar to the reflections feature), concise and considerate.
- DebatedPoints: consider commonly noted debates within broader Protestant scholarship (evangelical and non-denominational), not limited to a single subtradition.
- Style: Vary sentence openings in bookStructure/textualContext/historicalContext. Avoid repeating phrases like "This chapter..." in consecutive sentences.

Chapter: ${chapterRef}
Book Facts: ${JSON.stringify(bookFacts)}
Allowed Cross References (chapter-level): ${JSON.stringify(allowedCrossRefs)}
`;

  const url = `https://aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent?key=${process.env.VERTEX_AI_API_KEY}`;

  return retryAICall(async () => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          topK: 1,
          topP: 0.9,
          maxOutputTokens: 1024,
        },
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

      // Derive literary genre directly from book name (factual, no AI needed)
      const bookMatch = chapterRef.match(/^[^0-9:]+/);
      const bookName = (bookMatch ? bookMatch[0] : chapterRef).trim();

      const bookToGenre: Record<string, string> = {
        // Law/Torah
        'Genesis': 'Law/Torah', 'Exodus': 'Law/Torah', 'Leviticus': 'Law/Torah',
        'Numbers': 'Law/Torah', 'Deuteronomy': 'Law/Torah',
        // Historical Narrative
        'Joshua': 'Historical Narrative', 'Judges': 'Historical Narrative', 'Ruth': 'Historical Narrative',
        '1 Samuel': 'Historical Narrative', '2 Samuel': 'Historical Narrative',
        '1 Kings': 'Historical Narrative', '2 Kings': 'Historical Narrative',
        '1 Chronicles': 'Historical Narrative', '2 Chronicles': 'Historical Narrative',
        'Ezra': 'Historical Narrative', 'Nehemiah': 'Historical Narrative', 'Esther': 'Historical Narrative',
        // Poetry
        'Psalms': 'Poetry', 'Psalm': 'Poetry', 'Song of Songs': 'Poetry', 'Song of Solomon': 'Poetry',
        // Wisdom Literature
        'Proverbs': 'Wisdom Literature', 'Ecclesiastes': 'Wisdom Literature', 'Job': 'Wisdom Literature',
        // Prophecy
        'Isaiah': 'Prophecy', 'Jeremiah': 'Prophecy', 'Lamentations': 'Prophecy', 'Ezekiel': 'Prophecy',
        'Daniel': 'Prophecy', 'Hosea': 'Prophecy', 'Joel': 'Prophecy', 'Amos': 'Prophecy',
        'Obadiah': 'Prophecy', 'Jonah': 'Prophecy', 'Micah': 'Prophecy', 'Nahum': 'Prophecy',
        'Habakkuk': 'Prophecy', 'Zephaniah': 'Prophecy', 'Haggai': 'Prophecy', 'Zechariah': 'Prophecy', 'Malachi': 'Prophecy',
        // Gospel
        'Matthew': 'Gospel', 'Mark': 'Gospel', 'Luke': 'Gospel', 'John': 'Gospel',
        // Epistolary (Letter)
        'Romans': 'Epistolary (Letter)', '1 Corinthians': 'Epistolary (Letter)', '2 Corinthians': 'Epistolary (Letter)',
        'Galatians': 'Epistolary (Letter)', 'Ephesians': 'Epistolary (Letter)', 'Philippians': 'Epistolary (Letter)',
        'Colossians': 'Epistolary (Letter)', '1 Thessalonians': 'Epistolary (Letter)', '2 Thessalonians': 'Epistolary (Letter)',
        '1 Timothy': 'Epistolary (Letter)', '2 Timothy': 'Epistolary (Letter)', 'Titus': 'Epistolary (Letter)',
        'Philemon': 'Epistolary (Letter)', 'Hebrews': 'Epistolary (Letter)', 'James': 'Epistolary (Letter)',
        '1 Peter': 'Epistolary (Letter)', '2 Peter': 'Epistolary (Letter)', '1 John': 'Epistolary (Letter)',
        '2 John': 'Epistolary (Letter)', '3 John': 'Epistolary (Letter)', 'Jude': 'Epistolary (Letter)',
        // Apocalyptic
        'Revelation': 'Apocalyptic'
      };

      // Get genre directly from book name (100% consistent, no AI variance)
      const genre = bookToGenre[bookName] || 'Historical Narrative'; // Default to most common

      const resp: BibleBackgroundResponse = {
        literaryGenre: genre,
        bookStructure: String(parsed.bookStructure || 'Placement within book structure is not clearly specified.'),
        textualContext: String(parsed.textualContext || ''),
        historicalContext: String(parsed.historicalContext || 'Historical context for this passage is not widely documented.'),
        studyQuestions: [], // Initialize as empty, populate only if meaningful questions exist
      };
      if (Array.isArray(parsed.crossReferences)) {
        resp.crossReferences = parsed.crossReferences.slice(0, 4).map((r: any) => String(r));
      }
      if (Array.isArray(parsed.studyQuestions) && parsed.studyQuestions.length > 0) {
        resp.studyQuestions = parsed.studyQuestions.slice(0, 8).map((q: any) => String(q));
      }
      if (Array.isArray(parsed.reflectionQuestions) && parsed.reflectionQuestions.length > 0) {
        resp.reflectionQuestions = parsed.reflectionQuestions.slice(0, 8).map((q: any) => String(q));
      }
      if (Array.isArray(parsed.debatedPoints)) {
        resp.debatedPoints = parsed.debatedPoints.slice(0, 3).map((p: any) => ({
          topic: String(p.topic || ''),
          summary: String(p.summary || ''),
        }));
      }
      return resp;
    } catch (e) {
      console.error('Failed to parse Chapter Background response:', e);
      throw new Error('Invalid response format from Vertex AI');
    }
  });
}
