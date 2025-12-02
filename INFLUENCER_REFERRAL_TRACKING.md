# Influencer Referral & Conversion Tracking System

## Overview

I've implemented a complete influencer referral tracking system that:
- Asks users during signup if they heard about the app from a social media influencer
- Tracks which influencer referred each user
- Automatically tracks when referrals convert from free trial to paid subscriptions using RevenueCat webhooks
- Provides admin dashboard to manage influencers and view conversion stats
- Enables you to pay influencers based on actual conversions, not just signups

---

## How It Works

### User Journey

1. **Sign in with Google/Apple** → Firebase authentication
2. **Paywall appears** → User starts 7-day free trial or subscribes immediately
3. **Profile completion dialog shows** → User enters name, country, and **influencer question appears**:
   - "Did you hear about us from a social media influencer?"
   - If YES → Dropdown shows list of active influencers (managed in admin panel)
   - User selects influencer (or selects NO)
4. **User's profile saved** with `referredByInfluencerId` field
5. **RevenueCat webhook fires** when subscription events occur (trial start, conversion, cancellation, etc.)
6. **Conversion record created/updated** in database automatically

### Conversion Tracking

When a referred user's subscription status changes, RevenueCat sends a webhook to your backend:

- **INITIAL_PURCHASE**: Creates conversion record with status "trial" or "active" (if immediate subscription)
- **RENEWAL**: Updates conversion record, sets `conversionDate` (trial → paid conversion)
- **CANCELLATION**: Updates status to "cancelled"
- **EXPIRATION**: Updates status to "expired"

---

## Database Schema

### New Tables

#### `Influencer`
```prisma
model Influencer {
  id          String   @id @default(uuid())
  name        String   // Display name (e.g., "Sarah Johnson")
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  referrals   UserProfile[]
  conversions SubscriptionConversion[]
}
```

#### `SubscriptionConversion`
```prisma
model SubscriptionConversion {
  id                  String   @id @default(uuid())
  userId              String
  influencerId        String
  influencer          Influencer @relation(...)

  signupDate          DateTime @default(now())
  trialStartDate      DateTime?
  conversionDate      DateTime? // When trial converted to paid
  subscriptionStatus  String   // "trial", "active", "cancelled", "expired"

  revenueCatEventType String?  // Last event type from RevenueCat
  productIdentifier   String?  // Monthly or yearly product

  @@unique([userId, influencerId])
}
```

### Updated Table

#### `UserProfile` (added field)
```prisma
model UserProfile {
  // ... existing fields ...
  referredByInfluencerId String?
  referredByInfluencer   Influencer? @relation(...)
}
```

---

## Backend API Endpoints

### Public Endpoints

#### `GET /api/influencers`
Returns list of active influencers for the dropdown in the app.

**Response:**
```json
{
  "influencers": [
    { "id": "uuid", "name": "Sarah Johnson" },
    { "id": "uuid", "name": "Mark Thompson" }
  ]
}
```

### Admin Endpoints (require authentication + admin role)

#### `GET /api/influencers/admin`
Get all influencers with stats.

**Response:**
```json
{
  "influencers": [
    {
      "id": "uuid",
      "name": "Sarah Johnson",
      "isActive": true,
      "createdAt": "2025-01-15T...",
      "stats": {
        "totalReferrals": 45,      // Users who selected this influencer
        "totalConversions": 32,     // Users who converted to paid
        "activeTrials": 8           // Users currently in trial
      }
    }
  ]
}
```

#### `GET /api/influencers/admin/conversions/:influencerId`
Get detailed conversion data for a specific influencer.

**Response:**
```json
{
  "influencer": { "id": "uuid", "name": "Sarah Johnson" },
  "conversions": [
    {
      "id": "uuid",
      "userId": "user-uuid",
      "user": {
        "email": "user@example.com",
        "displayName": "John Doe",
        "createdAt": "2025-01-10T..."
      },
      "signupDate": "2025-01-10T...",
      "trialStartDate": "2025-01-10T...",
      "conversionDate": "2025-01-17T...",  // Converted after 7 days
      "subscriptionStatus": "active",
      "productIdentifier": "CGPRODUCTIDYEARLY"
    }
  ]
}
```

#### `POST /api/influencers/admin`
Create a new influencer.

**Request:**
```json
{
  "name": "New Influencer Name"
}
```

#### `PATCH /api/influencers/admin/:id`
Update influencer (name or active status).

**Request:**
```json
{
  "name": "Updated Name",
  "isActive": false  // Disable without deleting
}
```

#### `DELETE /api/influencers/admin/:id`
Delete an influencer.

### Webhook Endpoint

#### `POST /api/webhooks/revenuecat`
Receives RevenueCat webhook events for automatic conversion tracking.

**You need to configure this in RevenueCat dashboard:**
- Webhook URL: `https://your-backend-url.com/api/webhooks/revenuecat`
- Events: All subscription events

---

## Frontend Changes

### Profile Edit Page
**File:** `frontend/lib/features/profile/presentation/pages/profile_edit_page.dart`

**Changes:**
- Added influencer question section (only shows during onboarding)
- Yes/No buttons to indicate if referred by influencer
- Dropdown to select specific influencer (if YES selected)
- Fetches influencer list from `/api/influencers`
- Saves `referredByInfluencerId` with profile

