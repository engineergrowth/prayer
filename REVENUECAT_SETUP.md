# RevenueCat Setup Guide for Christ Growth

This guide will help you configure in-app purchases/subscriptions for the Christ Growth app using RevenueCat.

## Current Status

✅ RevenueCat SDK installed (`purchases_flutter: ^6.23.0`)
✅ Basic initialization code added
✅ API Keys obtained:
- iOS: `appl_JzzjdNWdnnmiPsBBZjGLSeEaNCX`
- Android: `goog_HPdHwOHOOAkiOIKGDPNWSOYLVFE`

🔧 **What's Next:** Configure products, entitlements, and paywall UI

---

## Step 1: App Store Connect Setup (Apple)

### A. Create Subscriptions in App Store Connect

1. Go to [App Store Connect](https://appstoreconnect.apple.com)
2. Navigate to: **My Apps** → **Christ Growth** → **Monetization** → **Subscriptions**
3. Click **+ Create Subscription Group** (if not already created)
   - Name it something like "Christ Growth Premium"

#### Monthly Subscription:
4. Click **+ Create Subscription**
5. Fill in the details:
   - **Reference Name**: `CGREF` (you already have this!)
   - **Product ID**: `CGPRODUCTID` (you already have this!)
   - **Subscription Duration**: 1 month
   - **Price**: Set your price tier
6. **Add FREE TRIAL**:
   - Under **Subscription Pricing**, click **Add Introductory Offer**
   - Select **Free Trial**
   - Duration: **7 days**
   - Click **Save**

#### Yearly Subscription:
7. Click **+ Create Subscription** (in same group)
8. Fill in the details:
   - **Reference Name**: `CGREFYEARLY` (you already have this!)
   - **Product ID**: `CGPRODUCTIDYEARLY` (you already have this!)
   - **Subscription Duration**: 1 year
   - **Price**: Set your price tier (typically 10-12 months worth for discount)
9. **Add FREE TRIAL**:
   - Under **Subscription Pricing**, click **Add Introductory Offer**
   - Select **Free Trial**
   - Duration: **7 days**
   - Click **Save**

### B. Complete Metadata (REQUIRED - Currently Missing!)
For BOTH subscriptions, you MUST add:
1. **Subscription Display Name** (user-facing, e.g., "Christ Growth Premium")
2. **Description** (what users get, e.g., "Unlimited reflections, Bible study tools, and premium features")
3. **At least one localization** (English required)
4. **Review Information** (screenshot if needed)

### C. Checklist
- [ ] Subscription group created
- [ ] Monthly product `CGPRODUCTID` configured with 7-day free trial
- [ ] Yearly product `CGPRODUCTIDYEARLY` configured with 7-day free trial
- [ ] Prices set for both
- [ ] Display names and descriptions added (metadata complete!)
- [ ] At least one localization (English) for both
- [ ] Introductory offers (free trials) approved

---

## Step 2: Google Play Console Setup (Android)

### A. Create Subscriptions in Google Play Console

You mentioned you already have:
- Product ID: `cdproductid` (should be `cgproductid`)
- Base plan 1: `cgbaseplan1` (monthly)
- Base plan 2: `cgbaseplan` (yearly)

Let me clarify the correct setup:

#### Single Product with Two Base Plans (RECOMMENDED):

1. Go to [Google Play Console](https://play.google.com/console)
2. Navigate to: **Your App** → **Monetize** → **Products** → **Subscriptions**
3. You should have ONE subscription: `cgproductid`
4. With TWO base plans:
   - **Monthly Plan**: `cgbaseplan_monthly`
     - Billing period: 1 month
     - Free trial: 7 days
     - Auto-renewing
   - **Yearly Plan**: `cgbaseplan_yearly`
     - Billing period: 1 year
     - Free trial: 7 days
     - Auto-renewing

#### How to Add Free Trial to Base Plans:

For EACH base plan:
1. Click on the base plan name
2. Under **Pricing**, click **Add offer**
3. Select **Free trial**
4. Duration: **7 days**
5. Eligibility: **New customers**
6. Click **Activate**

### B. Important Notes
- Google requires lowercase product IDs: `cgproductid` (not `CGPRODUCTID`)
- Both base plans are under the SAME product
- Users can only have one active subscription at a time
- Free trial eligibility: Only for new subscribers

### C. Checklist
- [ ] Subscription `cgproductid` created
- [ ] Monthly base plan created with 7-day free trial
- [ ] Yearly base plan created with 7-day free trial
- [ ] Prices set for both plans (match Apple pricing)
- [ ] Both base plans activated
- [ ] Description and name filled in

---

## Step 3: RevenueCat Dashboard Setup

### A. Link Store Accounts

1. Go to [RevenueCat Dashboard](https://app.revenuecat.com)
2. Navigate to your **Christ Growth** project
3. Go to **Settings** → **Integrations**

#### Link Apple App Store:
- Click **App Store** → **Add App**
- Enter your app's **Bundle ID**: `com.prayer.prayer_app`
- Upload your **App Store Connect API Key** (or use Shared Secret)
- Click **Save**

#### Link Google Play Store:
- Click **Google Play** → **Add App**
- Enter your app's **Package Name**: `com.prayer.prayer_app`
- Upload your **Google Service Account JSON** (from your credentials file)
- Click **Save**

### B. Configure Products

1. In RevenueCat dashboard, go to **Products**
2. Click **+ New** to create a product
3. Fill in:
   - **Identifier**: `CGPRODUCTID` (MUST match your store product IDs)
   - **Type**: Subscription
   - **App Store Product ID**: `CGPRODUCTID`
   - **Play Store Product ID**: `CGPRODUCTID`
4. Click **Save**

### C. Configure Entitlements

You mentioned: `entl887bbe1de3`

1. In RevenueCat dashboard, go to **Entitlements**
2. You should see your entitlement `entl887bbe1de3`
3. Click on it to edit
4. **Attach the product** `CGPRODUCTID` to this entitlement
5. Give it a user-friendly name like "Premium Access"

**What is an Entitlement?**
- **Product** = What the user buys (subscription)
- **Entitlement** = What the user gets access to (premium features)
- One entitlement can be unlocked by multiple products (monthly, yearly, etc.)

### D. Configure Offerings (Paywall)

You mentioned: Paywall name is "default"

1. In RevenueCat dashboard, go to **Offerings**
2. You should see an offering called `default`
3. Click to edit it
4. **Add your product** `CGPRODUCTID` to this offering
5. This offering will be shown in your paywall

**What is an Offering?**
- A collection of products to display on your paywall
- The `default` offering is shown to all users unless you configure targeting
- You can have multiple offerings for A/B testing

### E. Checklist
- [ ] App Store linked (Bundle ID: `com.prayer.prayer_app`)
- [ ] Google Play linked (Package Name: `com.prayer.prayer_app`)
- [ ] Product `CGPRODUCTID` created in RevenueCat
- [ ] Product attached to entitlement `entl887bbe1de3`
- [ ] Product added to `default` offering
- [ ] API keys confirmed (iOS: `appl_...`, Android: `goog_...`)

---

## Step 4: Code Implementation

### A. Environment Variables Setup

**Create/Update: `frontend/.env`** (add to .gitignore!)
```env
REVENUECAT_IOS_KEY=appl_JzzjdNWdnnmiPsBBZjGLSeEaNCX
REVENUECAT_ANDROID_KEY=goog_HPdHwOHOOAkiOIKGDPNWSOYLVFE
REVENUECAT_ENTITLEMENT=entl887bbe1de3
```

**Update: `frontend/assets/config.env`** (for web builds)
```env
REVENUECAT_IOS_KEY=appl_JzzjdNWdnnmiPsBBZjGLSeEaNCX
REVENUECAT_ANDROID_KEY=goog_HPdHwOHOOAkiOIKGDPNWSOYLVFE
REVENUECAT_ENTITLEMENT=entl887bbe1de3
```

### B. Update RevenueCat Initialization

File: `frontend/lib/core/payments/revenuecat.dart`

The code needs to:
1. Use the correct API keys (iOS vs Android)
2. Link RevenueCat user ID to Firebase user ID
3. Provide methods to check entitlements
4. Provide methods to fetch offerings

### C. Create Paywall UI

We need to create:
1. **Paywall Screen** - Shows available subscriptions
2. **Subscription Check** - Guards premium features
3. **Account Page Integration** - Manage subscription

---

## Step 5: What Features Should Be Premium?

**Current App Features** (from README):
- ✅ Prayer Queue (submit requests, pray for others)
- ✅ Daily Reflections (AI-powered)
- ✅ Bible Reader (multiple translations)
- ✅ Chapter Compass (topic/mood navigation)
- ✅ Verse of the Day
- ✅ Books & Concerts discovery
- ✅ Bible 101 course

**Options for Premium Features:**
Choose which features should require subscription:

### Option A: AI Features Premium
- ❌ Free: Prayer, Bible reading, Verse of the Day
- 💰 Premium: Reflections (AI responses), Chapter Compass (AI), Bible Explore

### Option B: Enhanced Limits
- ❌ Free: Limited daily actions (5 reflections, 10 prayers, 20 explore)
- 💰 Premium: Unlimited or higher limits (20 reflections, 30 prayers, 100 explore)

### Option C: Content Premium
- ❌ Free: Prayer, basic Bible reader, limited reflections
- 💰 Premium: All AI features, advanced Bible study, Chapter Compass, books/concerts

### Option D: Hybrid (Recommended)
- ❌ Free: Prayer (core community feature), basic Bible reader, Verse of the Day, limited reflections (5/day)
- 💰 Premium: Unlimited reflections, Chapter Compass, Bible Explore, advanced features

**Decision Needed:** Which option do you prefer?

---

## Step 6: Implementation Checklist

### Phase 1: Configuration (Do First!)
- [ ] Complete App Store Connect subscription setup
- [ ] Complete Google Play Console subscription setup
- [ ] Link stores to RevenueCat dashboard
- [ ] Configure product in RevenueCat
- [ ] Attach product to entitlement
- [ ] Add product to default offering
- [ ] Decide which features should be premium

### Phase 2: Code Updates (I'll help!)
- [ ] Update `revenuecat.dart` with proper API keys
- [ ] Add user identification (link Firebase to RevenueCat)
- [ ] Create entitlement checking service
- [ ] Create paywall UI screen
- [ ] Add subscription check to premium features
- [ ] Add "Manage Subscription" to Account page

### Phase 3: Testing
- [ ] Test purchase flow on iOS (sandbox)
- [ ] Test purchase flow on Android (test account)
- [ ] Test entitlement checking
- [ ] Test restore purchases
- [ ] Test subscription cancellation

### Phase 4: Backend Integration (Optional but Recommended)
- [ ] Add webhook to receive RevenueCat events
- [ ] Store subscription status in User model
- [ ] Validate entitlements on backend for secure features
- [ ] Add admin view for subscription data

---

## Quick Reference

### Key IDs
- **Bundle ID / Package Name**: `com.prayer.prayer_app`
- **Product ID**: `CGPRODUCTID`
- **Entitlement ID**: `entl887bbe1de3`
- **Offering**: `default`
- **iOS API Key**: `appl_JzzjdNWdnnmiPsBBZjGLSeEaNCX`
- **Android API Key**: `goog_HPdHwOHOOAkiOIKGDPNWSOYLVFE`

### Important Links
- [RevenueCat Dashboard](https://app.revenuecat.com)
- [App Store Connect](https://appstoreconnect.apple.com)
- [Google Play Console](https://play.google.com/console)
- [RevenueCat Docs](https://docs.revenuecat.com)
- [RevenueCat Flutter SDK](https://docs.revenuecat.com/docs/flutter)

---

## Next Steps

1. **Complete Store Setup** (Steps 1-2)
   - Create subscriptions in App Store Connect and Google Play
   - Use Product ID: `CGPRODUCTID` for both

2. **Configure RevenueCat** (Step 3)
   - Link stores
   - Configure product, entitlement, and offering

3. **Decide Premium Features** (Step 5)
   - Tell me which features should be premium
   - I'll implement the code

4. **Let Me Implement** (Step 6)
   - Once you've done 1-3, I'll update all the code
   - I'll create the paywall UI
   - I'll add entitlement checking

---

## Notes

- **Don't commit API keys to git!** Use environment variables
- **Test in sandbox first** before going live
- **RevenueCat handles the complexity** - you don't need to deal with Apple/Google APIs directly
- **Same Product ID** on both platforms makes code simpler
- **Entitlements are flexible** - you can change which products unlock which features without app updates

---

## Questions?

If you get stuck on any step, just tell me which step you're on and I'll help troubleshoot!
