# Prayer App Setup Guide

This guide will help you set up the complete Prayer App development environment.

## Prerequisites

### Required Software
- **Docker & Docker Compose** - For containerized services
- **Node.js 18+** - For backend development
- **Flutter SDK** - For mobile app development
- **Git** - For version control

### Optional (Recommended)
- **VS Code** with Flutter and TypeScript extensions
- **Postman** or similar API testing tool

## Quick Start

### 1. Clone the Repository
```bash
git clone <repository-url>
cd prayer
```

### 2. Environment Setup

#### Backend Environment
```bash
cd backend
cp env.example .env
```

Edit `.env` with your configuration:
```env
# Database
DATABASE_URL=postgresql://postgres:postgres@postgres:5432/app

# Redis
REDIS_URL=redis://redis:6379

# JWT Secrets (generate strong secrets for production)
JWT_ACCESS_SECRET=your_strong_access_secret_here
JWT_REFRESH_SECRET=your_strong_refresh_secret_here

# Token TTL
ACCESS_TOKEN_TTL=15m
REFRESH_TOKEN_TTL=7d

# CORS
CORS_ORIGIN=http://localhost:3000

# Bible API (optional - uses mock data if not provided)
BIBLE_API_BASE=https://api.scripture.api.bible
BIBLE_API_KEY=your_bible_api_key_here

# AI Service (optional - uses mock responses if not provided)
GEMINI_API_KEY=your_gemini_api_key_here

# App Configuration
NODE_ENV=development
PORT=3000
```

#### Infrastructure Environment
```bash
cd infra
cp env.example .env
```

Edit `.env` with the same values as backend.

### 3. Start Infrastructure Services

```bash
cd infra
make up
```

This will start:
- PostgreSQL database
- Redis cache
- Backend API (in development mode)

### 4. Setup Database

```bash
# Run migrations
make migrate

# Seed with sample data
make seed
```

### 5. Start Backend Development Server

```bash
cd backend
npm install
npm run dev
```

The API will be available at `http://localhost:3000`
API documentation at `http://localhost:3000/docs`

### 6. Setup Flutter App

```bash
cd frontend
flutter pub get
flutter pub run build_runner build
```

### 7. Run Flutter App

```bash
# For Android
flutter run

# For iOS (macOS only)
flutter run -d ios

# For web
flutter run -d web
```

## Development Workflow

### Backend Development

1. **Start services**: `cd infra && make up`
2. **Run backend**: `cd backend && npm run dev`
3. **View logs**: `cd infra && make logs`
4. **Run tests**: `cd backend && npm test`
5. **Lint code**: `cd backend && npm run lint`

### Frontend Development

1. **Generate code**: `flutter pub run build_runner build --delete-conflicting-outputs`
2. **Run app**: `flutter run`
3. **Analyze code**: `flutter analyze`
4. **Run tests**: `flutter test`

### Database Management

```bash
# View database
cd infra && make shell
# Then: npx prisma studio

# Reset database
make reset

# View database logs
make db-logs
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/logout` - Logout user

### User Profile
- `GET /api/me` - Get current user
- `PATCH /api/me/preferences` - Update preferences

### Reflections
- `POST /api/reflect/entries` - Create reflection
- `GET /api/reflect/entries` - Get user reflections
- `DELETE /api/reflect/entries/:id` - Delete reflection

### Prayer System
- `GET /api/prayer/tasks/next` - Get next prayer task
- `POST /api/prayer/matches/:id/complete` - Complete prayer task
- `POST /api/prayer/requests` - Create prayer request
- `GET /api/prayer/requests` - Get prayer requests
- `GET /api/prayer/matches/mine` - Get my prayer tasks

### Church & Sermons
- `GET /api/sermons/upcoming` - Get upcoming sermons
- `GET /api/sermons/past` - Get past sermons
- `GET /api/churches` - Get churches
- `GET /api/churches/:id/sermons` - Get church sermons

### Bible
- `GET /api/bible/vod` - Get verse of the day
- `GET /api/bible/passage?ref=...` - Get Bible passage

## Sample Data

The seed script creates:
- **Users**: admin, church admin, and regular users
- **Churches**: 3 sample churches
- **Sermons**: Upcoming and past sermons
- **Prayer Requests**: Sample prayer requests
- **Reflections**: Sample user reflections

### Test Accounts
- **Admin**: admin@prayer-app.com / password123
- **Church Admin**: pastor@gracechurch.com / password123
- **User**: sarah@example.com / password123

## Troubleshooting

### Common Issues

1. **Port conflicts**: Change ports in docker-compose.yml
2. **Database connection**: Ensure PostgreSQL is running
3. **Flutter build issues**: Run `flutter clean && flutter pub get`
4. **Code generation**: Run `flutter pub run build_runner build --delete-conflicting-outputs`

### Logs

```bash
# Backend logs
cd infra && make logs

# Database logs
cd infra && make db-logs

# Redis logs
cd infra && make redis-logs
```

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

## Production Deployment

### Environment Variables
Set production environment variables:
- Strong JWT secrets
- Production database URL
- CORS origins
- API keys for external services

### Database
- Use managed PostgreSQL service
- Set up database backups
- Configure connection pooling

### Security
- Enable HTTPS
- Set up rate limiting
- Configure CORS properly
- Use environment-specific secrets

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

## Support

For issues and questions:
1. Check the troubleshooting section
2. Review API documentation at `/docs`
3. Check logs for error details
4. Create an issue in the repository
