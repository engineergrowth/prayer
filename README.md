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
- Active community participation through prayer swaps

### Church Tab
- Events-first directory of church sermons
- Upcoming and past sermon views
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

### 3. Start Infrastructure
```bash
cd infra
make up
```

### 4. Setup Database
```bash
make migrate
make seed
```

### 5. Start Backend (Development)
```bash
cd backend
npm install
npm run dev
```

### 6. Start Frontend (Development)
```bash
cd frontend
flutter pub get
flutter run
```

## API Documentation

Once the backend is running, visit `http://localhost:3000/docs` for Swagger API documentation.

## User Roles

- **USER**: Basic app access, can post reflections and prayer requests
- **CHURCH_ADMIN**: Can manage church and sermon information
- **ADMIN**: Full system access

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

## Technology Stack

### Backend
- Node.js with Express and TypeScript
- PostgreSQL with Prisma ORM
- Redis for caching and job queues
- JWT authentication with refresh tokens
- BullMQ for background job processing
- Swagger for API documentation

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

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

## License

[Add your license here]
