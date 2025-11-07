# How to Add localhost:3002 to Firebase Authorized Domains

## Steps:

1. **Go to Firebase Console**
   - Visit: https://console.firebase.google.com/
   - Select your project: `christgrowth`

2. **Navigate to Authentication Settings**
   - Click on "Authentication" in the left sidebar
   - Click on the "Settings" tab (gear icon)
   - Scroll down to "Authorized domains" section

3. **Add localhost:3002**
   - Click "Add domain" button
   - Enter: `localhost:3002`
   - Click "Add"

## Note:
- `localhost` (without port) should already be there by default
- If you're still getting errors, also make sure `localhost:3000` and `localhost:3001` are added
- Changes take effect immediately (no need to wait)

## Alternative: Add localhost with port range
If you want to allow all localhost ports, you can add:
- `localhost` (covers all ports)

But Firebase typically requires specific ports for security, so adding `localhost:3002` specifically is the recommended approach.

## After Adding:
- Refresh your app at `http://localhost:3002`
- Try signing in with Google again
- The error should be resolved

