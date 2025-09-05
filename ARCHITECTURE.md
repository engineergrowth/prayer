# Prayer App Architecture

## Overview

The Prayer App is a faith-based community application built with a modern, scalable architecture. It consists of a Flutter mobile frontend, Node.js/Express backend API, and containerized infrastructure services.

## System Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Flutter App   │    │   Backend API   │    │   PostgreSQL    │
│   (Frontend)    │◄──►│   (Express)     │◄──►│   (Database)    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌─────────────────┐
                       │     Redis       │
                       │   (Cache/Jobs)  │
                       └─────────────────┘
```

## Technology Stack

### Frontend (Flutter)
- **Framework**: Flutter 3.x with Dart
- **State Management**: Riverpod
- **Navigation**: Go Router
- **HTTP Client**: Dio with JWT interceptor
- **Storage**: Flutter Secure Storage
- **Code Generation**: Freezed, JSON Serializable

### Backend (Node.js)
- **Runtime**: Node.js 18+ with TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL with Prisma ORM
- **Cache**: Redis
- **Authentication**: JWT (access + refresh tokens)
- **Validation**: Zod
- **Documentation**: Swagger/OpenAPI
- **Testing**: Jest + Supertest

### Infrastructure
- **Containerization**: Docker Compose
- **Database**: PostgreSQL 15
- **Cache**: Redis 7
- **Process Management**: Docker

## Core Features

### 1. Authentication System
- **JWT-based authentication** with access and refresh tokens
- **Role-based access control** (USER, CHURCH_ADMIN, ADMIN)
- **Secure token storage** using Flutter Secure Storage
- **Automatic token refresh** with Dio interceptor

### 2. Reflection System
- **Daily reflection posts** with optional mood tracking
- **AI-powered responses** with personalized encouragement
- **Bible verse integration** to avoid repetition
- **Private storage** per user

### 3. Prayer Swap System
- **"Give-to-receive" mechanism** - users must pray for others before posting
- **Prayer task assignment** with automatic matching
- **Completion tracking** to unlock posting privileges
- **Community-driven participation**

### 4. Church & Events
- **Sermon management** with upcoming/past views
- **Multiple event types** (in-person, livestream, hybrid)
- **Church directory** with location and contact info
- **Media integration** for videos and audio

### 5. Bible Integration
- **Verse of the day** with caching
- **Passage lookup** with reference search
- **Multiple translations** support
- **Offline caching** for performance

## Database Schema

### Core Entities
- **Users**: Authentication and profile data
- **Reflections**: User posts with AI responses
- **PrayerRequests**: Community prayer needs
- **PrayerMatches**: Prayer task assignments
- **Churches**: Church directory
- **Sermons**: Event listings
- **BiblePassages**: Cached scripture

### Key Relationships
- Users have many Reflections and PrayerRequests
- PrayerMatches link intercessors to requests
- Churches have many Sermons
- Reflections have one ReflectionResponse

## API Design

### RESTful Endpoints
- **Authentication**: `/api/auth/*`
- **User Management**: `/api/me/*`
- **Reflections**: `/api/reflect/*`
- **Prayer System**: `/api/prayer/*`
- **Church Events**: `/api/sermons/*`, `/api/churches/*`
- **Bible**: `/api/bible/*`

### Response Format
```json
{
  "data": { ... },
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100,
    "totalPages": 5
  }
}
```

### Error Handling
```json
{
  "error": "Error message",
  "field": "fieldName",
  "timestamp": "2024-01-01T00:00:00Z"
}
```

## Security

### Authentication
- **JWT tokens** with short expiration (15 minutes)
- **Refresh tokens** for seamless renewal
- **Password hashing** with bcrypt
- **Role-based middleware** for endpoint protection

### Data Protection
- **Input validation** with Zod schemas
- **SQL injection prevention** via Prisma ORM
- **CORS configuration** for cross-origin requests
- **Rate limiting** to prevent abuse

### Mobile Security
- **Secure token storage** using platform keychain
- **Certificate pinning** for API calls
- **Biometric authentication** support
- **App state protection**

## Performance

### Backend Optimizations
- **Database indexing** on frequently queried fields
- **Redis caching** for frequently accessed data
- **Connection pooling** for database efficiency
- **Pagination** for large datasets

### Frontend Optimizations
- **Lazy loading** for large lists
- **Image caching** with cached_network_image
- **State management** with Riverpod for efficient updates
- **Code splitting** for smaller bundle sizes

### Caching Strategy
- **Bible passages** cached in database
- **Verse of the day** cached daily
- **User sessions** cached in Redis
- **API responses** cached with appropriate TTL

## Scalability

### Horizontal Scaling
- **Stateless API** design for load balancing
- **Database read replicas** for read-heavy operations
- **Redis clustering** for cache distribution
- **CDN integration** for static assets

### Vertical Scaling
- **Connection pooling** for database efficiency
- **Memory optimization** for large datasets
- **CPU optimization** for AI processing
- **Storage optimization** for media files

## Monitoring & Logging

### Application Logs
- **Structured logging** with Pino
- **Request/response logging** for debugging
- **Error tracking** with stack traces
- **Performance metrics** collection

### Infrastructure Monitoring
- **Health checks** for all services
- **Resource usage** monitoring
- **Database performance** tracking
- **Cache hit rates** monitoring

## Development Workflow

### Code Organization
- **Feature-based structure** for frontend
- **Layered architecture** for backend
- **Shared models** between frontend and backend
- **Type safety** with TypeScript and Dart

### Testing Strategy
- **Unit tests** for business logic
- **Integration tests** for API endpoints
- **Widget tests** for UI components
- **End-to-end tests** for critical flows

### CI/CD Pipeline
- **Automated testing** on pull requests
- **Code quality checks** with linting
- **Security scanning** for vulnerabilities
- **Automated deployment** to staging/production

## Future Enhancements

### Planned Features
- **Push notifications** for prayer requests
- **Video streaming** for sermons
- **Social features** for community building
- **Analytics dashboard** for church admins

### Technical Improvements
- **GraphQL API** for flexible data fetching
- **Microservices architecture** for better scalability
- **Event-driven architecture** for real-time features
- **Machine learning** for better AI responses

## Deployment

### Development
- **Docker Compose** for local development
- **Hot reload** for rapid iteration
- **Mock services** for external dependencies
- **Local database** with seed data

### Production
- **Container orchestration** with Kubernetes
- **Managed database** services
- **CDN integration** for global performance
- **Monitoring and alerting** setup

This architecture provides a solid foundation for a scalable, maintainable faith-based community application that can grow with the user base and feature requirements.
