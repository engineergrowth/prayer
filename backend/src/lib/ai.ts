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

    GOING DEEPER
    Ask 2-3 thoughtful questions that help them wrestle with how this applies to their life. Not surface-level - make them think and pray.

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

