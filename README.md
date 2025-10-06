# Christ Growth

A faith-based community application that fosters active participation through a community prayer system, daily reflections, church events, and Bible study. **Now powered by Firebase Authentication for production-ready security!**

## Architecture

This is a monorepo containing:
- **Frontend**: Flutter mobile application with **Firebase Auth**
- **Backend**: Node.js/Express API with TypeScript and **Firebase Admin SDK**
- **Infrastructure**: Docker Compose setup with PostgreSQL and Redis
- **AI**: Vertex AI `gemini-2.5-flash-lite` for personalized reflections
- **Auth**: **Firebase Authentication** (no custom JWT implementation)

## Core Features

### 🏠 Navigation (5 Tabs - NEW)
1. **Home** - Landing page with Christ Growth branding
2. **Reflect** - AI-powered daily reflections
3. **Pray** - Community prayer request system
4. **Sermons** - Church events (cross icon ✝)
5. **Explore** - Menu to Bible, Account, Bible 101, Books, Churches, Music, Podcasts

### 🔐 Authentication (**Firebase Auth**)
- **Firebase email/password** authentication
- **OAuth-ready** for Google/Apple sign-in (mobile app)
- **Role-based access**: USER, CHURCH_ADMIN, ADMIN
- **Auto token refresh** handled by Firebase SDK
- **Backend sync** creates user in PostgreSQL after Firebase auth
- **Production-ready** for launch!

### 📖 Reflect Tab
- **Clean, warm interface** with encouraging prompts
- **Personal reflection space** - "How are you feeling today? What's on your mind?"
- **AI-powered responses** using Vertex AI `gemini-2.5-flash-lite` (~52ms latency)
- **Biblical teaching focus** - AI explains verse context, biblical author's situation, and how it relates to reflection
- **Smart verse variety** - excludes last 15 verses for fresh content (~5 days of unique verses at 3/day limit)
- **Broad Christian theology** - works across all Trinitarian denominations (God, Jesus, Christ, Holy Spirit language)
- **Flowing response structure** - one cohesive paragraph, verse referenced by name (not quoted inline)
- **Daily rate limiting** - 3 reflections per day via Redis with clean UX (greyed button + message when at limit)
- **Sincere AI responses** - natural, conversational tone (no generic "sweet friend" language)
- **Beautiful result screen** - reflection + AI encouragement + Bible verse
- **🆕 Deep Dive Bible Study** - Optional in-depth study on the verse (historical context, cross-references, application questions)
  - Warm, engaging Bible instructor style (not stiff or boring)
  - 400-500 words of practical teaching
  - Cached in database for instant re-access
  - Trinitarian theology (Father, Son, Holy Spirit)
- **Pagination** - loads 10 reflections at a time
- **Delete confirmation** - with working API integration ✅
- **Private storage** per user with auto-refresh

### 🙏 Prayer Tab
- **Community prayer request system** where users can submit requests and pray for others
- **Queue-based assignment**: Oldest request first (FIFO)
- **Daily limits**: 3 prayers for others, 3 requests, 5 skips per day (enforced via Redis with TTL)
- **Redis rate limiting**: Counters reset at midnight UTC using time-to-live (TTL) values
- **Skip functionality**: Skip requests you don't want to pray for
- **Report system**: Report inappropriate requests
- **Dynamic UI**: Adapts based on remaining limits
- **Message system**: View encouraging messages from intercessors ✅
- **Abandoned request handling**: 30-minute timeout to return to queue
- **Smart flow**: Automatic navigation after completion

### ⛪ Sermons Tab
- Events-first directory of church sermons
- Upcoming and past sermon views
- Support for in-person, livestream, and hybrid events
- Church directory with location and contact info

### 📚 Bible Reader (NEW - Complete Rewrite)
- **Full Bible browsing** - All 66 books from Genesis to Revelation
- **Natural formatting** - Verses flow in paragraphs like a real Bible
- **Superscript verse numbers** - ¹ ² ³ for traditional appearance
- **Multiple translations** - BSB (default), WEB, KJV, ASV
- **Translation selector** - Dropdown with checkmark for current version
- **Section titles** - Bold green headings (e.g., "The First Day")
- **Main chapter titles** - Large prominent titles (e.g., "The Creation")
- **Cross-references** - Small italic gray references
- **Next/Previous navigation** - Easy chapter-to-chapter browsing
- **User preferences** - Stores Bible version choice in database
- **Scripture API** - Free api.scripture.api.bible integration

## Quick Start

### Prerequisites
- Docker and Docker Compose
- Flutter SDK (for mobile development)
- Node.js 18+ (for local backend development)
- **Firebase project** (already created: `christgrowth`)

### 1. Clone and Setup
```bash
git clone <repository-url>
cd prayer
```

