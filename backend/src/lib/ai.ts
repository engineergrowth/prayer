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
    You are writing a Bible study for someone who just shared their personal reflection and received this verse in response. Write directly TO them (use "you"), not ABOUT them.

    Their reflection: "${reflectionText}"
    The verse they received: ${scriptureRef}
    "${scriptureText}"

    Create a warm, engaging Bible study with these sections:

    CONTEXT & BACKGROUND
    Tell them about who wrote this, when, and what was happening. Make the history come alive - help them see the real people and situations behind these words.

    DEEPER MEANING
    Unpack what this verse really means. If there's something cool from the original Hebrew or Greek, share it. Break down the key ideas in a way that clicks.

    CONNECTIONS
    Show them how this connects to the bigger story of the Bible. Share 2-3 other verses that relate to this truth (include the actual text so they can read them).

    APPLICATION
    Give them real, practical ways to live this out. Be specific - what could this look like in their actual life today?

    REFLECTION QUESTIONS
    Ask 2-3 questions that help them think deeper about how this applies to them personally.

    CRITICAL - Tone & Style:
    - Write like a caring pastor teaching a church member about the Bible with wisdom and insight
    - Warm but wise - you're helping them understand deeper biblical truths
    - Use "you" and "your" - speak directly to them
    - Share biblical knowledge with authority but in an accessible, encouraging way
    - Sound like someone who has studied the Bible deeply and wants to help them grow
    - Be conversational but pastoral - not overly casual, but not stiff or academic either
    - Skip greetings - jump right into teaching them about the verse
    - Don't repeat what they already know from their reflection response - go deeper with new biblical insights

    Theological guidelines:
    - Trinitarian focus (Father, Son, Holy Spirit)
    - Use God, Jesus, Christ, Holy Spirit - works for all non-denominational Christians
    - Christ-centered, biblically grounded
    - No denominational-specific language

    Formatting:
    - Plain text only - NO markdown, NO **, NO special characters
    - Just the section headers in CAPS and regular paragraphs
    - 600-800 words total
    - Each section is 1-2 paragraphs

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

