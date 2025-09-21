# Christ Growth

A faith-based community application that fosters active participation through prayer swaps, daily reflections, church events, and Bible study.

## Architecture

This is a monorepo containing:
- **Frontend**: Flutter mobile application
- **Backend**: Node.js/Express API with TypeScript
- **Infrastructure**: Docker Compose setup with PostgreSQL and Redis

## Core Features

### Reflect Tab (Redesigned)
- **Clean, warm interface** styled like Prayer page with encouraging prompts
- **Personal reflection space** - "How are you feeling today? What's on your mind? How was your day?"
- **Large text input** for detailed, personal reflections (no mood presets)
- **AI-powered responses** using Vertex AI `gemini-2.5-flash-lite` (REST API)
- **Performance**: ~52ms median latency (vs 14,680ms with other APIs)
- **Sincere AI responses** - natural, conversational tone (no generic language)
- **Beautiful result screen** - displays user's reflection + AI encouragement + Bible verse
- **Pagination** - loads 10 reflections at a time (handles years of data efficiently)
- **Delete confirmation** - prevents accidental deletions
- **Private storage** per user with auto-refresh

### Prayer Tab
- "Give-to-receive" prayer request system
- Users must pray for others before posting their own requests
- **Queue-based assignment**: System assigns oldest available prayer request from the queue
- **Daily limits**: 3 prayers for others per day, 3 prayer requests per day, 5 skips per day
- **Skip functionality**: Users can skip prayer requests they don't want to pray for
- **Report system**: Users can report inappropriate requests with predefined reasons
- **Dynamic UI**: Main screen adapts based on remaining limits and available requests
- **Message viewing system**: Users can see encouraging messages left by others who prayed for their requests
- **Dynamic "View Messages" button**: Appears only for requests with completed prayer matches containing messages
- **Abandoned request handling**: 30-minute timeout system to return abandoned requests to queue
- **Prayer Need Dialog**: "Do you need prayer today?" dialog after completing prayer tasks
- **Prayer Request Dialog**: Dedicated form for submitting prayer requests
- **Real-time updates**: "My Requests" tab fetches fresh data when switched to
- **User-friendly empty states**: Better UX with encouraging messages
- **Optional encouraging messages**: Intercessors can leave encouraging words after prayer completion
- **Smart flow redirection**: Automatic navigation to prayer box after completion
- **Active community participation**: Through prayer swaps and daily limits

### Church Tab
- Events-first directory of church sermons
- Upcoming and past sermon views with improved tab visibility
- Support for in-person, livestream, and hybrid events

### Bible Tab
- Verse of the Day display
- Bible passage lookup with caching
- Multiple translation support

## Quick Start

### Prerequisites
- Docker and Docker Compose
- Flutter SDK (for mobile development)
- Node.js 18+ (for local backend development)

### 1. Clone and Setup
```bash
git clone <repository-url>
cd prayer
```

### 2. Environment Setup
```bash
# Copy environment templates
cp infra/.env.example infra/.env
cp backend/.env.example backend/.env

# Edit the .env files with your configuration
```

### 3. Manual Startup (Recommended)
```bash
# Terminal 1 - Infrastructure & Backend
cd infra && docker compose up -d
cd ../backend && npm run dev

# Terminal 2 - Flutter (for hot reload)
cd frontend && flutter run -d web-server --web-port 3002
```

### 4. Access the App
- **Frontend**: http://localhost:3002
- **Backend API**: http://localhost:5000
- **API Documentation**: http://localhost:5000/docs

### 5. Test Accounts
- `sarah@example.com` / `password123`
- `mike@example.com` / `password123`
- `lisa@example.com` / `password123`
- `admin@prayer-app.com` / `password123`
- `pastor@gracechurch.com` / `password123`

## AI Setup (Required for Reflection Feature)

### Vertex AI Integration for Reflection Responses
**IMPORTANT**: This app uses Vertex AI REST API with `gemini-2.5-flash-lite` model for optimal performance and cost efficiency.

#### Setup Steps:
1. **Create Vertex AI API Key**:
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Navigate to "APIs & Services" > "Credentials"
   - Click "Create Credentials" > "API Key"
   - Copy the generated API key

2. **Add to Backend Environment**:
   ```bash
   # In backend/.env
   VERTEX_AI_API_KEY=your_vertex_ai_api_key_here
   ```

3. **Why Vertex AI REST API?**
   - **Performance**: ~52ms median latency (vs 14,680ms with other APIs)
   - **Cost**: `gemini-2.5-flash-lite` is the most cost-effective model
   - **Reliability**: Direct REST API calls with proper error handling
   - **Authentication**: Uses API key (no service account required)

4. **Fallback Behavior**:
   - App uses mock responses if API key is missing or invalid
   - All reflection functionality works without AI (just with generic responses)

#### Technical Implementation:
- **Endpoint**: `https://aiplatform.googleapis.com/v1/projects/{project}/locations/{location}/publishers/google/models/{model}:generateContent`
- **Model**: `gemini-2.5-flash-lite`
- **Authentication**: API key as query parameter
- **Response Format**: JSON with `scriptureRef`, `scriptureText`, and `responseText`

## Development Commands

### Infrastructure
```bash
make up          # Start all services
make down        # Stop all services
make logs        # View API logs
make migrate     # Run database migrations
make seed        # Seed database with sample data
```

### Backend
```bash
npm run dev      # Start development server
npm run build    # Build for production
npm run test     # Run tests
npm run lint     # Run linter
```

### Frontend
```bash
flutter run      # Run on connected device/emulator
flutter build    # Build for production
flutter test     # Run tests
flutter analyze  # Run static analysis
```