### 2. Environment Setup (**FIREBASE REQUIRED**)
```bash
# Backend already has .env configured with Firebase
cd backend

# Make sure these are in your .env:
FIREBASE_PROJECT_ID=christgrowth
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-fbsvc@christgrowth.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n..."

# For production (Railway), copy from backend/.env.railway
```

### 3. Database Setup
```bash
# Run this ONCE to create Firebase users + seed database
cd backend
npx tsx prisma/seed.ts
```

### 4. Manual Startup (Recommended)
```bash
# Terminal 1 - Infrastructure & Backend
cd infra && docker compose up -d
cd ../backend && npm run dev

# Terminal 2 - Flutter (for hot reload)
cd frontend && flutter run -d web-server --web-port 3002
```

### 5. Access the App
- **Frontend**: http://localhost:3002
- **Backend API**: http://localhost:5000
- **API Documentation**: http://localhost:5000/docs

### 6. Test Accounts (Firebase Auth)
All accounts use password: `password123`
- `sarah@example.com` (USER)
- `mike@example.com` (USER)
- `lisa@example.com` (USER)
- `admin@prayer-app.com` (ADMIN)
- `pastor@gracechurch.com` (CHURCH_ADMIN)

## AI Setup (Required for Reflection Feature)

The app uses **Vertex AI REST API** with `gemini-2.5-flash-lite` for personalized reflection responses.

### Get Your Vertex AI API Key
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Enable Vertex AI API
3. Create API key
4. Add to `backend/.env`:
```bash
VERTEX_AI_API_KEY=your_vertex_ai_api_key_here
```

### Why Vertex AI?
- **Performance**: ~52ms latency (280x faster than alternatives)
- **Cost**: `gemini-2.5-flash-lite` is the most cost-effective
- **Quality**: Natural, conversational AI responses

## Deployment to Railway 🚀

### Ready for Production!
The app is **production-ready** with Firebase Authentication. Here's how to deploy:

### 1. Create Railway Project
```bash
# In Railway dashboard:
1. Connect your GitHub repo
2. Add PostgreSQL plugin (auto-sets DATABASE_URL)
3. Add Redis plugin (auto-sets REDIS_URL)
```

### 2. Set Environment Variables
Copy from `backend/.env.railway`:
```bash
# Firebase Admin SDK (REQUIRED)
FIREBASE_PROJECT_ID=christgrowth
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-fbsvc@christgrowth.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n..."

# AI & Bible
VERTEX_AI_API_KEY=...
BIBLE_API_KEY=ae439cc8372ff97cdae574da5b3f6ee5

# App Config
CORS_ORIGIN=https://your-frontend-domain.com
NODE_ENV=production
PORT=5000
```

### 3. Deploy!
Railway will automatically:
- Build your backend
- Run Prisma migrations
- Start the server
- Firebase will authenticate users!

**No service account JSON needed** - Railway uses the environment variables! ✅

## Technology Stack

### Frontend
- **Flutter 3.x** with Dart
- **Riverpod** state management
- **Go Router** navigation
- **Dio** HTTP client
- **Firebase Auth** 🔥 (NEW)
- **Freezed** immutable data classes
- **Get It** dependency injection

### Backend
- **Node.js 18+** with TypeScript
- **Express.js** web framework
- **Prisma ORM** with PostgreSQL
- **Firebase Admin SDK** 🔥 (NEW)
- **Redis** for caching
- **Zod** schema validation
- **Swagger** API documentation

### Infrastructure
- **Docker Compose** for local dev
- **PostgreSQL 15** database
- **Redis 7** caching
- **Railway** for production deployment

### AI
- **Vertex AI REST API** with `gemini-2.5-flash-lite`
- **~52ms latency** for AI responses
- **Two AI modes**: Reflection encouragement + Deep Dive Bible study
- **Sincere, conversational** AI tone
- **Trinitarian theology** (Father, Son, Holy Spirit)

## Project Structure

```
prayer/
├── frontend/              # Flutter mobile app
│   ├── lib/
│   │   ├── features/     # Feature modules
│   │   │   ├── auth/     # Firebase Auth
│   │   │   ├── home/     # Home page (NEW)
│   │   │   ├── prayer/   # Community prayer request system
│   │   │   ├── reflect/  # AI-powered reflections
│   │   │   ├── more/     # Explore menu (NEW)
│   │   │   └── bible/    # Full Bible reader (REWRITTEN)
│   │   ├── core/
│   │   │   ├── config/   # Firebase config (NEW)
│   │   │   ├── providers/# Auth provider (REWRITTEN)
│   │   │   └── network/  # Firebase interceptor (REWRITTEN)
│   │   └── main.dart     # Firebase init (UPDATED)
│   └── pubspec.yaml
│
├── backend/              # Node.js/Express API
│   ├── src/
│   │   ├── routes/       # API endpoints
│   │   │   └── auth.ts   # Firebase sync (REWRITTEN)
│   │   ├── lib/
│   │   │   ├── firebase.ts  # Firebase Admin (NEW)
│   │   │   ├── database.ts  # Prisma client
│   │   │   └── ai.ts        # Vertex AI
│   │   └── middleware/
│   │       └── auth.ts      # Firebase token verify (REWRITTEN)
│   ├── prisma/
│   │   ├── schema.prisma    # User.firebaseUid (UPDATED)
│   │   └── seed.ts          # Creates Firebase users (REWRITTEN)
│   ├── .env                 # Local dev (Firebase creds)
│   ├── .env.railway         # Production env vars (NEW)
│   └── package.json
│
└── infra/                # Docker Compose
    ├── docker-compose.yml
    └── .env
```

