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
  
  // For now, we'll use a simple mock AI response
  // In production, integrate with OpenAI, Anthropic, or another AI service
  const mockResponse = await generateMockAIResponse(reflectionText, mood, excludedVerses);
  
  return mockResponse;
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

// Production AI integration would look like this:
/*
export async function generateReflectionResponseWithOpenAI(
  reflectionText: string,
  mood: string | null,
  excludedVerses: string[]
): Promise<AIResponse> {
  const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });

  const prompt = `
    Generate a personalized, encouraging response for a faith-based reflection.
    
    Reflection: "${reflectionText}"
    Mood: ${mood || 'not specified'}
    
    Requirements:
    - Provide a relevant Bible verse (avoid these recently used: ${excludedVerses.join(', ')})
    - Write an encouraging, personalized response
    - Keep it warm and supportive
    - Reference the Bible verse naturally
    
    Return as JSON:
    {
      "scriptureRef": "Book Chapter:Verse",
      "scriptureText": "The actual verse text",
      "responseText": "Your encouraging response"
    }
  `;

  const completion = await openai.chat.completions.create({
    model: "gpt-3.5-turbo",
    messages: [{ role: "user", content: prompt }],
    temperature: 0.7,
  });

  const response = JSON.parse(completion.choices[0].message.content || '{}');
  return response;
}
*/
