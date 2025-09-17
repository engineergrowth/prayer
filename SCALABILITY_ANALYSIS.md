# Prayer App Scalability Analysis

## Current Implementation Performance

### ✅ **What Scales Well (100k+ users)**

1. **Frontend Timeout System**
   - **Load**: Zero backend load
   - **Memory**: ~1KB per active user (just a timer)
   - **CPU**: Negligible (local JavaScript timer)
   - **Scales to**: Unlimited users

2. **Backend Cleanup on Request**
   - **Load**: 1 DELETE query per prayer request
   - **Frequency**: Only when users request prayers
   - **Query**: `DELETE FROM PrayerMatch WHERE status='PENDING' AND createdAt < thirtyMinutesAgo`
   - **Performance**: O(log n) with proper indexing
   - **Scales to**: 100k+ users easily

3. **Database Design**
   - **PrayerRequest**: ~1KB per request
   - **PrayerMatch**: ~200 bytes per match
   - **PrayerSkip**: ~200 bytes per skip
   - **Total per user**: ~5-10KB average

### ⚠️ **Potential Bottlenecks at Scale**

1. **Main Prayer Query Complexity**
   ```sql
   WHERE status = 'ACTIVE' 
     AND userId != current_user_id
     AND NOT EXISTS (SELECT 1 FROM PrayerMatch WHERE requestId = PrayerRequest.id AND intercessorUserId = current_user_id)
     AND NOT EXISTS (SELECT 1 FROM PrayerSkip WHERE requestId = PrayerRequest.id AND intercessorUserId = current_user_id)
   ```
   - **Current**: O(n) scan without proper indexes
   - **With indexes**: O(log n) - very fast

2. **Race Conditions**
   - Multiple users could get the same request
   - Need atomic assignment

3. **Database Connection Pool**
   - Default: 9 connections
   - 100k users: Need 100-200 connections

## Recommended Optimizations for 100k Users

### 1. **Database Indexes** (Critical)
```sql
-- Main query optimization
CREATE INDEX idx_prayer_request_status_user_created ON "PrayerRequest" ("status", "userId", "createdAt");
CREATE INDEX idx_prayer_match_intercessor ON "PrayerMatch" ("intercessorUserId");
CREATE INDEX idx_prayer_skip_intercessor ON "PrayerSkip" ("intercessorUserId");

-- Cleanup optimization
CREATE INDEX idx_prayer_match_cleanup ON "PrayerMatch" ("status", "createdAt");
```

### 2. **Connection Pool Scaling**
```typescript
// backend/src/database.ts
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL + "?connection_limit=200&pool_timeout=20"
    }
  }
});
```

### 3. **Caching Layer** (Optional)
```typescript
// Redis cache for frequently accessed data
const cacheKey = `prayer_requests:${userId}`;
const cachedRequests = await redis.get(cacheKey);
```

### 4. **Rate Limiting**
```typescript
// Prevent abuse
const rateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window per IP
});
```

## Performance Estimates for 100k Users

### **Database Load**
- **Prayer Requests**: ~10k active requests
- **Prayer Matches**: ~50k pending matches
- **Daily Queries**: ~100k prayer requests/day
- **Peak Load**: ~1k requests/minute

### **Server Requirements**
- **CPU**: 2-4 cores (Node.js is single-threaded)
- **RAM**: 2-4GB (mostly for connection pooling)
- **Database**: 8GB RAM, SSD storage
- **Network**: 100Mbps (minimal data transfer)

### **Response Times**
- **Prayer Request**: <100ms (with indexes)
- **Cleanup Query**: <50ms
- **Prayer Completion**: <200ms

## Scaling Beyond 100k Users

### **Horizontal Scaling**
1. **Database Sharding**: Split by user ID ranges
2. **Load Balancers**: Multiple app servers
3. **Read Replicas**: Separate read/write databases
4. **CDN**: Static assets only

### **Microservices**
1. **Prayer Service**: Core prayer logic
2. **User Service**: Authentication/profile
3. **Notification Service**: Real-time updates
4. **Analytics Service**: Usage tracking

## Conclusion

**Current implementation can handle 100k users with proper database indexing.**

**Key requirements:**
1. ✅ Add database indexes (critical)
2. ✅ Increase connection pool size
3. ✅ Add rate limiting
4. ⚠️ Monitor database performance
5. 🔄 Consider caching for 500k+ users

**The timeout-based cleanup system is actually very efficient and scales well because:**
- No background processes
- Cleanup happens on-demand
- Frontend handles timeouts locally
- Database queries are optimized with indexes