### API Client
**File:** `frontend/lib/core/network/api_client.dart`

**Changes:**
- Added `referredByInfluencerId` parameter to `updateProfile()` method

---

## Files Created/Modified

### Backend

**Created:**
- `backend/src/routes/influencers.ts` - Influencer CRUD + stats endpoints
- `backend/src/routes/webhooks.ts` - RevenueCat webhook handler

**Modified:**
- `backend/prisma/schema.prisma` - Added Influencer and SubscriptionConversion models
- `backend/src/index.ts` - Registered new routes
- `backend/src/routes/me.ts` - Added `referredByInfluencerId` to updatePersonalInfoSchema

### Frontend

**Modified:**
- `frontend/lib/features/profile/presentation/pages/profile_edit_page.dart` - Added influencer question UI
- `frontend/lib/core/network/api_client.dart` - Added referredByInfluencerId parameter

---

## Next Steps

### 1. Run Database Migration

When your database is running, execute:

```bash
cd backend
npx prisma migrate dev --name add_influencer_tracking
```

This will apply the schema changes to your database.

### 2. Configure RevenueCat Webhook

1. Go to [RevenueCat Dashboard](https://app.revenuecat.com)
2. Navigate to your project → **Integrations** → **Webhooks**
3. Add new webhook:
   - **URL**: `https://prayer-production-6388.up.railway.app/api/webhooks/revenuecat`
   - **Authorization Header**: (optional, for security)
   - **Events**: Select all subscription events (or at minimum: INITIAL_PURCHASE, RENEWAL, CANCELLATION, EXPIRATION)
4. Save and test the webhook

### 3. Add Influencers via Admin Panel

You'll need to add influencers through the admin panel (which still needs to be built) or via API:

**Example using curl:**
```bash
curl -X POST https://prayer-production-6388.up.railway.app/api/influencers/admin \
  -H "Authorization: Bearer YOUR_ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name": "Sarah Johnson"}'
```

### 4. Build Admin Panel (TODO)

The last remaining task is to create an admin UI for managing influencers. This would be similar to your existing Books/Concerts admin pages.

**What the admin panel needs:**
- Table showing all influencers with stats (referrals, conversions, active trials)
- Add new influencer button
- Edit influencer (name, active status)
- Delete influencer button
- View detailed conversions for each influencer
- Export conversion data (CSV for payment processing)

---

## How to Pay Influencers

With this system, you can pay influencers based on conversions:

1. **Query conversions for an influencer:**
   ```bash
   GET /api/influencers/admin/conversions/:influencerId
   ```

2. **Filter by date range and status:**
   - Count conversions where `subscriptionStatus === "active"` and `conversionDate` is within your payment period
   - Only count conversions that actually converted (ignore trials that expired)

3. **Payment formula examples:**
   - **Per conversion**: $X for each user who converted to paid
   - **Percentage**: X% of revenue generated (use `productIdentifier` to determine monthly vs yearly)
   - **Tiered**: Different rates based on total conversions

---

## Testing the Flow

### Test on Web (for development):
1. Start your backend: `cd backend && npm run dev`
2. Start your frontend: `cd frontend && flutter run -d chrome`
3. Sign in with Google/Apple
4. Subscribe (or start trial)
5. Profile dialog should appear with influencer question
6. Select an influencer and submit
7. Check database:
   ```sql
   SELECT * FROM "UserProfile" WHERE "referredByInfluencerId" IS NOT NULL;
   SELECT * FROM "SubscriptionConversion";
   ```

### Test Webhook (simulate RevenueCat event):
```bash
curl -X POST http://localhost:3000/api/webhooks/revenuecat \
  -H "Content-Type: application/json" \
  -d '{
    "event": {
      "type": "INITIAL_PURCHASE",
      "app_user_id": "FIREBASE_UID_HERE",
      "product_id": "CGPRODUCTID",
      "period_type": "TRIAL",
      "entitlement_ids": ["Christ Growth Pro"]
    }
  }'
```

---

## Security Considerations

1. **Webhook verification**: Consider adding RevenueCat's webhook signature verification to prevent fake webhooks
2. **Admin authentication**: All influencer management endpoints are protected with `requireAdmin` middleware
3. **User data privacy**: Only admin users can see detailed conversion data with user emails

---

## Analytics & Reporting

You can build reports based on the `SubscriptionConversion` table:

- **Top performing influencers**: Order by conversion count
- **Conversion rate**: `totalConversions / totalReferrals * 100`
- **Revenue per influencer**: Sum subscription values based on `productIdentifier`
- **Trial to paid conversion rate**: Percentage of trials that converted vs expired
- **Time to conversion**: Average days from `trialStartDate` to `conversionDate`

---

## Summary

✅ **Complete database schema** for influencer tracking
✅ **Backend API** for managing influencers (admin only)
✅ **RevenueCat webhook handler** for automatic conversion tracking
✅ **Frontend UI** asking users about influencer referrals during onboarding
✅ **Conversion tracking** from trial → paid subscription

**Remaining:**
⏳ **Admin panel UI** for managing influencers (similar to your Books/Concerts admin pages)

This system gives you everything you need to track which influencers are driving real conversions, not just signups, so you can pay them fairly based on actual revenue generated!
