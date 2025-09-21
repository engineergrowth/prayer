import { GoogleGenerativeAI } from '@google/generative-ai';
import { VertexAI } from '@google-cloud/vertexai';
import { getPrismaClient } from './database';

export interface AIResponse {
  scriptureRef: string;
  scriptureText: string;
  responseText: string;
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
    take: 10,
    select: {
      scriptureRef: true,
    },
  });
  
  const excludedVerses = recentVerses.map(r => r.scriptureRef);
  
  // Use Google AI API for Gemini models, fall back to mock if error
  try {
    console.log('Attempting to use Google AI with gemini-1.5-flash');
    return await generateReflectionResponseWithGoogleAI(reflectionText, mood, excludedVerses);
  } catch (error) {
    console.error('Google AI error, falling back to mock:', error);
    return await generateMockAIResponse(reflectionText, mood, excludedVerses);
  }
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
    Generate a personalized, encouraging response for a faith-based reflection.
    
    Reflection: "${reflectionText}"
    
    Requirements:
    - Provide a relevant Bible verse (avoid these recently used: ${excludedVerses.join(', ')})
    - Write an encouraging, personalized response based on the reflection content
    - Be sincere and authentic - avoid overly sweet or generic phrases like "Oh my dear friend" or "sweet friend"
    - Use a natural, conversational tone that feels genuine
    - Reference the Bible verse naturally in context
    - Acknowledge their specific situation and feelings
    - Offer practical encouragement and hope
    - Keep the response under 200 words
    - Sound like a caring friend, not a greeting card
    
    Return as JSON:
    {
      "scriptureRef": "Book Chapter:Verse",
      "scriptureText": "The actual verse text",
      "responseText": "Your encouraging response"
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

async function generateMockAIResponse(
  reflectionText: string,
  mood: string | null,
  excludedVerses: string[]
): Promise<AIResponse> {
  // Mock AI responses with different verses
  const verses = [
    {
      ref: "Jeremiah 29:11",
      text: "For I know the plans I have for you, declares the Lord, plans to prosper you and not to harm you, to give you hope and a future."
    },
    {
      ref: "Philippians 4:13",
      text: "I can do all things through Christ who strengthens me."
    },
    {
      ref: "Romans 8:28",
      text: "And we know that in all things God works for the good of those who love him, who have been called according to his purpose."
    },
    {
      ref: "Isaiah 40:31",
      text: "But those who hope in the Lord will renew their strength. They will soar on wings like eagles; they will run and not grow weary, they will walk and not be faint."
    },
    {
      ref: "Matthew 11:28",
      text: "Come to me, all you who are weary and burdened, and I will give you rest."
    },
    {
      ref: "Psalm 23:1-3",
      text: "The Lord is my shepherd, I lack nothing. He makes me lie down in green pastures, he leads me beside quiet waters, he refreshes my soul."
    },
    {
      ref: "2 Corinthians 12:9",
      text: "But he said to me, 'My grace is sufficient for you, for my power is made perfect in weakness.'"
    },
    {
      ref: "Proverbs 3:5-6",
      text: "Trust in the Lord with all your heart and lean not on your own understanding; in all your ways submit to him, and he will make your paths straight."
    }
  ];
  
  // Filter out recently used verses
  const availableVerses = verses.filter(v => !excludedVerses.includes(v.ref));
  const selectedVerse = availableVerses[Math.floor(Math.random() * availableVerses.length)] || verses[0];
  
  // Generate contextual response based on mood and content
  let responseText = "";
  
  if (mood) {
    switch (mood.toLowerCase()) {
      case 'joyful':
      case 'happy':
        responseText = "It's wonderful to see your joy! God delights in your happiness and wants to multiply it. ";
        break;
      case 'grateful':
      case 'thankful':
        responseText = "Your gratitude is a beautiful offering to God. He sees your thankful heart. ";
        break;
      case 'worried':
      case 'anxious':
        responseText = "I can sense your concern, but remember that God is in control. He cares for you deeply. ";
        break;
      case 'sad':
      case 'down':
        responseText = "Your feelings are valid, and God is near to the brokenhearted. He understands your pain. ";
        break;
      case 'peaceful':
      case 'calm':
        responseText = "What a blessing to experience God's peace! May this tranquility continue to fill your heart. ";
        break;
      default:
        responseText = "Thank you for sharing your heart. God is listening and He cares about every detail of your life. ";
    }
  } else {
    responseText = "Thank you for taking time to reflect and share your thoughts. God is with you in this moment. ";
  }
  
  responseText += `This verse from ${selectedVerse.ref} reminds us: "${selectedVerse.text}" May it bring you comfort and encouragement as you continue your journey of faith.`;
  
  return {
    scriptureRef: selectedVerse.ref,
    scriptureText: selectedVerse.text,
    responseText,
  };
}

// Vertex AI REST API integration
export async function generateReflectionResponseWithGemini(
  reflectionText: string,
  mood: string | null,
  excludedVerses: string[]
): Promise<AIResponse> {
  console.log('Vertex AI API Key exists:', !!process.env.VERTEX_AI_API_KEY);
  console.log('Vertex AI API Key length:', process.env.VERTEX_AI_API_KEY?.length);
  
  const projectId = 'gen-lang-client-0817718377';
  const location = 'us-central1';
  const model = 'gemini-2.5-flash-lite';
  
  console.log('Using Vertex AI REST API with model:', model);

  const prompt = `
    Generate a personalized, encouraging response for a faith-based reflection.
    
    Reflection: "${reflectionText}"
    
    Requirements:
    - Provide a relevant Bible verse (avoid these recently used: ${excludedVerses.join(', ')})
    - Write an encouraging, personalized response based on the reflection content
    - Be sincere and authentic - avoid overly sweet or generic phrases like "Oh my dear friend" or "sweet friend"
    - Use a natural, conversational tone that feels genuine
    - Reference the Bible verse naturally in context
    - Acknowledge their specific situation and feelings
    - Offer practical encouragement and hope
    - Keep the response under 200 words
    - Sound like a caring friend, not a greeting card
    
    Return as JSON:
    {
      "scriptureRef": "Book Chapter:Verse",
      "scriptureText": "The actual verse text",
      "responseText": "Your encouraging response"
    }
  `;

  const result = await model.generateContent(prompt);
  const response = await result.response;
  const text = response.text();
  
  console.log('Vertex AI response received:', text.substring(0, 200) + '...');
  
  try {
    // Try to parse the JSON response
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
    console.error('Failed to parse Gemini response:', error);
    console.error('Raw response:', text);
    
    // Fallback response if parsing fails
    return {
      scriptureRef: 'John 3:16',
      scriptureText: 'For God so loved the world that he gave his one and only Son, that whoever believes in him shall not perish but have eternal life.',
      responseText: 'Thank you for sharing your heart. God is with you in this moment and cares deeply about your journey.',
    };
  }
}
