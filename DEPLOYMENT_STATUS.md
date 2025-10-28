# Deployment Status - Bible Formatting Fix

## Current State (October 28, 2025)

### What Works Locally ✅

1. **bible-api (local:3001)**
   - ✅ USFM parser with full formatting support
   - ✅ Returns HTML with `<h2>`, `<h3>`, `<div class="poetry">`, etc.
   - ✅ Committed locally (not pushed due to SSH)

2. **backend (local:3000)**
   - ✅ Updated to pass through all HTML tags
   - ✅ Committed locally (not pushed due to SSH)

3. **frontend (local)**
   - ✅ HTML parsing logic for all new tags
   - ✅ Styling for headings, poetry, lists, etc.
   - ✅ Committed and pushed ✅

### What's Broken in Production ❌

**Frontend is hitting:** `https://prayer-production-6388.up.railway.app/api`

**Production Backend:**
- ❌ Still has OLD code that strips HTML tags (only keeps `<p>` and `<sup>`)
- ❌ Connected to production bible-api which may also be outdated

**Production bible-api:**
- ❌ Likely still using old BSB JSON parser (no headings)
- ❌ Needs USFM files and new parser deployed

## Test Results

### Local bible-api Response:
```html
<h2>The Creation</h2>
<p class="cross-ref"><em>(John 1:1–5; Hebrews 11:1–3)</em></p>
<p><sup>1</sup>In the beginning God created the heavens and the earth.</p>
```
✅ **Perfect!** Has headings and all formatting.

### Frontend Debug Output:
```
Content length: 4033
First 200 chars: <p>¹In the beginning God created...
```
❌ **Missing headings!** Because production backend stripped them.

## Required Actions

### Option 1: Deploy to Railway (Recommended for production testing)

1. **Push both repos:**
   ```bash
   cd /home/user/prayer/bible-api
   git push origin main  # Triggers Railway redeploy
   
   cd /home/user/prayer
   git push origin main  # Triggers Railway redeploy
   ```

2. **Wait for Railway to build and deploy both services** (5-10 min)

3. **Clear any Railway build cache if needed**

4. **Hot reload Flutter app**

### Option 2: Test Locally (Quick verification)

1. **Create frontend .env file to use local backend:**
   ```bash
   echo "API_BASE_URL=http://localhost:3000/api" > /home/user/prayer/frontend/.env
   ```

2. **Restart Flutter app with .env loaded**

3. **Test Genesis 1 - should show headings immediately**

## Files Modified

### bible-api Repository:
- ✅ `/src/parsers/usfm-parser.ts` - Full USFM formatting support
- ✅ `/data/bsb-usfm/` - 66 USFM files cloned

### Main Repository:
- ✅ `/backend/src/lib/bible.ts` - Pass through all HTML tags
- ✅ `/frontend/lib/features/bible/presentation/pages/chapter_content_page.dart` - Parse all HTML tags

## What Each Service Should Return

### bible-api → backend:
```json
{
  "book": "Gen",
  "bookName": "Genesis",
  "chapter": 1,
  "content": "<h2>The Creation</h2>\n<p class=\"cross-ref\"><em>(John 1:1–5; Hebrews 11:1–3)</em></p>\n<p><sup>1</sup>In the beginning...</p>",
  "verses": [...]
}
```

### backend → frontend:
```json
{
  "id": "Gen.1",
  "reference": "Genesis 1",
  "content": "<h2>The Creation</h2>\n<p class=\"cross-ref\"><em>(John 1:1–5; Hebrews 11:1–3)</em></p>\n<p>¹In the beginning...</p>",
  "verseCount": 31
}
```

### frontend display:
```
[Large bold heading] The Creation
[Small italic gray] (John 1:1–5; Hebrews 11:1–3)

¹In the beginning God created...
```

