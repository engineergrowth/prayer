# Christ Growth - Comprehensive Guide for AI Assistants

This document provides comprehensive information about the Christ Growth application architecture, features, and implementation details to assist future AI development..

---

## Table of Contents

1. [Application Overview](#application-overview)
2. [Architecture & Tech Stack](#architecture--tech-stack)
3. [Database Models (Prisma)](#database-models-prisma)
4. [Redis Usage](#redis-usage)
5. [AI Integration (Vertex AI / Gemini)](#ai-integration-vertex-ai--gemini)
6. [Frontend Structure (Flutter)](#frontend-structure-flutter)
7. [Backend Structure (Node.js/Express)](#backend-structure-nodejsexpress)
8. [Authentication (Firebase)](#authentication-firebase)
9. [Email Integration (SendGrid)](#email-integration-sendgrid)
10. [Admin CMS](#admin-cms)
11. [Features & Functionality](#features--functionality)
12. [Styling & Theming](#styling--theming)
13. [Caching Strategies](#caching-strategies)
14. [Rate Limiting](#rate-limiting)
15. [API Endpoints](#api-endpoints)
16. [Error Handling & Retry Logic](#error-handling--retry-logic)
17. [Development Workflow](#development-workflow)

---

## Application Overview

**Christ Growth** is a faith-based community application designed for evangelical, Trinitarian Protestant Christians. The app focuses on:

- **Community Prayer**: Queue-based prayer request system where users can submit requests and pray for others
- **Daily Reflections**: AI-powered reflections with personalized Bible verse responses
- **Bible Study**: Full Bible reader with translations, verse notes, and AI-powered study tools
- **Chapter Compass**: Four-lane (Topics, Feelings, Challenges, Life Stages) chapter recommendations with curated reflection prompts, quick navigation, history, and a separate chapter Explain summary in the Bible reader
- **Content Discovery**: Books, concerts, and scalable Mini-Courses (Bible 101 and future intros)

The app uses a **monorepo** structure with:
- **Frontend**: Flutter mobile/web app
- **Backend**: Node.js/Express REST API
- **Admin**: React-based CMS for content management
- **Infrastructure**: Docker Compose (PostgreSQL + Redis)

---

## Architecture & Tech Stack

### Frontend (Flutter)
- **Framework**: Flutter 3.44.1 / Dart 3.12.1
- **State Management**: Riverpod (ConsumerStatefulWidget, ref.watch, ref.read)
- **Navigation**: GoRouter for deep linking and navigation
- **HTTP Client**: Dio with interceptors for authentication
- **Dependency Injection**: GetIt
- **Data Models**: Freezed for immutable classes
- **Theming**: Google Fonts (Literata) with custom green color palette
- **Asset Management**: Images in `assets/images/`, environment config in `assets/config.env`

### Backend (Node.js/Express)
- **Runtime**: Node.js 18+
- **Language**: TypeScript
- **Framework**: Express.js
- **ORM**: Prisma with PostgreSQL
- **Validation**: Zod schemas
- **Caching**: Redis (ioredis)
- **AI**: Vertex AI REST API (Gemini 2.5 Flash Lite)
- **Bible API**: api.scripture.api.bible (free tier)
- **Storage**: Cloudflare R2 for book/concert images
- **Authentication**: Firebase Admin SDK

### Infrastructure
- **Database**: PostgreSQL 15 (Railway in production)
- **Cache**: Redis 7 (Railway in production)
- **File Storage**: Cloudflare R2
- **Auth**: Firebase Authentication
- **Deployment**: Railway (backend), Netlify (admin), Flutter Web (frontend)

### Admin CMS (React)
- **Framework**: React 18 with TypeScript
- **UI Library**: shadcn/ui (built on Radix UI)
- **Styling**: Tailwind CSS
- **State Management**: React Query (TanStack Query)
- **Routing**: React Router
- **Auth**: Firebase Authentication (admin role required)
- **Content Pages**: Books, concerts, users, moderation logs, plus App News & App Attributions editors feeding the About page

---

## Database Models (Prisma)

All models use UUIDs as primary keys and include `createdAt`/`updatedAt` timestamps. Relationships use cascade deletes.

### Core Models

#### User
- `id`, `email` (unique), `firebaseUid` (unique), `displayName`, `role` (USER/ADMIN), `isBanned`, `bannedAt`, `bannedReason`, `canComment`, `commentBanReason`, `commentBannedAt`, `moderationWarningCount` (Tier 2 warning count)
- Related: reflections, prayerRequests, deviceTokens, profile, matchesAsIntercessor, reports, skips, verseNotes, verseGuideHistory, chapterGuideHistory, moderationLogs

#### UserProfile
- `userId` (unique)
- **Personal Info**: `firstName`, `lastName`, `city`, `state` (required if country is "United States"), `country`, `photoUrl` (stored but not used in UI)
- **Preferences**: `denominations` (string[]), `bibleTranslation` (default: "NLT"), `bibleFontSize` (default: 18.0), `includeApocrypha` (default: false)
- **AI Encouragement**: `encouragementAiEnabled` (default `true`) toggles AI-powered encouragement in Reflect; `encouragementAiNoted` (default `false`) tracks whether the in-app disclosure was shown
- Profile completion required on first login if any of: firstName, lastName, city, or country is missing

#### Reflection
- `userId`, `mood` (optional), `text`, `createdAt`
- One-to-one with `ReflectionResponse` (AI-generated response)

#### ReflectionResponse
- `reflectionId` (unique), `scriptureRef` (e.g., "John 3:16"), `scriptureText`, `responseText`
- Tracks verse history to avoid repetition (excludes last 15 verses)

#### PrayerRequest
- `userId`, `details` (optional), `status` (ACTIVE/IN_PRAYER/CLOSED), `isAnswered`, `createdAt`
- Related: matches (PrayerMatch[]), reports, skips
- Indexed on `userId, createdAt` and `status, createdAt` for efficient queue queries

#### PrayerMatch
- `requestId`, `intercessorUserId`, `status` (PENDING/COMPLETED/EXPIRED), `message` (optional), `messageSeen`, `completedAt`, `createdAt`
- Indexed on `status, createdAt` for cleanup of abandoned matches (30-minute timeout)
- Abandoned PENDING matches are automatically restored to queue

#### PrayerReport
- `requestId`, `reporterId`, `reason` (enum), `description`, `status` (PENDING/REVIEWED/RESOLVED/DISMISSED), `reviewedBy`, `resolution`

#### PrayerSkip
- `requestId`, `intercessorUserId`, `createdAt`
- Tracks which requests a user has skipped (rate limited to 5/day)

#### PrayerMessageReport
- `matchId`, `reporterId`, `reason` (enum), `description`, `status` (PENDING/REVIEWED/RESOLVED/DISMISSED), `reviewedBy`, `resolution`
- Reports for inappropriate encouragement messages from intercessors

#### PrayerModerationLog
- `userId`, `type` (PRAYER_REQUEST/PRAYER_MESSAGE), `requestText` (what they submitted), `contextText` (for PRAYER_MESSAGE: original prayer request), `moderationTier` (1=approved, 2=flagged, 3=rejected), `aiReasoning`, `createdAt`
- Logs all AI moderation decisions for prayer requests and encouragement messages
- **Tier 1 (Approved)**: Content posted normally
- **Tier 2 (Flagged)**: User asked to revise, warning count incremented
- **Tier 3 (Rejected)**: User banned immediately, requires admin review to unban
- Indexed on `userId`, `moderationTier`, `type`, `createdAt`, and `userId, moderationTier`
- Migration file: `backend/prisma/migrations/add_moderation_type_and_context.sql`

#### VerseNote
- `userId`, `verseRef` (e.g., "John 3:16"), `verseText`, `note` (user's journal entry), `createdAt`, `updatedAt`
- Indexed on `userId, verseRef` for quick lookup

#### VerseGuideHistory
- `userId`, `verseRef`, `verseText`, `subject` (topic/mood searched), `type` ("topic" or "mood"), `createdAt`
- Used to exclude last 90 verses in subject verse lookups (backend endpoint exists, no frontend UI currently)
- Indexed on `userId, createdAt` and `userId, verseRef`

#### VerseOfDay
- `date` (UTC date, unique), `verseRef` (e.g., "John 3:16"), `createdAt`, `updatedAt`
- Stores exactly one authoritative verse reference per calendar day so all clients display the same passage while still rendering text in the user’s saved translation.

#### ChapterGuideHistory
- `userId`, `chapterRef` (e.g., "Romans 8"), `subject` (topic/mood searched), `type` ("topic" or "mood"), `createdAt`
- Used to exclude last 90 chapters shown to avoid repetition in Chapter Guide
- Indexed on `userId, createdAt` and `userId, chapterRef`
- Migration file: `backend/prisma/migrations/add_chapter_guide_history.sql`

#### Book
- `title`, `author`, `description`, `imageUrl`, `amazonLink`, `category` (optional: Foundations/Inner Life/Faith in Action/Deep Dive/Timeless Classics), `isFeatured`, `featuredOrder` (optional)

#### Concert
- `artist`, `tourName` (optional), `city`, `state` (optional), `country`, `ticketUrl`, `imageUrl` (optional), `date` (date only), `isFeatured`, `featuredOrder` (optional)

#### AppNews
- `title`, `body`, `ctaLabel` (optional), `ctaUrl` (optional), `sortOrder` (default `0`), `isPublished` (default `true`)
- Stores “About” page announcements and release notes
- Managed from the Admin dashboard (`/dashboard/app-news`)
- Cached on the frontend via `/api/app/news`

#### AppAttribution
- `label`, `details`, `url` (optional), `sortOrder` (default `0`), `isPublished` (default `true`)
- Holds Bible translation and partner credits surfaced on the About page
- Managed from `/dashboard/app-attributions`
- Public endpoint `/api/app/attributions`

---

## Redis Usage

Redis serves two primary purposes: **rate limiting** and **AI response caching**.

### Rate Limiting

Rate limits reset at **midnight UTC** using TTL (time-to-live) counters. Keys format: `ratelimit:{userId}:{action}`

**Rate Limits:**
- **Prayers**: 20/day (praying for others)
- **Requests**: 5/day (submitting prayer requests)
- **Reflections**: 10/day (creating reflections)
- **Skips**: 5/day (skipping prayer requests)
- **Bible Explore**: 50/day (Bible background/explore lookups)
- **Bible Subject**: 50/day (Chapter Guide topic/mood lookups)

**Implementation:**
- `checkRateLimit(userId, action)` - Returns `true` if under limit (does NOT increment)
- `incrementRateLimit(userId, action)` - Increments counter after successful action
- First action sets TTL to seconds until midnight; subsequent actions preserve TTL

### AI Response Caching

AI-generated responses are cached for **30 days** to reduce API calls and improve performance.

**Cache Keys:**
- **Chapter Background**: `bible:bg:chapter:{translation}:{chapterRef}:{subject}:{promptVersion}`
  - Example: `bible:bg:chapter:NLT:Romans 8:Humility:BG_CH_V7`
  - Subject is included so same chapter returns different AI backgrounds for different topics
  - Prompt version (`BG_CH_V7`) invalidates old cache when AI response format changes
- **Bible Explore**: Not currently cached (future optimization)

**Cache Strategy:**
- Check cache before calling AI API
- Cache for 30 days (`60 * 60 * 24 * 30` seconds)
- Chapter backgrounds used by Chapter Guide feature

---

## AI Integration (Vertex AI / Gemini)

### Model
- **Model**: `gemini-2.5-flash-lite`
- **Project ID**: `gen-lang-client-0817718377`
- **Location**: `us-central1`
- **API**: Vertex AI REST API (not SDK)

### AI Features

#### 1. Reflection Responses (`generateReflectionResponse`)
- **Input**: User's reflection text, optional mood, excluded verses (last 15)
- **Output**: JSON with `scriptureRef`, `responseText` (one flowing paragraph, <200 words)
  - AI returns ONLY the scripture reference (e.g., "John 3:16"), NOT the verse text
  - Backend fetches actual verse text from Bible API using user's preferred translation
  - Retry logic: Up to 5 attempts if AI returns malformed verse reference
  - Single verse only (no ranges like "5:7-8")
- **Temperature**: 0.7
- **Requirements**: Contemporary language, avoid excluded verses, one paragraph, reference verse by name (don't quote inline), Trinitarian theology, sincere tone, strict verse reference formatting
- **Caching**: Not cached (user-specific content)

#### 2. Bible Explore (`generateBibleExplore`)
- **Input**: Verse reference, verse text, user translation, alternate translations
- **Output**: JSON with `explanation` (150-250 words, 2-3 paragraphs) and `translations` (current + alternates)
- **Temperature**: 0.7
- **Purpose**: Deeper study with original language insights when relevant
- **Caching**: Not currently cached

#### 3. Subject Verses (`generateSubjectVerses`)
- **Input**: Subject (topic or mood), type ("topic" or "mood"), user translation, excluded verses (last 90)
- **Output**: JSON with exactly 1 verse: `{ subject, type, verses: [{ ref, text }] }`
- **Temperature**: 0.5
- **Requirements**: Protestant canon only, prefer user's translation, avoid excluded verses, no commentary
- **Note**: Backend endpoint exists (`/api/bible/subject-verses`) but no frontend UI currently implemented

#### 4. Chapter Guide / Subject Chapters (`generateSubjectChapters`)
- **Input**: Subject (topic or mood), type ("topic" or "mood"), user translation, excluded chapters (last 90)
- **Output**: JSON with exactly 1 chapter: `{ subject, type, chapters: [{ ref }] }`
- **Temperature**: 0.5
- **Requirements**: Protestant canon only, avoid excluded chapters, returns chapter reference only (e.g., "Romans 8")
- **Usage**: Returns 1 chapter reference, then calls `generateChapterBackground` to get Jump Start data
- **Chapter Background Output**: `{ literaryGenre, bookStructure, textualContext, historicalContext, questions }`
  - **Removed**: `debatedPoints` (too interpretive/error-prone), `crossReferences` (could be wrong)
  - **Questions**: 3 combined questions that blend study and reflection (not separated)
- **Caching**: Chapter backgrounds cached separately with key `bible:bg:chapter:{translation}:{chapterRef}:{subject}:BG_CH_V7`
  - Subject included in cache key so same chapter gets different backgrounds for different topics

#### 5. Prayer Request Moderation (`moderatePrayerRequest`)
- **Input**: Prayer request text (details field)
- **Output**: JSON with `{ tier: 1|2|3, reasoning: string }`
- **Temperature**: 0.3 (low for consistent moderation)
- **Purpose**: 3-tier AI moderation system to prevent inappropriate prayer requests
- **Tiers**:
  - **Tier 1 (Approved)**: Genuine prayer needs, personal struggles, spiritual growth. Can have typos/informal language
  - **Tier 2 (Flagged)**: Gibberish, mean language, political figures, preachy/judgmental tone, borderline inappropriate
  - **Tier 3 (Rejected)**: Money requests, personal info (phone/email/address), scams, hate speech, explicit content, clear spam
- **Actions**:
  - Tier 1: Request posted normally
  - Tier 2: Soft reject — user revises in‑place (modal stays open), `moderationWarningCount` incremented
  - Tier 3: Immediate ban — dialog closes, `isBanned = true`; requires admin to unban
- **Logging**: All moderation decisions logged to `PrayerModerationLog` with AI reasoning
- **Caching**: Not cached (user-specific content)

#### 6. Prayer Message Moderation (`moderatePrayerMessage`)
- **Input**: Original prayer request text (context), encouragement message
- **Output**: JSON with `{ tier: 1|2|3, reasoning: string }`
- **Temperature**: 0.3 (low for consistent moderation)
- **Purpose**: Context-aware moderation of encouragement messages from intercessors
- **Context**: Includes original prayer request so AI can verify message is appropriate response
- **Tiers**:
  - **Tier 1 (Approved)**: Genuine encouragement, "I prayed for you", scripture, biblical comfort. Generic messages like "Prayed!" are acceptable
  - **Tier 2 (Flagged)**: Gibberish, mean/dismissive language, preachy/condescending, political content, inappropriate advice
  - **Tier 3 (Rejected)**: Money requests, personal info sharing, requests to contact outside app, scams, hate speech, explicit content
- **Actions**: Same as prayer request moderation (Tier 1 approved, Tier 2 soft reject/keep dialog open, Tier 3 banned)
- **Logging**: Logged to `PrayerModerationLog` with `type='PRAYER_MESSAGE'` and original request in `contextText`
- **Caching**: Not cached (user-specific content)

### Retry Logic

All AI API calls are wrapped in `retryAICall()` helper:
- **Max Retries**: 3 attempts
- **Backoff**: Exponential (200ms, 400ms, 800ms)
- **Retryable Errors**: Only JSON parsing errors (`Invalid response format`, `JSON`)
- **Non-retryable**: API errors, network errors, etc.

### Prompt Versioning

AI prompts are versioned using cache keys (e.g., `BG_V4`). When prompt structure changes:
1. Update version constant (e.g., `BG_V4` → `BG_V5`)
2. Old cache entries are ignored (new key format)
3. Cache rebuilds naturally over time

---

## Frontend Structure (Flutter)

### Project Structure

```
frontend/lib/
├── core/
│   ├── config/          # API configuration, environment variables
│   ├── models/           # Freezed data models
│   ├── network/          # API client, interceptors, error handler
│   │   ├── api_client.dart          # Dio-based API client
│   │   └── api_error_handler.dart   # User-friendly error parsing
│   ├── providers/        # Riverpod providers (auth, etc.)
│   └── theme/            # AppTheme (colors, typography)
├── features/
│   ├── account/          # Account settings, profile
│   ├── auth/             # Firebase authentication
│   ├── bible/            # Bible reader, chapter content, notes
│   ├── bible101/         # Bible 101 educational content
│   ├── mini_courses/     # Mini-Courses hub (list + routing)
│   ├── books/            # Book listings, details
│   ├── concerts/          # Concert listings, details
│   ├── explore/           # Explore menu (books, concerts, mini-courses entry, etc.)
│   ├── home/             # Landing/home page
│   ├── main/              # Bottom navigation, tab navigator
�   +-- verse_of_day/     # Verse of the Day tab (providers, UI)
│   ├── nav/               # Chapter Guide (topics/moods)
│   ├── prayer/            # Prayer requests, prayer tasks
│   └── reflect/           # Reflections, AI responses
└── main.dart              # App entry point, Firebase initialization
```

### State Management

- **Riverpod**: Primary state management
  - `ConsumerStatefulWidget` for stateful widgets
  - `ref.watch()` to listen to providers
  - `ref.read()` for one-time reads/actions
  - `ref.invalidate()` to refresh providers

### Navigation

- **Bottom Navigation**: 5 tabs (Pray, Verse, Bible, Nav, Explore)
  - Tab order: Pray (index 0), Verse of the Day (1), Bible (2), Nav (3), Explore (4)
  - Reflect now lives inside the Explore → More menu so the Verse tab can showcase the new daily artwork
  - ChapterContentPage uses index 2 (Bible tab) to keep highlight correct when reading chapters
- **GoRouter**: Deep linking, route guards, navigation state
- **IndexedStack**: Preserves tab state (doesn't rebuild on switch)

### Key Features UI

#### Account Page (Explore Tab → More → Account)
- **Layout**: Vertically centered content (looks better with minimal content)
- **Profile & Preferences Section**:
  - Edit personal information (firstName, lastName, city, state, country)
  - Warm green-themed forms with rounded corners
  - Country dropdown (13 options including "Other")
  - US States dropdown (50 states, conditional - only shown for United States)
  - Full validation for all fields
  - Can be accessed via `/profile/edit` route
- **Support & Feedback Section**:
  - Placeholder for future support features
  - Coming soon message
- **AI Preferences CTA**:
  - Solid green card labeled "AI Preferences" opens a modal to enable/disable AI encouragement
  - Mirrors the first-run disclosure so users can opt out later
- **Sign Out Button**:
  - Elegant outlined button with error color
  - Signs out from both Firebase and Google
  - Loading state during sign out
- **Removed Sections**: Prayer Activity and Study Tools (no longer displayed)

#### About Page (Explore Tab → More → About)
- **Quick Links**: Same white cards as the Explore landing page linking to Books, Concerts, Mini-Courses, Account, and this About screen
- **App News & Updates**:
  - Cards pull from `/api/app/news` (backed by the `AppNews` table)
  - Each entry shows title, date, body, and optional CTA link
- **Credits & Attributions**:
  - Cards sourced from `/api/app/attributions`
  - Used for Bible translation copyright lines and future partner credits
- **Admin Management**: Non-dev changes made via the dashboard pages `/dashboard/app-news` and `/dashboard/app-attributions`

#### More Menu (Explore Tab)
- **Entry List**: Reflect, Books, Concerts, Mini-Courses, Account, and About are rendered with the shared `MoreMenuCard`.
- **Reflect Shortcut**: The first card routes to `/main/reflect`, ensuring reflections remain discoverable after removing the dedicated bottom tab.

#### Mini-Courses Page (Explore Tab → More → Mini-Courses)
- **Purpose**: Acts as a scalable hub for entry-level lessons; the More tab now links here instead of launching Bible 101 directly.
- **Layout**: SafeArea + `ListView.separated` with the shared `MoreMenuCard` styling so all course entries match the Explore cards.
- **Bible 101 Tile**: Described as “An intro to get you started with reading the Bible” and navigates to `/main/bible101`. Shows a green checkmark when `bible101CompletedProvider` reports that all lessons are finished (progress stored via `SharedPreferences`).
- **Expandability**: Add future courses by appending to `_courses` inside `MiniCoursesPage`; each item can route to its own screen while reusing the same UI.

#### Profile Edit Page
- **Dual Purpose**:
  - Onboarding mode (`isOnboarding=true`): Welcome message, no back button, "Get Started" button
  - Edit mode (`isOnboarding=false`): Back button, "Save Changes" button, cancel button
- **Form Fields**:
  - First Name (required, text input)
  - Last Name (required, text input)
  - Country (required, dropdown)
  - City (required, text input)
  - State (conditional, dropdown - only if United States selected)
- **Styling**: Matches app theme with green accents, rounded inputs, warm gradient welcome card
- **Validation**: All required fields validated, state required only for US
- **Navigation**: On save, goes to `/main` (onboarding) or pops back (edit mode)

#### Prayer Page
- **Landing**: Cross image (`assets/images/cross.PNG`), "Christ Growth" title, welcome message
- **Tabs**: "Pray for Others" and "Request Prayer"
- **My Prayer Requests Button**: 
  - Dynamic button at bottom (only shown if user has requests)
  - If unseen messages exist: Shows "You have a new message" with message icon
  - If no unseen messages: Shows "My Prayer Requests" with list icon
  - Clicking with unseen messages: Opens message inbox dialog
  - Clicking without unseen messages: Shows "My Prayer Requests" view
  - No auto-popup: Messages load in background, user clicks button when ready to view
- **Count Messages**: Displayed at bottom of Prayer Task Card and Request Prayer Sheet

#### Chapter Compass (Nav Page)
- **Lane Selector**: Pills for Topics, Feelings, Challenges, and Life Stages (mirrors backend `type` values). Switching lanes updates the subtitle and the filtered list without rebuilding the whole page
- **Tile Grid**: Two-column grid of rounded cards sorted alphabetically per lane so labels like “God's Promises” or “Financial Stress” always fit. Cards reuse the mint/green Explore aesthetic and remain tappable on tablets
- **Translation Selector**: Same dropdown chip as the Bible tab; keeps Compass picks aligned with the reader and Reflect
- **Reflection Sheet**: Selecting a tile calls `/api/bible/subject-chapters`, saves to history, and opens `ChapterGuideBottomSheet` with the topic title, reflection questions, and a single “Take me there” CTA
- **History Drawer**: Tapping the History button fetches `/api/bible/chapter-guide/history` and shows the last 20 picks. Selecting one replays the same sheet via `/api/bible/chapter-guide/details` (falls back to a fresh lookup if the chapter data has changed)
- **Navigation**: `Take me there` resolves the book + chapter IDs and pushes `/main/bible/chapter/{chapterId}`; the loading dialog handles slow lookups
- **Rate Limit**: Still uses the shared `bible-subject` 50/day allowance

#### Verse of the Day Tab
- **Purpose**: Daily landing tab (2nd in bottom navigation) that surfaces the globally selected verse rendered in the user’s preferred translation.
- **Visuals**: Uses the same curated gallery, fonts, and the new layout style presets as the verse sharing sheet. Each device stores a random background/font/style combo per verse so everyone sees the same scripture while their presentation feels personal.
- **Content**: Shows the verse reference, text, and translation tag on top of the supplied background (no date stamp to avoid timezone confusion).
- **Actions**: Pull-to-refresh fetches the latest verse; `Share as shown` exports the on-screen layout instantly, while `Customize & Share` opens the `VerseSharingSheet` with the same background/font/style preselected for optional tweaks.
- **Data Source**: `/api/bible/verse-of-day` (see Backend > Bible endpoints) which locks the verse for the entire community and renders text via the requesting user’s translation setting.

#### Bible Reader
- **Chapter View**: Formatted verses, superscript numbers, section titles, cross-references
- **Notes**: Add/edit verse notes, saved per user per verse
- **Translation Selector**: Dropdown with user preference saved in database

---

## Backend Structure (Node.js/Express)

### Project Structure

```
backend/src/
├── lib/
│   ├── ai.ts              # AI generation functions (Gemini)
│   ├── bible.ts           # Bible API integration (scripture.api.bible)
│   ├── database.ts        # Prisma client singleton
│   ├── firebase.ts        # Firebase Admin SDK initialization
│   ├── redis.ts           # Redis client, rate limiting, caching
│   └── data/
│       └── bible_metadata.ts  # Book metadata (facts, cross references)
├── middleware/
│   ├── auth.ts            # Firebase token verification
│   ├── admin.ts           # Admin role check
│   └── errorHandler.ts    # Error handling, custom errors
├── routes/
│   ├── auth.ts            # Authentication endpoints
│   ├── bible.ts           # Bible reader, Chapter Guide
│   ├── books.ts           # Books CRUD, featured books
│   ├── concerts.ts         # Concerts CRUD, featured concerts
│   ├── prayer.ts           # Prayer requests, tasks, matches
│   ├── reflect.ts          # Reflections, AI responses
│   ├── admin.ts            # Admin-only endpoints (reports, users)
│   └── users.ts            # User profile endpoints
└── index.ts                # Express app setup, route registration
```

### Middleware

- **authenticateToken**: Verifies Firebase ID token, sets `req.user`
- **requireAdmin**: Checks `req.user.role === 'ADMIN'`
- **requireRole**: Generic role check middleware

### Error Handling

- Custom error classes: `ValidationError`, `NotFoundError`, `ConflictError`, `ForbiddenError`
- Error handler middleware converts to HTTP responses
- AI errors propagate with retry logic at AI layer

---

## Authentication (Firebase)

### Frontend
- **Firebase Auth**: Google Sign-In only (email/password removed)
- **Google Sign-In Flow**:
  1. User clicks "Continue with Google" button
  2. Google Sign-In popup with account selection
  3. Firebase credential created from Google tokens
  4. User synced to backend database
  5. Profile completion check on first login
- **Token Management**: Auto-refresh, stored in memory (not persisted)
- **Interceptors**: `AuthInterceptor` adds `Authorization: Bearer {token}` to requests
- **Error Handling**: Comprehensive error messages for Firebase auth errors (account conflicts, network issues, credential problems)
- **Platform Support**: Configured for Android (SHA-1 fingerprints), Web (Client ID meta tag), and iOS-ready

### Backend
- **Firebase Admin SDK**: Verifies ID tokens from frontend
- **User Sync**: `/api/auth/sync` endpoint creates/updates user in database on first login
- **Database Link**: `User.firebaseUid` links Firebase user to database user
- **Profile Completion**: Backend checks if required profile fields are filled (firstName, lastName, city, country)

### Admin CMS
- **Login**: Firebase email/password (admin accounts use email/password), then verify admin role via `/api/auth/admin/login`
- **Protected Routes**: `ProtectedRoute` component checks Firebase auth + admin role

### Profile Onboarding Flow
1. User signs in with Google for first time
2. Backend creates user account via `/api/auth/sync`
3. Router checks profile completion via `needsProfileCompletion()`
4. If profile incomplete, redirects to `/profile/edit?onboarding=true`
5. User fills required fields: firstName, lastName, city, state (if USA), country
6. On save, navigates to `/main` and user can access app

---

## Email Integration (SendGrid)

### Overview
Christ Growth uses **SendGrid** for transactional email communication with users. All emails use SendGrid's Dynamic Templates feature for consistent branding and easy content updates.

### Configuration

**Environment Variables (Backend):**
- `SENDGRID_API_KEY` - SendGrid API key for authentication
- `SENDGRID_FROM_EMAIL` - Sender email address (default: `team@christgrowth.com`)
- `SENDGRID_FROM_NAME` - Sender display name (default: `Christ Growth`)
- `SENDGRID_WELCOME_TEMPLATE_ID` - Template ID for welcome emails
- `OPENAI_API_KEY` - Used for prayer request/message moderation (GPT-5 Nano)
- `OPENAI_MODERATION_MODEL` (optional) - Override the default `gpt-5-nano` moderation model

**Current Template:**
- **Welcome Email Template ID**: `d-41edd67d17484622b30ef340d63b4bc1`

### Implementation

**Email Service** (`backend/src/lib/email.ts`):
- `sendTemplatedEmail(params)` - Core function for sending templated emails
- `sendWelcomeEmail(email, firstName)` - Sends welcome email to new users

**Email Structure:**
All SendGrid emails use dynamic template data with the following fields:
- `to`: Recipient object with `{ email, name }`
- `from`: `{ email: 'team@christgrowth.com', name: 'Christ Growth' }`
- `replyTo`: Same as `from` (ensures replies go to team email)
- `templateId`: SendGrid template ID
- `dynamicTemplateData`: Template variables (see below)

### Dynamic Template Data

**Welcome Email Variables:**
```typescript
{
  subject: 'Welcome to Christ Growth!',
  title: 'We are excited you joined us!',
  main_text: '<p>HTML content with welcome message...</p>'
}
```

**Template Variable Format:**
- `{{subject}}` - Email subject line
- `{{title}}` - Main heading in email body
- `{{main_text}}` - HTML content for email body (supports inline styles)

### Email Triggers

**Welcome Email:**
- **Trigger**: New user signs up with Google OAuth
- **Location**: `backend/src/routes/auth.ts` (line 148-152)
- **Timing**: Sent immediately after user creation in database
- **Execution**: Fire-and-forget (does not block API response)
- **Recipient Data**:
  - Email: From Google OAuth (`decodedToken.email`)
  - Name: First name extracted from Google display name (`displayName.split(' ')[0]`)
- **Fallback**: If `WELCOME_TEMPLATE_ID` not configured, email is skipped with warning (app continues normally)

**Error Handling:**
- Email failures are logged but do not fail the user signup request
- Users can still access the app even if welcome email fails to send
- Errors caught and logged to console for debugging

### SendGrid Setup Requirements

**Admin Tasks:**
1. **Verify Sender Email**:
   - Must verify `team@christgrowth.com` in SendGrid console
   - Required before emails can be sent from this address

2. **Create Dynamic Templates**:
   - Templates use Handlebars syntax: `{{variable_name}}`
   - Template must include placeholders for: `{{subject}}`, `{{title}}`, `{{main_text}}`

3. **Environment Variables**:
   - Add SendGrid configuration to Railway deployment
   - Keep template IDs in sync between environments

### Adding New Email Types

When adding a new email type (e.g., password reset, prayer answered notification):

1. **Create Template in SendGrid**:
   - Design email with dynamic placeholders
   - Note the template ID

2. **Add Environment Variable**:
   - Add `SENDGRID_{TYPE}_TEMPLATE_ID` to `.env`
   - Update Railway environment variables

3. **Create Email Function**:
   ```typescript
   export async function sendCustomEmail(email: string, data: any): Promise<void> {
     await sendTemplatedEmail({
       to: { email, name: data.name },
       templateId: process.env.SENDGRID_CUSTOM_TEMPLATE_ID || '',
       dynamicTemplateData: {
         subject: 'Your Subject',
         title: 'Your Title',
         main_text: '<p>Your HTML content</p>',
         // Add custom variables here
       },
     });
   }
   ```

4. **Call from Route**:
   - Import email function
   - Call as fire-and-forget: `sendCustomEmail(...).catch(err => console.error(err))`

### Best Practices

1. **Fire-and-Forget Pattern**: Email sending should not block API responses
   ```typescript
   sendWelcomeEmail(email, firstName).catch((error) => {
     console.error('Failed to send email:', error);
   });
   ```

2. **Template Validation**: Check if template ID exists before attempting to send
   ```typescript
   if (!TEMPLATE_ID) {
     console.warn('Template not configured, skipping email');
     return;
   }
   ```

3. **HTML Content**: Use inline styles for email content (email clients don't support external CSS)
   ```html
   <p style='margin: 0; word-break: break-word;'>
     <span style='word-break: break-word;'>Content here</span>
   </p>
   ```

4. **Error Logging**: Always log email errors for debugging without failing the request
   ```typescript
   try {
     await sgMail.send(...);
     console.log(`Email sent successfully to ${email}`);
   } catch (error) {
     console.error('SendGrid error:', error);
     throw new Error(`Failed to send email: ${error.message}`);
   }
   ```

5. **Personalization**: Use user data from database/OAuth for personalized content
   - Extract first name: `displayName.split(' ')[0]`
   - Use actual email from user account
   - Include relevant context in dynamic data

### Testing

**Local Development:**
- SendGrid works in development with real API key
- Test emails will be sent to real addresses
- Use test email addresses or temporary email services for testing

**Production:**
- Verify sender email domain before going live
- Monitor SendGrid dashboard for delivery rates and bounces
- Check spam reports and maintain good sender reputation

---

## Admin CMS

### Purpose
Content management system for admins to manage:
- **Books**: CRUD, featured books, categories, images (R2 upload)
- **Concerts**: CRUD, featured concerts, autocomplete for artist/tour
- **Users**: View/edit users, ban/unban, comment bans
- **Review**: Review prayer reports, mark as resolved/dismissed
- **Moderation Logs**: View AI moderation decisions for all prayer requests and messages

### Navigation (Sidebar)
- Home (dashboard)
- Books (Add/Edit Books, Featured Books)
- Concerts (Add/Edit Concerts, Featured Concerts)
- Users (Add/Edit Users)
- Prayer Reports (review prayer reports)
- Review Station (review Tier 3 banned users)
- Moderation Logs (AI moderation history)

### Review Station
- **Purpose**: Review Tier 3 (banned) users and take action. Tier 2 (flagged) users are not banned and don't require review - they're just asked to revise their content.
- **Queue**: Shows unreviewed Tier 3 moderation logs in FIFO order (oldest first)
- **Actions Available**:
  - **Ban User**: Confirm/keep the ban (user remains banned)
  - **Warn & Unban**: Remove the ban but keep warning count (user can continue using app)
  - **Restore User**: Remove the ban completely (user restored to normal status)
- **Information Displayed**:
  - Tier 3 badge (banned)
  - Content type (Prayer Request or Prayer Message)
  - User information (name, email, warning count, ban status)
  - AI reasoning for the ban
  - Original prayer request context (for Prayer Message types)
  - Submitted content (prayer request or encouragement message)
- **Backend Endpoint**: `GET /api/admin/moderation-logs/unreviewed` (only returns Tier 3 logs)
- **Review Action Endpoint**: `POST /api/admin/moderation-logs/:logId/review` (marks log as reviewed and takes action)
- **Note**: Tier 2 users are automatically asked to revise their content and their warning count is incremented, but they are NOT banned. Only Tier 3 users are automatically banned and require admin review.

### Moderation Logs Page
- **Filters**: Search by email/name/text, filter by tier (1/2/3), filter by type (Request/Message)
- **Table Columns**: Date, User, Type (Badge), Text (truncated), Tier (Badge with icon), Warnings, Status (Banned/Active), Actions
- **Type Badges**:
  - "Prayer Request" (primary blue)
  - "Prayer Message" (lighter blue)
- **Details Sheet**: Shows full moderation details
  - Content Type badge
  - Moderation Decision (Tier badge with icon)
  - AI Reasoning
  - Original Prayer Request context (for PRAYER_MESSAGE types only)
  - Full text (dynamic label: "Prayer Request Text" or "Encouragement Message")
  - User Information (name, email, warning count, account status)
- **Statistics**: Shows total, approved, flagged, rejected counts

### Tech Stack
- **React 18** + **TypeScript**
- **shadcn/ui** components (Radix UI primitives)
- **Tailwind CSS** for styling
- **React Query** for server state
- **React Router** for navigation

---

## Features & Functionality

### 1. Prayer System

**Flow:**
1. User submits prayer request → **AI Moderation** (3-tier system)
   - Tier 1: Request posted (Status: ACTIVE)
   - Tier 2: User asked to revise, warning count incremented
   - Tier 3: User banned immediately
2. Another user requests next task → System assigns oldest ACTIVE request
3. Match created (PENDING) → Request status: IN_PRAYER
4. Intercessor completes → **AI Moderation** (if message provided)
   - Same 3-tier system with context of original request
   - Tier 1: Message saved, match completed
   - Tier 2/3: Same actions as prayer request moderation
5. Abandoned matches (30 min) → Automatically restored to queue

**AI Moderation (Both Prayer Requests & Messages):**
- **Tier 1 (Approved)**: Genuine content, typos OK, generic encouragement acceptable
- **Tier 2 (Flagged)**: Gibberish, mean language, political content, inappropriate advice
  - Action: User asked to revise with user-friendly error message
  - Warning count incremented
  - Logged to PrayerModerationLog
- **Tier 3 (Rejected)**: Money requests, personal info, scams, hate speech, explicit content
  - Action: User banned immediately (`isBanned = true`)
  - Requires admin to unban via Users page
  - Logged to PrayerModerationLog
- **Context-Aware**: Prayer messages include original request for better relevance checking
- **Logging**: All moderation decisions logged with AI reasoning for admin review

**Rate Limits:**
- 20 prayers/day (praying for others)
- 5 requests/day (submitting requests)
- 5 skips/day (skipping requests)

**Queue Logic:**
- FIFO (first-in-first-out) - oldest ACTIVE request first
- Excludes requests user has already skipped
- Excludes user's own requests

### 2. Reflections

**Flow:**
1. User writes reflection text (optional mood)
2. Backend checks Redis rate limit (10/day)
3. Fetches last 15 verses shown to user
4. Calls AI to generate response (excludes those verses)
   - AI returns ONLY scripture reference (e.g., "John 3:16"), NOT verse text
   - Strict formatting: single verse only, full book names, specific format requirements
5. Fetches verse text from Bible API using user's preferred translation
   - Retry logic: Up to 5 attempts if verse reference is malformed
   - Uses `getVerseText()` with 90-day Redis cache
6. Saves reflection + response to database
7. Returns reflection with AI response and actual verse text

**AI Response:**
- One flowing paragraph (<200 words)
- References verse by name (doesn't quote inline)
- Provides biblical context (who wrote it, their situation)
- Connects to user's reflection naturally
- Trinitarian theology, sincere tone

**Error Prevention:**
- AI does NOT generate verse text (eliminates misquoting risk)
- Bible API provides authoritative verse text in user's preferred translation
- Retry logic handles malformed references (up to 5 attempts before failing)

**AI Encouragement Preference:**
- Reflect loads `encouragementAiEnabled`/`encouragementAiNoted` on startup to decide if the disclosure banner should appear
- Users can opt out or in directly from the banner; the choice updates backend preferences and sets a local SharedPreferences flag
- The Account → AI Preferences card exposes the same toggle later, so the Reflect flow and account page stay in sync

### 3. Bible Reader

**Features:**
- Browse all 66 books
- Chapter-by-chapter reading
- Multiple translations - see Bible Version Management below for current list
- Formatted verses (superscript numbers, paragraphs)
- Section titles, cross-references
- User preference saved (default: NLT)
- **Explain Button**: Each chapter page surfaces an `Explain` outline button that calls `/api/bible/chapter-guide/details` to show the chapter summary + context sheet (independent of Compass reflection content)

#### Bible Version Management

**Available Versions** (as of current deployment):
- **NLT** - New Living Translation (default)
- **NASB1995** - New American Standard Bible 1995
- **KJV** - King James Version
- **WEB** - World English Bible
- **ASV** - American Standard Version

**API Provider:** scripture.api.bible (https://scripture.api.bible)

**Verse Fetching (`getVerseText`):**
- Fetches individual verse text from Bible API
- Used by Reflect feature to get authoritative verse text (AI returns only reference)
- Converts verse references (e.g., "John 3:16") to API format (e.g., "JHN.3.16")
- Cached in Redis for 90 days: `bible:verse:{version}:{verseRef}`
- Handles single verses only (no ranges)
- Falls back to NLT if user's preferred translation fails

**How to Add a New Bible Version:**

1. **Check Availability**: Test if the version is available with your API key
   ```bash
   curl -H "api-key: YOUR_API_KEY" "https://rest.api.bible/v1/bibles" | grep -i "version_name"
   ```

2. **Find the Version ID**: Look for the `id` field in the API response
   - Example: NASB1995 has ID `b8ee27bcd1cae43a-01`

3. **Update `backend/src/lib/bible.ts`**:
   - Add the version ID to `approvedVersionIds` Set (line ~146)
   - Add the ID mapping to `idToAbbreviation` object (line ~164)
   - Add the abbreviation to `BIBLE_ID_MAP` at top of file (line ~17)
   - If using abbreviation matching, add to `approvedAbbreviations` Set (line ~159)

4. **Bump Cache Version**: Change cache key version to force refresh
   ```typescript
   const cacheKey = 'bible:versions:list:v6'; // Increment version number
   ```

5. **Update Fallback List**: Add to static fallback list (line ~254) for offline resilience

6. **Deploy**: Push changes to Railway - cache will automatically refresh with new version

**Important Notes:**
- Some versions (like BSB - Berean Standard Bible) require premium API plans
- Test version availability before adding to whitelist: `curl -H "api-key: YOUR_KEY" "https://rest.api.bible/v1/bibles/VERSION_ID"`
- If you get `403 Forbidden`, the version requires a paid plan upgrade
- Cache TTL is 24 hours for version list, 90 days for Bible content
- Always increment cache version when modifying whitelist to force refresh

### 4. Chapter Compass (Nav Tab)

The Compass is a DB-backed system that maps tags (e.g., "Anxiety", "Hope") to curated Bible chapters with reflection questions.

**Flow:**
1. User selects a lane (Topics, I'm Feeling, I'm Going Through) from the pill selector
2. Tapping a tile calls `POST /api/bible/v2/tag-chapters` with `{ tag, category }`
3. Backend queries `ChapterTag` table for the best chapter match, fetches `ChapterContent` (summary) + `TagChapterQuestion` (reflection questions)
4. `ChapterGuideBottomSheet` opens — if questions exist they're shown, otherwise just the "Take me there" button
5. Pressing "Take me there" navigates to `/main/bible/chapter/{chapterId}`

**Compass Lanes and categories:**
| Lane label | `category` sent to backend |
|------------|--------------------------|
| Topics | `topics` |
| I'm Feeling | `feelings` |
| I'm Going Through | `goingThrough` |

**Database tables involved:**
- `ChapterTag` — maps `(tag, category)` to a chapter with a relevance score
- `ChapterContent` — stores chapter summary and leading context
- `TagChapterQuestion` — stores reflection questions per `(tag, chapter)` pair

**Adding or updating tags:**
Tags and their chapter mappings live in the database, not hardcoded in the app. To add a new tag:
1. Insert a row in `ChapterTag` with the tag name, category, chapter reference, and score
2. Insert reflection questions in `TagChapterQuestion` for that `(tag, chapter)` pair
3. The tag will automatically appear in the frontend tile grid (tiles come from `GET /api/bible/v2/tags/:category`)

**Old system (still exists, not used by main Compass):**
`POST /api/bible/subject-chapters` — AI-generated, still registered in case needed for fallback

**History Drawer:**
- History button opens a draggable sheet fed by `/api/bible/chapter-guide/history` (last 20 entries)
- Tapping an item calls `/api/bible/chapter-guide/details` to rebuild the reflection sheet with the exact chapter

**Rate Limits:**
- 50 subject lookups/day (shared `bible-subject` key)

**Explain vs Compass:**
- Compass sheets show reflection questions from `TagChapterQuestion`
- The Bible reader's `Explain` button calls `/api/bible/chapter-guide/details` for a chapter summary with no tag context attached

### 5. Prayer Milestone Share

After a user completes praying for someone, the backend checks their all-time prayer count. If it hits a milestone, a share card pops up automatically.

**Milestones:** 1st, 5th, 10th, 25th, then every 50 (50, 100, 150, 200, 250...)

**Card text example:**
> "I prayed for James from Lagos, Nigeria. This was my 10th prayer on Christ Growth. Come pray with me."
> www.christgrowth.com

The card uses a random background from `assets/images/background/`, renders at 3x resolution, and shares via the system share sheet (WhatsApp, Instagram, etc.).

**Backend:** The `POST /api/prayer/matches/:id/complete` response now includes:
- `totalPrayed` — all-time count for that user
- `isMilestone` — whether this count hits a threshold
- `prayedForName` — first name of the person prayed for (from their profile)
- `prayedForLocation` — formatted location ("city, state" for US; "city, Country" internationally)

**Privacy:** Only the requester's first name and city/country are used — never their full name or email. Location is only shown if they filled it in during onboarding.

**Milestone logic:**
```typescript
const isMilestone = [1, 5, 10, 25].includes(totalPrayed) || (totalPrayed >= 50 && totalPrayed % 50 === 0);
```

---

### 6. Force Update / Version Gate

On every app launch the app silently calls `GET /api/app/version` and compares the running version (from `package_info_plus`) against the backend-configured minimum.

- If the app is up to date → nothing happens, user sees the normal app
- If the app is out of date → a blocking full-screen "Update Required" screen appears with an "Update Now" button that opens the App Store / Play Store
- On web → skipped entirely (web always serves latest)
- If the network is down → user is let through (fail open, not closed)

**Configuring minimum versions in Railway:**
Set these 4 env vars on your backend service:
```
APP_MIN_VERSION_IOS=1.0.0
APP_MIN_VERSION_ANDROID=1.0.0
APP_STORE_URL_IOS=https://apps.apple.com/app/...
APP_STORE_URL_ANDROID=https://play.google.com/store/apps/details?id=...
```
To force an update, bump `APP_MIN_VERSION_IOS` or `APP_MIN_VERSION_ANDROID` to the new minimum. Changes take effect immediately — no backend redeploy required.

---

### 7. Bible 101

**Content:**
- Static JSON file: `frontend/assets/bible101.json`
- Structure: Sections → Lessons
- Content: Educational material about Bible basics
- Estimated reading time per lesson

**UI:**
- List of sections
- Expandable lessons
- Markdown rendering for content

---

## Styling & Theming

### Color Palette (Green Theme)

**Primary Colors:**
- `primaryColor`: `#1B5E20` (Rich forest green)
- `primaryLight`: `#4CAF50` (Vibrant green)
- `primaryDark`: `#0D3818` (Deep emerald)
- `secondaryColor`: `#66BB6A` (Fresh green accent)
- `accentColor`: `#FFD54F` (Warm gold)

**Neutral Colors:**
- `surfaceColor`: `#F8FAF9` (Subtle green tint)
- `backgroundColor`: `#FFFFFF`
- `textPrimary`: `#1A1A1A`
- `textSecondary`: `#6B7280`

### Typography

- **Font Family**: Google Fonts - Literata
- **Scale**: Display Large (32) → Label Small (10)
- **Weights**: Normal, Medium (500), Semi-bold (600), Bold

### Components

**Cards:**
- Border radius: 16px
- Border: 1px light gray
- Shadow: Soft (0x0F000000)
- Padding: 16px horizontal, 8px vertical

**Buttons:**
- Border radius: 12px
- Elevation: 0 (flat design)
- Primary: Green background, white text
- Outlined: Green border, green text

**Input Fields:**
- Border radius: 12px
- Filled background
- Focus: Green border (2px)

---

## Caching Strategies

### 1. AI Response Caching (Redis)

**Bible Background Cache (Chapters):**
- Key: `bible:bg:chapter:{translation}:{chapterRef}:{subject}:{promptVersion}`
- Example: `bible:bg:chapter:NLT:Romans 8:Humility:BG_CH_V7`
- TTL: 30 days
- Separate cache from verse backgrounds
- Subject included: same chapter gets different backgrounds for different topics
- Versioned (`BG_CH_V7`) to invalidate old cache on prompt changes
- Used by Chapter Guide feature

**Cache Flow:**
1. Check Redis before AI call
2. If cached → Return immediately
3. If not cached → Call AI, cache result, return

### 2. Verse/Chapter History (Database)

**Purpose**: Avoid repeating verses and chapters

**Reflection Responses:**
- Excludes last 15 verses (from ReflectionResponse table)
- Query: `ORDER BY createdAt DESC LIMIT 15`

**Subject Verses:**
- Excludes last 90 verses (from VerseGuideHistory table)
- Query: `ORDER BY createdAt DESC LIMIT 90`
- Backend endpoint exists but no frontend UI currently

**Chapter Guide:**
- Excludes last 90 chapters (from ChapterGuideHistory table)
- Query: `ORDER BY createdAt DESC LIMIT 90`

### 3. User Preferences & Profile

**Bible Translation:**
- Stored in `UserProfile.bibleTranslation`
- Default: "BSB"
- Cached in user session (fetched per request)

**Personal Information:**
- Stored in `UserProfile`: firstName, lastName, city, state (conditional), country
- Required for app access (collected on first login)
- US States: Dropdown with all 50 states (only shown when country = "United States")
- Countries: Dropdown with predefined list (United States, Canada, UK, Australia, etc.)
- Editable via Account page → Profile & Preferences

---

## Rate Limiting

### Implementation

**Redis Keys:**
- Format: `ratelimit:{userId}:{action}`
- Value: Counter (integer)
- TTL: Seconds until midnight UTC

**Functions:**
- `checkRateLimit(userId, action)`: Returns boolean (doesn't increment)
- `incrementRateLimit(userId, action)`: Increments after successful action

### Limits Summary

| Action | Limit | Purpose |
|--------|-------|---------|
| Prayers | 20/day | Community engagement, prevent abuse |
| Requests | 5/day | Prevent spam |
| Reflections | 10/day | AI cost control |
| Skips | 5/day | Prevent skipping abuse |
| Bible Explore | 50/day | AI cost control |
| Bible Subject | 50/day | AI cost control |

### Reset Logic

- TTL calculated: seconds until midnight UTC
- First action: Set counter to 1 with TTL
- Subsequent actions: Increment counter (TTL preserved)
- After midnight: Key expires, counter resets

---

## API Endpoints

### Authentication & User Profile
- `POST /api/auth/sync` - Sync Firebase user to database (creates user on first login)
- `GET /api/me` - Get current user with profile (includes personal info and preferences)
- `PATCH /api/me/preferences` - Update user preferences (denominations, bibleTranslation, bibleFontSize, includeApocrypha)
- `PATCH /api/me/profile` - Update personal information (firstName, lastName, city, state, country)
- `POST /api/auth/admin/login` - Admin login (verify role)

### Reflections
- `GET /api/reflect/entries` - List reflections (paginated, 10 per page)
- `POST /api/reflect/entries` - Create reflection (returns AI response)
- `DELETE /api/reflect/entries/:id` - Delete reflection
- `GET /api/reflect/stats` - Get remaining reflections for today

### Prayer
- `GET /api/prayer/requests` - List user's prayer requests
- `POST /api/prayer/requests` - Create prayer request (3/day limit)
- `GET /api/prayer/tasks/next` - Get next prayer task (15/day limit)
- `POST /api/prayer/matches/:id/complete` - Complete prayer task (optional message)
- `POST /api/prayer/skip` - Skip prayer request (5/day limit)
- `GET /api/prayer/limits` - Get daily limits status
- `GET /api/prayer/requests/messages` - Get encouraging messages from intercessors

### Bible
- `GET /api/bible/versions` - Get available translations
- `GET /api/bible/books` - List all 66 books
- `GET /api/bible/books/:bookId/chapters` - Get chapters for a book
- `GET /api/bible/chapters/:chapterId` - Get formatted chapter content
- `POST /api/bible/explore` - Get Bible Explore deep study (50/day limit)
- `POST /api/bible/subject-verses` - Get verse for topic/mood (50/day limit, no frontend UI currently)
- `POST /api/bible/subject-chapters` - Get chapter for topic/mood with background (50/day limit, used by Chapter Compass)
- `GET /api/bible/chapter-guide/history` - Last 20 Compass selections for the user (drives the History drawer)
- `GET /api/bible/chapter-guide/details` - Fetch cached chapter summary/context for a specific chapterRef (used by Compass History & Bible Explain)
- `GET /api/bible/notes` - List user's verse notes
- `POST /api/bible/notes` - Create/update verse note

### Chapter Compass v2
- `POST /api/bible/v2/tag-chapters` - Get chapter for a tag+category (`{ tag, category }`)
- `GET /api/bible/v2/tags` - Get all tags grouped by category
- `GET /api/bible/v2/tags/:category` - Get tags for a specific category (`topics`, `feelings`, `goingThrough`)

### App
- `GET /api/app/news` - App news/announcements (public)
- `GET /api/app/attributions` - Credits and Bible translation attributions (public)
- `GET /api/app/version` - Minimum required app version for iOS and Android (public, no auth)

### Books & Concerts
- `GET /api/books` - List books (query: `?featured=true` for featured)
- `POST /api/books` - Create book (admin only, R2 image upload)
- `PUT /api/books/:id` - Update book (admin only)
- `DELETE /api/books/:id` - Delete book (admin only)
- Same for concerts: `/api/concerts`

### Admin
- `GET /api/admin/reports` - List prayer reports
- `PUT /api/admin/reports/:id` - Update report status (admin only)
- `GET /api/admin/users` - List users (admin only)
- `PUT /api/admin/users/:id` - Update user (ban/unban, admin only)
- `GET /api/admin/moderation-logs` - List AI moderation logs (filterable by tier, type)
- `GET /api/admin/moderation-logs/unreviewed` - Get unreviewed Tier 3 moderation logs for Review Station (Tier 3 only - banned users)
- `POST /api/admin/moderation-logs/:logId/review` - Mark moderation log as reviewed and take action (ban/unban/warn) (admin only)

---

## Error Handling & Retry Logic

### AI API Retry Logic

**Function**: `retryAICall(fn, maxRetries=3)`

**Behavior:**
- Retries up to 3 times on JSON parsing errors
- Exponential backoff: 200ms, 400ms, 800ms
- Only retries on retryable errors (JSON parsing)
- Non-retryable errors (API errors, network) throw immediately

**Usage:**
All AI generation functions wrapped:
- `generateReflectionResponseWithGoogleAI`
- `generateBibleExplore`
- `generateSubjectVerses`
- `generateChapterBackground`

### Reflect Verse Reference Retry Logic

**Context**: `/api/reflect/entries` endpoint (POST)

**Behavior:**
- AI returns scripture reference, backend fetches verse text from Bible API
- If verse reference is malformed or Bible API fetch fails, retry AI generation
- Up to 5 attempts total before failing
- Each retry generates a new AI response (not just retrying the same reference)

**Flow:**
1. Call AI to get scripture reference + response text
2. Try to fetch verse text from Bible API using `getVerseText()`
3. If fetch fails (malformed reference or API error), loop back to step 1
4. After 5 failed attempts, return error to user
5. On success, save reflection with actual verse text

**Purpose**: Ensures users always get valid Bible verses (eliminates malformed reference errors)

### Error Types & Codes

**Backend Custom Errors:**
- `ValidationError`: Zod validation failures (400) - Optional `code` parameter
- `NotFoundError`: Resource not found (404)
- `ConflictError`: Rate limit exceeded, duplicate (409) - Optional `code` parameter
- `ForbiddenError`: Permission denied (403)

**Error Codes (Backend):**
Specific codes for moderation errors:
- `MODERATION_TIER_2_FLAGGED`: Content flagged for revision (ValidationError, 400)
- `MODERATION_TIER_3_BANNED`: User banned for severe violation (ConflictError, 409)

**Error Response Format (Backend):**
```json
{
  "error": "User-friendly message",
  "code": "MODERATION_TIER_2_FLAGGED",  // Optional
  "field": "details",                   // Optional (ValidationError only)
  "timestamp": "2025-01-01T00:00:00.000Z"
}
```

**Frontend Error Handling:**
- `ApiErrorHandler.parseError()`: Parses DioException and returns user-friendly `ApiErrorInfo`
- **Predefined Messages**:
  - **Tier 2**: "Please revise your content to be kind, supportive, and appropriate..."
  - **Tier 3**: "Your account has been temporarily suspended... contact support@christgrowth.com"
  - **Network Errors**: Timeout, connection errors with helpful messages
- **Helper Methods**:
  - `ApiErrorHandler.isBanError(error)`: Returns true for Tier 3 bans
  - `ApiErrorHandler.isFlaggedError(error)`: Returns true for Tier 2 flags
- **Duration**: Moderation errors shown for 6-8 seconds (longer for user to read)

**Error Handler Middleware:**
- Converts custom errors to HTTP responses with codes
- Logs errors for debugging (different levels for 4xx vs 5xx)
- Returns consistent error format

---

## Development Workflow

### Prerequisites

Before you can run anything, make sure you have the following installed:

| Tool | Version | Install |
|------|---------|---------|
| Node.js | 18+ | https://nodejs.org |
| Flutter | 3.44.1+ | See below |
| Docker + Docker Compose | Any recent version | https://docs.docker.com/get-docker/ |
| Git | Any | https://git-scm.com |

#### Installing Flutter

**Mac/Linux (recommended):**
```bash
git clone https://github.com/flutter/flutter.git ~/flutter
echo 'export PATH="$HOME/flutter/bin:$PATH"' >> ~/.bashrc   # or ~/.zshrc
source ~/.bashrc
flutter doctor
```

**Windows WSL2 (Ubuntu):**
Do NOT use `snap install flutter` — it fails with classic confinement errors on WSL2. Use the git clone method above instead.

**Verify Flutter works:**
```bash
flutter --version
# Should show Flutter 3.44.1 or later
```

---

### Step 1 — Clone and configure environment variables

```bash
git clone <your-repo-url>
cd prayer
```

#### Backend environment variables

Create a file at `backend/.env` (copy from the example):
```bash
cp backend/env.example backend/.env
```

Then open `backend/.env` and fill in the real values:

| Variable | Where to get it |
|----------|----------------|
| `DATABASE_URL` | Railway → your Postgres service → Connect tab |
| `REDIS_URL` | Railway → your Redis service → Connect tab |
| `FIREBASE_PROJECT_ID` | Firebase Console → Project Settings |
| `FIREBASE_CLIENT_EMAIL` | Firebase Console → Project Settings → Service Accounts → Generate new private key |
| `FIREBASE_PRIVATE_KEY` | Same JSON file as above (include the full `-----BEGIN...-----END` block, wrapped in quotes) |
| `VERTEX_AI_API_KEY` | Google Cloud Console → APIs & Services → Credentials |
| `BIBLE_API_KEY` | https://scripture.api.bible → sign up for free tier |
| `SENDGRID_API_KEY` | SendGrid dashboard → Settings → API Keys |
| `R2_*` | Cloudflare dashboard → R2 → your bucket → Manage API tokens |
| `OPENAI_API_KEY` | https://platform.openai.com → API Keys (used for prayer moderation) |

**Force update env vars** (set these in Railway once your app is live in the stores):
| Variable | Example | Purpose |
|----------|---------|---------|
| `APP_MIN_VERSION_IOS` | `1.0.0` | Minimum iOS version — bump to force update |
| `APP_MIN_VERSION_ANDROID` | `1.0.0` | Minimum Android version |
| `APP_STORE_URL_IOS` | `https://apps.apple.com/app/...` | Paste your App Store link |
| `APP_STORE_URL_ANDROID` | `https://play.google.com/store/apps/details?id=...` | Paste your Play Store link |

#### Frontend environment variables

Create `frontend/assets/config.env`:
```
API_BASE_URL=http://localhost:3001
```
Change to your Railway backend URL for production builds.

#### Admin environment variables

Create `admin/.env`:
```
VITE_API_URL=http://localhost:3001
```

---

### Step 2 — Start the database and cache (local only)

The backend needs PostgreSQL and Redis. The easiest way locally is Docker:

```bash
cd infra
docker compose up -d
```

This starts:
- PostgreSQL on port 5432
- Redis on port 6379

> **Note:** If you're pointing at Railway's production database (using the Railway DATABASE_URL), skip this step. Just make sure you don't accidentally run migrations against prod.

---

### Step 3 — Start the backend

```bash
cd backend
npm install          # first time only
npm run dev
```

The API runs at `http://localhost:3001`. You'll see `Server running on port 3001` when it's ready.

If it's your first time running against a fresh database:
```bash
npx prisma migrate deploy   # apply all migrations
npx prisma generate         # regenerate the Prisma client
```

---

### Step 4 — Start the Flutter frontend

```bash
cd frontend
flutter pub get      # install packages (first time only)
```

> **IMPORTANT — Code generation step:** Any time you change a data model (`.dart` files that use `@freezed` or `@JsonSerializable`), you must run this or the app won't compile:
> ```bash
> flutter pub run build_runner build --delete-conflicting-outputs
> ```
> You only need to run this after model changes, not every time.

Then start the app:
```bash
flutter run -d web-server --web-port 3002
```

Open `http://localhost:3002` in your browser. The app should load and show the login screen.

---

### Step 5 — Start the Admin CMS (optional)

```bash
cd admin
npm install      # first time only
npm run dev
```

Admin runs at `http://localhost:5173`. Log in with a Firebase account that has the `ADMIN` role in the database.

---

### Making changes

**Changed a data model in Flutter?**
Run `flutter pub run build_runner build --delete-conflicting-outputs` before running the app again.

**Changed the Prisma schema?**
```bash
cd backend
npx prisma migrate dev --name describe_your_change   # creates migration + updates client
```

**Added a new backend route?**
Register it in `backend/src/index.ts` (see the existing `app.use(...)` lines as examples).

---

### Database Migrations

**Prisma:**
- `npx prisma migrate dev` — create a new migration during development
- `npx prisma migrate deploy` — apply pending migrations (used in production/Railway)
- `npx prisma generate` — regenerate Prisma client after schema changes

**Production (Railway):**
The backend Dockerfile runs `npx prisma migrate deploy` automatically on startup so migrations run on every deploy.

---

### Building for Release

#### Flutter Web
```bash
cd frontend
flutter build web
```
Deploy the `frontend/build/web` folder to any static host (Netlify, Vercel, etc.).

#### iOS (App Store)
Requires a Mac with Xcode installed.
```bash
cd frontend
flutter build ios --release
```
Open `frontend/ios/Runner.xcworkspace` in Xcode, set your team and signing certificate, then Archive → Distribute App → App Store Connect.

#### Android (Play Store)
You need a keystore file. If you haven't created one yet:
```bash
keytool -genkey -v -keystore ~/christgrowth.jks -keyAlias christgrowth -keyalg RSA -keysize 2048 -validity 10000
```

Then build:
```bash
cd frontend
flutter build appbundle --release
```
Upload the `.aab` file from `frontend/build/app/outputs/bundle/release/` to Google Play Console.

#### Admin CMS (Netlify)
```bash
cd admin
npm run build
```
Deploy the `admin/dist/` folder to Netlify.

---

### Deploying the Backend (Railway)

Push to your connected branch — Railway auto-deploys. The Dockerfile handles everything:
1. Installs dependencies
2. Compiles TypeScript → JavaScript
3. Runs `npx prisma migrate deploy`
4. Starts the server

---

### Force Update — How to bump the minimum app version

Once users have the app installed, you can force them to update by changing these env vars in Railway (no redeploy needed — they're read at runtime):

1. Go to Railway → your backend service → Variables
2. Set `APP_MIN_VERSION_IOS` and/or `APP_MIN_VERSION_ANDROID` to the new minimum version (e.g., `1.1.0`)
3. Save — the next time a user opens the app on an older version, they'll see a blocking "Update Required" screen

The version number in the app comes from `frontend/pubspec.yaml` line 6: `version: 1.0.3+7` (format: `versionName+versionCode`).

---

## Key Implementation Details

### Verse Exclusion Logic

**Reflections:**
- Excludes last 15 verses (from ReflectionResponse)
- Ensures ~1.5 days of unique verses at 10/day limit

**Subject Verses:**
- Excludes last 90 verses (from VerseGuideHistory)
- Ensures variety for topic/mood searches (backend endpoint only, no frontend UI)

### Literary Genre Derivation

**Programmatic (Not AI):**
- Book name extracted from verse reference (regex: `^[^0-9:]+`)
- Lookup table maps book name to genre:
  - Law/Torah: Genesis, Exodus, Leviticus, Numbers, Deuteronomy
  - Historical Narrative: Joshua → Esther
  - Poetry: Psalms, Song of Songs
  - Wisdom Literature: Proverbs, Ecclesiastes, Job
  - Prophecy: Isaiah → Malachi
  - Gospel: Matthew, Mark, Luke, John
  - Epistolary: Romans → Jude
  - Apocalyptic: Daniel (sections), Revelation

### Prayer Queue Management

**Abandoned Match Cleanup:**
- Runs on `/api/prayer/tasks/next` request
- Finds PENDING matches older than 30 minutes
- Deletes matches, restores requests to ACTIVE
- Ensures requests don't get stuck in IN_PRAYER

**FIFO Queue:**
- `ORDER BY createdAt ASC` for oldest ACTIVE requests
- Excludes user's own requests
- Excludes requests user has skipped

**Per-User Availability (UI):**
- Endpoint: `GET /api/prayer/queue/available` — lightweight, non-reserving snapshot
- Eligibility criteria used for availability and count:
  - `status = ACTIVE`
  - `userId != currentUser`
  - Not previously matched by the current user
  - Not previously skipped by the current user
- Response fields:
  - `available`: boolean — at least one eligible request exists
  - `approxCount`: number — small capped count (e.g., up to 25)
  - `more`: boolean — true if more than cap exists

**Frontend Button Logic:**
- Show “Pray for Others” only when BOTH are true:
  - Daily allowance remaining (`/api/prayer/limits`), and
  - `available == true` from `/api/prayer/queue/available`
- Badge: “X prayer requests available” (uses `approxCount`)
- If allowance is 0 → show daily limit message (no queue message)
- If allowance > 0 and `available == false` → show “No prayer requests available right now”

### Cache Invalidation

**Prompt Version Changes:**
- Update version constant (e.g., `BG_V4` → `BG_V5`)
- Old cache keys ignored (different format)
- New cache entries build naturally
- No manual cache clearing needed

### Conditional UI Rendering

**Bible Background Sections:**
- `Literary Genre`: Always shown (programmatic, always exists)
- `Book Structure`: Conditional (only if contains specific info, not "not clearly specified")
- `Study Questions`: Conditional (only if array not empty - AI includes only if meaningful academic prompts can be crafted)
- `Reflection Questions`: Conditional (only if array not empty - AI includes only if meaningful devotional prompts can be crafted)
- `Debated Points`: Conditional (only if array not empty)
- `Historical Context`: Always shown (has fallback message)

**No Forced Content:** If AI cannot craft meaningful study or reflection questions, it returns empty arrays and UI should not display empty sections

---

## Important Notes for AI Assistants

1. **Theological Framework**: Always use Trinitarian language (Father, Son, Holy Spirit). Avoid denominational-specific terms when possible.

2. **AI Prompts**: When modifying AI prompts, update the cache version (e.g., `BG_V4` → `BG_V5`) to invalidate old cache.

3. **Rate Limits**: Respect rate limits - check before incrementing, increment after successful action.

4. **Cache Keys**: Use consistent cache key formats. Include translation and prompt version.

5. **Database Indexes**: Leverage existing indexes for queries (userId + createdAt, status + createdAt, etc.).

6. **Error Handling**: Use custom error classes (ValidationError, ConflictError) for consistent error responses.

7. **Verse Exclusion**: Always fetch exclusion lists before calling AI to avoid repetition.

8. **Conditional Rendering**: Follow UI patterns for conditional sections (only show if data exists, not if empty/fallback).

9. **Retry Logic**: All AI calls use `retryAICall()` wrapper for automatic retry on JSON parsing errors.

10. **Firebase Auth**: All authenticated endpoints use `authenticateToken` middleware. Admin endpoints also use `requireAdmin`.

11. **AI Moderation**: All prayer requests and encouragement messages are moderated using 3-tier AI system:
    - Always use `moderatePrayerRequest()` or `moderatePrayerMessage()` before saving content
    - Tier 3 bans require immediate action (`isBanned = true`, set `bannedAt` and `bannedReason`)
    - All moderation decisions must be logged to `PrayerModerationLog` for admin review
    - Prayer message moderation is context-aware (includes original prayer request)

12. **Error Codes**: When adding moderation or validation errors:
    - Use error codes (e.g., `MODERATION_TIER_2_FLAGGED`, `MODERATION_TIER_3_BANNED`)
    - Update `ApiErrorHandler` in frontend with predefined user-friendly messages
    - Backend error responses include `code` field for frontend parsing
    - Frontend uses `ApiErrorHandler.parseError()` for all error handling

13. **User-Friendly Errors**: Never show raw error messages to users:
    - Backend provides technical error messages with codes
    - Frontend converts to friendly, actionable messages
    - Moderation errors shown for longer duration (6-8 seconds)
    - Ban messages include support contact information

14. **Admin Transparency**: Moderation decisions visible to admins:
    - All AI moderation logged with reasoning
    - Admin can filter by tier (1/2/3) and type (Request/Message)
    - Context shown for prayer message moderation (original request)
    - Warning counts tracked per user for pattern identification

---

This document should be updated as the application evolves. Keep it current to ensure future AI assistants have accurate information.
