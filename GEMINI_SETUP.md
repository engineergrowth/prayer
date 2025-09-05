# Gemini AI Setup Guide

This guide will help you set up Google's Gemini AI for the reflection responses feature.

## Getting Your Gemini API Key

### 1. Go to Google AI Studio
Visit [Google AI Studio](https://makersuite.google.com/app/apikey)

### 2. Sign In
- Sign in with your Google account
- If you don't have a Google account, create one

### 3. Create API Key
- Click "Create API Key"
- Choose your Google Cloud project (or create a new one)
- Copy the generated API key

### 4. Add to Environment
Add your API key to your `.env` files:

```bash
# In backend/.env
GEMINI_API_KEY=your_actual_api_key_here

# In infra/.env  
GEMINI_API_KEY=your_actual_api_key_here
```

## How It Works

### Fallback System
The app has a smart fallback system:

1. **With Gemini API Key**: Uses Gemini AI for personalized responses
2. **Without API Key**: Falls back to curated mock responses
3. **API Errors**: Automatically falls back to mock responses

### What Gemini Does
- Analyzes user's reflection text and mood
- Generates personalized, encouraging responses
- Suggests relevant Bible verses (avoiding recent ones)
- Creates warm, supportive messages

### Example Response
**User Input**: "Feeling overwhelmed with work and family responsibilities"

**Gemini Output**:
```json
{
  "scriptureRef": "Matthew 11:28",
  "scriptureText": "Come to me, all you who are weary and burdened, and I will give you rest.",
  "responseText": "I can sense the weight you're carrying, and it's completely understandable to feel overwhelmed. Remember that you don't have to carry these burdens alone. God sees your dedication to your family and work, and He wants to help lighten your load. Take a moment to breathe and know that His strength is made perfect in your weakness."
}
```

## Testing

### 1. Start the Backend
```bash
cd backend
npm run dev
```

### 2. Create a Reflection
Use the Flutter app or API directly to create a reflection and see the AI response.

### 3. Check Logs
```bash
cd infra
make logs
```

Look for:
- "Using Gemini AI" - API key found and working
- "No Gemini API key found, using mock responses" - Using fallback
- "Gemini AI error, falling back to mock" - API error, using fallback

## Troubleshooting

### Common Issues

1. **Invalid API Key**
   - Check the key is copied correctly
   - Ensure no extra spaces or characters
   - Verify the key is active in Google AI Studio

2. **Rate Limits**
   - Gemini has usage limits
   - App will fall back to mock responses if rate limited
   - Consider upgrading your Google Cloud plan

3. **Network Issues**
   - Check internet connection
   - App will fall back to mock responses if network fails

### Debug Mode
To see detailed logs, set:
```bash
NODE_ENV=development
```

## Cost Considerations

- **Free Tier**: Google offers free usage with limits
- **Pay-as-you-go**: After free tier, very affordable pricing
- **Fallback**: Mock responses ensure app works without API costs

## Security

- **Environment Variables**: Never commit API keys to git
- **Server-side Only**: API calls happen on backend, not frontend
- **Error Handling**: Graceful fallback prevents API key exposure

## Alternative AI Providers

The system is designed to be easily swappable. To use other providers:

1. Install their SDK
2. Create a new function similar to `generateReflectionResponseWithGemini`
3. Update the main function to call your provider
4. Add environment variable for API key

The mock response system ensures the app always works, even without any AI service configured.