## Hot Reload

### Flutter Hot Reload
- Press `r` in the Flutter terminal for hot reload
- Press `R` for hot restart
- Press `q` to quit Flutter

### Backend Auto-Restart
- Backend automatically restarts on file changes with tsx watch

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/refresh` - Refresh access token

### Prayer System
- `GET /api/prayer/tasks/next` - Get next prayer task (returns 200 with prayerLimit when none available)
- `POST /api/prayer/matches/:id/complete` - Complete prayer task with optional message
- `POST /api/prayer/matches/:id/cancel` - Cancel pending prayer match

### Reflection System (Updated)
- `GET /api/reflect/entries` - List user reflections (paginated, 10 per page)
- `POST /api/reflect/entries` - Create new reflection (text only, no mood)
- `DELETE /api/reflect/entries/:id` - Delete specific reflection
- `POST /api/prayer/requests` - Create prayer request (rate limited to 3/day)
- `GET /api/prayer/requests` - Get prayer requests (with mine=true/false filter)
- `GET /api/prayer/matches/mine` - Get my prayer tasks
- `GET /api/prayer/requests/messages` - Get completed prayer matches with messages for user's requests
- `POST /api/prayer/skip` - Skip a prayer request (rate limited to 5/day)
- `GET /api/prayer/limits` - Get user's daily remaining counts (prayers, requests, skips)
- `POST /api/prayer/report` - Report inappropriate prayer request

### Reflections
- `POST /api/reflect` - Create reflection
- `GET /api/reflect` - Get user reflections

### Church & Events
- `GET /api/sermons` - List sermons
- `GET /api/sermons/upcoming` - Upcoming sermons
- `GET /api/churches` - List churches

### Bible
- `GET /api/bible/vod` - Get verse of the day
- `GET /api/bible/passage?ref=...` - Get Bible passage

## Technology Stack

### Backend
- Node.js with Express and TypeScript
- PostgreSQL with Prisma ORM
- Redis for caching and job queues
- JWT authentication with refresh tokens
- Swagger for API documentation
- Rate limiting with Redis (3 prayers/day, 3 requests/day, 5 skips/day)
- Database indexing for performance optimization

### Frontend
- Flutter with Dart
- Riverpod for state management
- Go Router for navigation
- Dio for HTTP requests
- Flutter Secure Storage for token management

### Infrastructure
- Docker Compose for containerization
- PostgreSQL for data persistence
- Redis for caching and job queues
- Makefile for common operations

## User Roles

- **USER**: Basic app access, can post reflections and prayer requests
- **CHURCH_ADMIN**: Can manage church and sermon information
- **ADMIN**: Full system access

## Recent Updates

### Prayer System Overhaul
1. **Daily Limits System**: Implemented 3 prayers for others, 3 prayer requests, and 5 skips per day
2. **Dynamic UI**: Main screen adapts based on remaining limits and available requests
3. **Prayer Need Dialog**: Added "Do you need prayer today?" dialog after completing prayer tasks
4. **Prayer Request Dialog**: Created dedicated form for submitting prayer requests
5. **Tab Refresh**: "My Requests" tab now fetches fresh data when switched to
6. **Skip Feature**: Users can skip prayer requests they don't want to pray for
7. **Report System**: Users can report inappropriate requests with predefined reasons
8. **Message System**: Users can view encouraging messages left by others who prayed for their requests
9. **Message API**: New endpoint `/api/prayer/requests/messages` to fetch completed prayer matches with messages
10. **Dynamic UI**: "View Messages" button appears only for requests that have completed matches with messages
11. **Database Schema**: Added `message` field to `PrayerMatch` model and `PrayerSkip` model
12. **Warm UI Design**: Beautiful, church-appropriate message display with quote styling and loving language
13. **Auto-Status Updates**: Prayer requests automatically show as "Prayer Answered" when someone completes praying for them
14. **Consistent Name Formatting**: All names display as "First Name L." format throughout the app
15. **Abandoned Request Handling**: 30-minute timeout system to return abandoned requests to queue
16. **UI/UX Improvements**: Removed AppBar titles, improved spacing, better empty states
17. **Backend Optimization**: Added database indexes for performance, consolidated API endpoints
18. **Error Handling**: Improved error messages and user feedback
19. **Real API Integration**: Frontend now uses real database data instead of mock data
20. **Reflection System Redesign**: Complete UI overhaul with warm, personal interface
21. **AI Response Improvements**: Sincere, natural responses using Vertex AI `gemini-2.5-flash-lite`
22. **Pagination System**: Efficient loading of past reflections (10 per page)
23. **Delete Confirmation**: Prevents accidental reflection deletions
24. **Performance Optimization**: ~52ms AI response time with Vertex AI REST API

### Prayer Flow Sequence
1. User prays for someone else
2. "Would you like to leave a comment?" dialog
3. "Do you need prayer today?" dialog
4. If Yes → Prayer request form dialog
5. If No → Success message
6. New requests appear in "My Requests" tab immediately

## Troubleshooting

### Common Issues
1. **Database tables missing**: Run `npx prisma migrate dev --name init && npx prisma db seed`
2. **Port conflicts**: Use different ports (3002 for Flutter, 5000 for backend)
3. **CORS errors**: Backend configured for ports 3001 and 3002
4. **Hot reload not working**: Use separate terminals for Flutter and backend
5. **Flutter build issues**: Run `flutter clean && flutter pub get`

### Reset Everything
```bash
# Stop and remove all containers
cd infra && make down

# Clean Docker system
docker system prune -f

# Start fresh
make up
make migrate
make seed
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

## License

[Add your license here]