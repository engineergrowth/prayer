import { getPrismaClient } from './database';

export interface AIResponse {
  scriptureRef: string;
  scriptureText: string;
  responseText: string;
}

export interface DeepDiveResponse {
  deepDiveText: string;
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
}

/**
 * Generate a Deep Dive Bible study for a reflection verse
 * Warm, engaging Bible instructor style - not stiff or boring
 */
export async function generateDeepDive(
  reflectionText: string,
  scriptureRef: string,
  scriptureText: string
): Promise<DeepDiveResponse> {
  const projectId = 'gen-lang-client-0817718377';
  const location = 'us-central1';
  const model = 'gemini-2.5-flash-lite';

  const prompt = `
    You are creating a Deep Dive Bible Study for someone who received this verse: ${scriptureRef}
    "${scriptureText}"

    This is a BIBLE STUDY, not a devotional. Your job is to teach them about the passage with depth and insight they wouldn't get from a quick read. They already received an encouraging response about their reflection - now help them really understand and study this scripture.

    Create a Bible study with these sections:

    DIGGING DEEPER
    Break down what this passage really means. What's happening in the original language (Hebrew/Greek)? What words or phrases carry special meaning? What's the historical or cultural context that helps us understand this better? Teach them something about the Bible they didn't know.

    THE BIGGER PICTURE
    How does this fit into the story of the Bible? What else does Scripture say about this theme? Share 2-3 other verses that connect to this truth - include both the reference AND the actual verse text (like "Romans 8:28 says, 'And we know that in all things God works for the good of those who love him'"). Show them the thread that runs through God's word.

    LIVING IT OUT
    What does this actually look like in real life? Give specific, practical examples. How do you live this truth when life gets hard? When you're at work? With your family? Make it concrete and real.

    QUESTIONS FOR REFLECTION
    Ask exactly 3 thoughtful questions that help them wrestle with how this applies to their life. Not surface-level - make them think and pray. Put each question on its own line.

    CRITICAL - Tone & Style:
    - Write like a contemporary worship pastor who loves teaching the Bible (think Seacoast Church or Brandon Lake vibes)
    - Authentic, warm, and theologically sound - but never cheesy or overly emotional
    - Contemporary language that feels natural and engaging
    - Teach with authority but stay humble and accessible
    - No greeting, no "dear friend" - just jump into teaching the Word
    - Use "you" and speak directly to them as their Bible teacher
    - This is NOT a repeat of their reflection response - this is teaching them to study Scripture deeper
    - Sound like someone who genuinely loves God's Word and wants them to encounter Jesus through it

    Theological guidelines:
    - Non-denominational, evangelical (Trinitarian: Father, Son, Holy Spirit)
    - Christ-centered and biblically grounded
    - Use God, Jesus, Christ, Holy Spirit, the gospel
    - Avoid denominational-specific terms
    - Sound like modern worship movement - authentic faith, deep theology, accessible teaching

    Formatting:
    - Plain text only - NO markdown, NO asterisks, NO special formatting
    - Section headers in ALL CAPS
    - Regular paragraphs under each section
    - 500-700 words total
    - Each section is 1-2 short paragraphs

    CRITICAL: Return ONLY valid JSON, nothing else. No explanation, no markdown, no extra text.

    Return this exact JSON format:
    {
      "deepDiveText": "Your complete Bible study text"
    }
  `;

  const url = `https://aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent?key=${process.env.VERTEX_AI_API_KEY}`;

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
        maxOutputTokens: 8192,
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
    console.error('Deep Dive - No text in Vertex AI response:', JSON.stringify(data, null, 2));
    throw new Error('No response text from Vertex AI');
  }

  console.log('Deep Dive - Vertex AI response received:', text.substring(0, 300) + '...');

  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        deepDiveText: parsed.deepDiveText || 'Bible study content unavailable.',
      };
    } else {
      console.error('Deep Dive - No JSON found in response. Full text:', text);
      throw new Error('No JSON found in response');
    }
  } catch (error) {
    console.error('Deep Dive - Failed to parse response:', error);
    console.error('Deep Dive - Raw text:', text);
    throw new Error('Invalid response format from Vertex AI');
  }
}

/**
 * Bible Companion - Answer questions about specific verses
 * Trinitarian theology with strict rejection of off-topic requests
 */
