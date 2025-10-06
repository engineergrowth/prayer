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

    Return as JSON:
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

  const data = await response.json();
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
    You are a warm, engaging Bible instructor teaching students of all skill levels about Scripture. Create a deep dive Bible study on this verse that was shared in response to someone's reflection.

    Reflection: "${reflectionText}"
    Verse: ${scriptureRef}
    "${scriptureText}"

    Create a Bible study that:
    - Feels like a caring, knowledgeable friend teaching you about the Bible
    - Is warm and engaging, not stiff, rigid, or overly formal
    - Breaks down the verse in an interesting way (historical context, original language insights, cultural background)
    - Explains who wrote it, when, and why - make it come alive
    - Shows how this verse connects to the broader biblical story
    - Includes 2-3 related cross-reference verses (cite them with modern English text)
    - Offers practical ways to apply this truth to daily life
    - Ends with 2-3 reflection questions that make you think deeper

    Theological guidelines (IMPORTANT):
    - Use broad Christian language that works for all Trinitarian denominations (Father, Son, Holy Spirit)
    - Use "God," "Jesus," "Christ," "Holy Spirit" - avoid denominational-specific terms
    - Focus on core Christian beliefs shared across non-denominational churches
    - Avoid denominational titles, rituals, or traditions
    - Keep it biblically grounded and Christ-centered

    Tone guidelines:
    - Natural and conversational, like a great teacher
    - Enthusiastic about helping people understand Scripture better
    - Not preachy, boring, or overly academic
    - Use contemporary language - make it accessible
    - Aim for 400-500 words - enough to be thorough but not overwhelming

    Return as JSON:
    {
      "deepDiveText": "Your complete Bible study in flowing paragraphs with clear sections"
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

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text) {
    throw new Error('No response text from Vertex AI');
  }

  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        deepDiveText: parsed.deepDiveText || 'Bible study content unavailable.',
      };
    } else {
      throw new Error('No JSON found in response');
    }
  } catch (error) {
    console.error('Failed to parse Deep Dive response:', error);
    throw new Error('Invalid response format from Vertex AI');
  }
}

