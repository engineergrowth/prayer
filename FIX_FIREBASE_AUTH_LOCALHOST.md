# Fix Firebase Auth "Not Authorized for This Domain" Error

## The Problem
Firebase doesn't allow adding `localhost:3002` to authorized domains. The error is likely coming from **Google OAuth redirect URIs**, not Firebase authorized domains.

## Solution: Add Redirect URI in Google Cloud Console

### Steps:

1. **Go to Google Cloud Console**
   - Visit: https://console.cloud.google.com/
   - Select your project: `christgrowth` (or the project linked to your Firebase project)

2. **Navigate to OAuth 2.0 Client IDs**
   - Go to "APIs & Services" → "Credentials"
   - Find your OAuth 2.0 Client ID (the one used for web)
   - Click on it to edit

3. **Add Authorized Redirect URIs**
   - Scroll to "Authorized redirect URIs"
   - Click "Add URI"
   - Add: `http://localhost:3002/__/auth/handler`
   - Also add: `http://localhost:3002` (if needed)
   - Click "Save"

4. **Add Authorized JavaScript Origins** (if needed)
   - Scroll to "Authorized JavaScript origins"
   - Click "Add URI"
   - Add: `http://localhost:3002`
   - Click "Save"

## Alternative: Check Firebase Project Settings

1. **Go to Firebase Console**
   - Visit: https://console.firebase.google.com/
   - Select project: `christgrowth`

2. **Check Project Settings**
   - Click gear icon → "Project settings"
   - Go to "General" tab
   - Scroll to "Your apps" section
   - Find your web app (the one with appId: `1:286019237949:web:350c69960cfb1893461254`)
   - Make sure it's configured correctly

3. **Check Authentication Settings**
   - Go to "Authentication" → "Settings"
   - Under "Authorized domains", make sure `localhost` is listed (it should be by default)
   - You don't need to add `localhost:3002` - `localhost` covers all ports

## If Still Not Working

The issue might be that you need to:
1. Use the correct OAuth client ID in your Firebase web app config
2. Make sure the OAuth client is linked to your Firebase project
3. Check browser console for the exact error message

## Quick Test

After making changes:
1. Clear browser cache
2. Hard refresh (Ctrl+Shift+R or Cmd+Shift+R)
3. Try signing in again