export interface BibleCompanionResponse {
  answer: string;
  isRejected: boolean;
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

export async function generateBibleCompanionResponse(
  verseRef: string,
  verseText: string,
  userQuestion: string
): Promise<BibleCompanionResponse> {
  const projectId = 'gen-lang-client-0817718377';
  const location = 'us-central1';
  const model = 'gemini-2.5-flash-lite';

  const prompt = `
    You are a Bible teacher helping someone understand scripture from an evangelical Christian perspective.

    Verse: ${verseRef}
    "${verseText}"

    User Question: "${userQuestion}"

    STRICT RULES - ONLY answer questions about:
    1. What this specific verse means
    2. Historical, cultural, or theological context
    3. How it applies to Christian life today
    4. Related scripture passages that connect to this verse
    5. Original language insights (Greek/Hebrew) if relevant
    6. Who wrote it and why

    THEOLOGICAL FRAMEWORK (use this theology, but don't announce these terms in your response):
    - God exists as Father, Son (Jesus Christ), and Holy Spirit (three persons, one God)
    - Jesus is the Son of God, fully God and fully human
    - Salvation is through faith in Jesus Christ alone
    - Scripture is inspired by God and authoritative for faith and practice
    - Biblical, evangelical Christianity (NOT Catholic, NOT liberal theology)
    - Teach sound doctrine naturally without using theological jargon like "Trinitarian" or "soteriology"

    REJECT these requests (set isRejected: true):
    - Personal life advice unrelated to this verse
    - Financial, medical, or legal advice
    - Prophecy predictions or date-setting
    - Questions about other religions or atheism
    - Political opinions or endorsements
    - Relationship advice not grounded in this verse
    - Questions completely unrelated to the verse shown
    - Requests that don't seem like genuine questions

    REJECTION RESPONSE:
    If the question is off-topic, inappropriate, or you can't understand it, respond with:
    "I'm sorry, I can't help with that request. I didn't quite understand your question, or it doesn't seem related to understanding ${verseRef}. Please ask a question about what this verse means, its context, or how it applies to your walk with Christ, and I'll do my best to help!"

    ANSWER GUIDELINES if accepted:
    - 150-250 words maximum
    - Warm, genuine tone (like a caring pastor/teacher)
    - Theologically sound and biblically grounded
    - Practical and encouraging
    - Use "God," "Jesus," "Christ," "Holy Spirit," "the gospel"
    - Avoid overly sweet or cheesy phrases
    - Sound like someone who loves God's Word and wants to help them understand it

    CRITICAL: Return ONLY valid JSON, nothing else. No explanation, no markdown, no extra text.

    Return this exact JSON format:
    {
      "answer": "Your answer text (or rejection message)",
      "isRejected": false
    }

    Set isRejected to true ONLY if the question is off-topic, inappropriate, or incomprehensible.
  `;

  const url = `https://aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent?key=${process.env.VERTEX_AI_API_KEY}`;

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
        maxOutputTokens: 2048,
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

  console.log('Bible Companion response received:', text.substring(0, 200) + '...');

  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        answer: parsed.answer || `I'm sorry, I can't help with that request. I didn't quite understand your question, or it doesn't seem related to understanding ${verseRef}. Please ask a question about what this verse means, its context, or how it applies to your walk with Christ, and I'll do my best to help!`,
        isRejected: parsed.isRejected ?? true,
      };
    } else {
      throw new Error('No JSON found in response');
    }
  } catch (error) {
    console.error('Failed to parse Bible Companion response:', error);
    throw new Error('Invalid response format from Vertex AI');
  }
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
}

// Background (deterministic, neutral context only)
export interface BibleBackgroundResponse {
  textualContext: string;
  historicalContext: string;
  crossReferences?: string[];
  studyQuestions: string[];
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
You are a Bible study assistant for evangelical, Trinitarian Protestant Christians.
Provide neutral, factual background to help readers begin study of a Bible verse.
Do not interpret, apply, or express opinions. Do not include lexical/word studies.

Return ONLY JSON with these fields (no extra text):
{
  "textualContext": "2–3 hedged sentences about author, audience, purpose, and placement within the book (e.g., 'evangelical scholars commonly note…', 'often understood as…', 'not specified'). Avoid exact years.",
  "historicalContext": "2–3 hedged sentences about cultural/political/geographical setting and broad timeframe if commonly noted (e.g., 'commonly dated to…', 'some place earlier/later'). Avoid precise dating unless near‑universal; still hedge.",
  "crossReferences": ["Book X:Y", "Book A:B–C"],
  "studyQuestions": ["4–6 neutral, research‑inviting prompts with no application"],
  "debatedPoints": [{"topic": "string", "summary": "1–2 sentence neutral description of commonly noted debate among evangelical scholars, if applicable"}]
}

Strict Rules:
- Use ONLY the provided Book Facts. If a detail is not present, write "not specified" (do not guess).
- CrossReferences: choose 0–4 from Allowed Cross References ONLY. If none apply, return an empty array or omit the field.
- StudyQuestions: Write neutral prompts like "What is noted about…", "Where does this fit within…", "Which passages elsewhere echo…?" Never ask for personal application.
- DebatedPoints: Include 0–3 items ONLY if the debate is commonly noted among evangelical scholars. If none apply, return an empty array or omit the field. Avoid skeptical framings (e.g., 'did not happen'). Prefer hedged phrasing: 'many… others…'.
- No opinions, preaching, application, or lexical/word studies.

Verse: ${verseRef}
Text: "${verseText}"
Book Facts: ${JSON.stringify(bookFacts)}
Allowed Cross References: ${JSON.stringify(allowedCrossRefs)}
`;

  const url = `https://aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent?key=${process.env.VERTEX_AI_API_KEY}`;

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
    const resp: BibleBackgroundResponse = {
      textualContext: String(parsed.textualContext || ''),
      historicalContext: String(parsed.historicalContext || ''),
      studyQuestions: Array.isArray(parsed.studyQuestions)
        ? parsed.studyQuestions.slice(0, 8).map((t: any) => String(t))
        : [],
    };
    if (Array.isArray(parsed.crossReferences)) {
      resp.crossReferences = parsed.crossReferences.slice(0, 4).map((r: any) => String(r));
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

    CRITICAL: Return ONLY valid JSON in this exact format and nothing else:
    {
      "subject": "${subject}",
      "type": "${type}",
      "verses": [
        { "ref": "Book X:Y", "text": "Verse text in ${userTranslation} or modern wording" }
      ]
    }
  `;

  const url = `https://aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent?key=${process.env.VERTEX_AI_API_KEY}`;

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
}
