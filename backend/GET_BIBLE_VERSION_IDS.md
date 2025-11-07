# How to Get Bible Version IDs

Since you updated the Bible API, the version IDs may have changed. Follow these steps to get the correct IDs:

## Option 1: Run the Script (Recommended)

1. Make sure your `.env` file has `BIBLE_API_KEY` set, OR
2. Run the script with your API key:
   ```bash
   cd backend
   BIBLE_API_KEY=your_api_key_here node scripts/fetch-bible-version-ids.js
   ```

The script will output:
- The correct IDs for all versions (BSB, KJV, WEB, LSV, ASV, EMT, NLT, NKJV)
- A formatted `BIBLE_ID_MAP` you can copy into `src/lib/bible.ts`

## Option 2: Manual API Call

If the script doesn't work, you can manually query the API:

```bash
curl -H "api-key: YOUR_API_KEY" "https://rest.api.bible/v1/bibles"
```

Look for versions with these abbreviations:
- BSB (Berean Standard Bible)
- KJV (King James Version)
- WEB (World English Bible)
- LSV (Literal Standard Version)
- ASV (American Standard Version)
- EMT (English Majority Text)
- NLT (New Living Translation)
- NKJV (New King James Version)

## After Getting IDs

1. Update `BIBLE_ID_MAP` in `backend/src/lib/bible.ts` with the correct IDs
2. Replace the placeholder IDs for NLT and NKJV
3. The system will use dynamic lookup first, but the fallback map ensures it works even if the API is down

## Note

The system already supports dynamic version lookup - it calls `/bibles` endpoint and matches by abbreviation. The `BIBLE_ID_MAP` is only used as a fallback if the API call fails. So even if IDs change, the dynamic lookup should handle it automatically!

