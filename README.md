# Faith Community App

A faith-based community application that fosters active participation through prayer swaps, daily reflections, church events, and Bible study.

## Architecture

This is a monorepo containing:
- **Frontend**: Flutter mobile application
- **Backend**: Node.js/Express API with TypeScript
- **Infrastructure**: Docker Compose setup with PostgreSQL and Redis

## Core Features

### Reflect Tab
- Daily reflection posts with optional mood tracking
- AI-powered personalized responses with unique Bible verses
- Private storage of all user entries

### Prayer Tab
- "Give-to-receive" prayer request system
- Users must pray for others before posting their own requests
- **Queue-based assignment**: System assigns oldest available prayer request from the queue
- **Skip functionality**: Users can skip up to 2 prayer requests per session
- **Report system**: Users can report inappropriate requests with predefined reasons
- **Randomized selection**: After skipping, system randomly selects next available request
- **New**: "Do you need prayer today?" dialog after completing prayer tasks
- **New**: Dedicated prayer request form dialog
- **New**: Real-time updates in "My Requests" tab
- **New**: Rate limiting (2 prayer requests per day per user)
- **New**: User-friendly empty states for better UX
- **New**: Message viewing system - users can see encouraging messages left by others who prayed for their requests
- **New**: Dynamic "View Messages" button that appears only for requests with completed prayer matches containing messages
- Optional encouraging messages after prayer completion
- Smart flow redirection to prayer box after completion
- Active community participation through prayer swaps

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

## AI Setup (Optional)

### Gemini AI for Reflection Responses
1. Get API key from [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Add to `.env` files:
   ```bash
   GEMINI_API_KEY=your_actual_api_key_here
   ```
3. App falls back to mock responses if no API key provided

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
- `GET /api/prayer/tasks/next` - Get next prayer task
- `POST /api/prayer/matches/:id/complete` - Complete prayer task with optional message
- `POST /api/prayer/requests` - Create prayer request (rate limited to 2/day)
- `GET /api/prayer/requests` - Get prayer requests (with mine=true/false filter)
- `GET /api/prayer/matches/mine` - Get my prayer tasks
- `GET /api/prayer/requests/messages` - Get completed prayer matches with messages for user's requests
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
- Rate limiting with Redis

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

### Prayer Flow Improvements
1. **Prayer Need Dialog**: Added "Do you need prayer today?" dialog after completing prayer tasks
2. **Prayer Request Dialog**: Created dedicated form for submitting prayer requests
3. **Tab Refresh**: "My Requests" tab now fetches fresh data when switched to
4. **Rate Limiting**: Added 2 prayer requests per day limit per user
5. **Skip Feature**: Users can skip up to 2 prayer requests per session with "Skip (x remaining)" button
6. **Report System**: Users can report inappropriate requests with predefined reasons (inappropriate content, spam, etc.)
7. **Randomized Selection**: After skipping, system randomly selects next available request to prevent getting stuck with bad requests
8. **Auto-skip on Report**: Reporting a request automatically skips it without counting against user's skip limit
9. **UI Improvements**: Better messaging, removed FAB, improved tab visibility, user-friendly empty states
10. **Real API Integration**: Frontend now uses real database data instead of mock data
11. **Message System**: Users can view encouraging messages left by others who prayed for their requests
12. **Message API**: New endpoint `/api/prayer/requests/messages` to fetch completed prayer matches with messages
13. **Dynamic UI**: "View Messages" button appears only for requests that have completed matches with messages
14. **Database Schema**: Added `message` field to `PrayerMatch` model for storing encouraging words
15. **Warm UI Design**: Beautiful, church-appropriate message display with quote styling and loving language
16. **Auto-Status Updates**: Prayer requests automatically show as "Prayer Answered" when someone completes praying for them
17. **Consistent Name Formatting**: All names display as "First Name L." format throughout the app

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