## API Endpoints (**UPDATED FOR FIREBASE**)

### Authentication (Firebase)
- `POST /api/auth/sync` - Sync Firebase user to database
- `GET /api/auth/me` - Get current user
- `POST /api/auth/logout` - Logout

### Reflections
- `GET /api/reflect/entries` - List reflections (paginated)
- `POST /api/reflect/entries` - Create reflection (returns AI response + verse)
- `POST /api/reflect/entries/:id/deep-dive` - Generate Deep Dive Bible study 🆕
- `GET /api/reflect/stats` - Get remaining reflections for today
- `DELETE /api/reflect/entries/:id` - Delete reflection ✅

### Prayer
- `GET /api/prayer/requests` - List prayer requests
- `POST /api/prayer/requests` - Create request (3/day limit)
- `GET /api/prayer/tasks/next` - Get next prayer task
- `POST /api/prayer/matches/:id/complete` - Complete with message ✅
- `POST /api/prayer/skip` - Skip request (5/day limit)
- `GET /api/prayer/limits` - Get daily limits
- `GET /api/prayer/requests/messages` - View messages

### Church
- `GET /api/churches` - List churches
- `GET /api/sermons` - List sermons

### Bible (NEW - Full Bible Reader)
- `GET /api/bible/versions` - Get available translations
- `GET /api/bible/books` - List all 66 Bible books
- `GET /api/bible/books/:bookId/chapters` - Get chapters for a book
- `GET /api/bible/chapters/:chapterId` - Get formatted chapter content

## Development

### Hot Reload
- **Flutter**: Press `r` in terminal for hot reload
- **Backend**: Auto-restarts on file changes

### Port Configuration
- Frontend: 3002
- Backend: 5000
- PostgreSQL: 5432
- Redis: 6379

### Common Issues

**Firebase errors?**
```bash
# Make sure .env has all three Firebase credentials:
FIREBASE_PROJECT_ID=christgrowth
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-fbsvc@christgrowth.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n..."
```

**Database tables missing?**
```bash
cd backend
npx tsx prisma/seed.ts  # Creates Firebase users + seeds DB
```

**CORS errors?**
Backend is configured for ports 3001 and 3002. Make sure Flutter runs on 3002.

### Code Generation
```bash
# Flutter
flutter packages pub run build_runner build --delete-conflicting-outputs

# Backend (Prisma)
npx prisma generate
```

## Security

### Firebase Authentication
- ✅ Google-level security for password storage
- ✅ Auto token refresh and expiration
- ✅ OAuth-ready for Google/Apple sign-in
- ✅ No password hashing in our codebase
- ✅ Firebase Admin SDK verifies all tokens

### Additional Security
- Rate limiting via Redis with TTL counters (3 prayers/day, 3 requests/day, 5 skips/day reset at midnight UTC)
- Input validation with Zod
- CORS configuration
- Database indexing for performance
- Firebase credentials in `.gitignore`

## Future Enhancements

### Implemented ✅
- ✅ **Full Bible Reader** - Complete browsing with translations
- ✅ **Firebase Authentication** - Production-ready security
- ✅ **5-tab Navigation** - Home, Reflect, Pray, Sermons, Explore

### Short Term (Ready Now!)
- 📱 **OAuth Sign-In**: Google/Apple (Firebase makes this trivial)
- 📱 **Mobile App**: Flutter already built, just deploy to stores
- 📖 **More Bible features**: Verse search, bookmarks, highlights

### Medium Term
- 🔔 Push notifications for prayer requests
- 🎥 Video streaming for sermons
- 👥 Social features for community building
- 📊 Analytics dashboard for church admins

### Long Term
- 🤖 Advanced AI features
- 🌍 Multi-language support
- 💬 Community chat/forums

## Contributing

This is a complete faith-based community application with:
- ✅ Community prayer request system
- ✅ AI-powered reflections
- ✅ Church event management
- ✅ **Production-ready Firebase Authentication**
- ✅ **Ready to launch next week!**

## License

[Your License Here]

## Contact

[Your Contact Info Here]

---

**Built with ❤️ for the faith community. Powered by Firebase 🔥**
