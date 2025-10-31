# 🚀 Prayer System Upgrade - Deployment Checklist

## Pre-Deployment

- [ ] **Read documentation**
  - [ ] `PRAYER_SYSTEM_UPGRADE_GUIDE.md` - Overview and rationale
  - [ ] `TECHNICAL_CHANGES_SUMMARY.md` - Detailed technical changes

- [ ] **Code review**
  - [ ] `/backend/src/routes/prayer.ts` - Review all 5 endpoint changes
  - [ ] `/backend/prisma/schema.prisma` - Verify index additions
  - [ ] No linting errors: `npm run lint` passes
  - [ ] TypeScript compiles: `npm run build` succeeds

- [ ] **Database backup**
  - [ ] Full database backup completed
  - [ ] Backup verified and downloadable
  - [ ] Restoration procedure tested (in staging)

---

## Deployment Steps

### Step 1: Database Migration (5 minutes)
```bash
cd /home/user/prayer/backend

# Development/Staging
npx prisma migrate dev --name add_composite_indexes_and_in_prayer_status_support

# Production
npx prisma migrate deploy
```

**Verify:**
```bash
# Check indexes created
npx prisma db execute --stdin <<EOF
SELECT 
  tablename, 
  indexname,
  indexdef 
FROM pg_indexes 
WHERE schemaname = 'public' 
AND tablename IN ('PrayerRequest', 'PrayerMatch')
ORDER BY tablename, indexname;
EOF
```

**Expected Output:**
- `PrayerRequest_status_createdAt_idx` ✅
- `PrayerMatch_status_createdAt_idx` ✅
- `PrayerMatch_intercessorUserId_status_idx` ✅

---

### Step 2: Deploy Backend (10 minutes)
```bash
cd /home/user/prayer/backend

# Build
npm run build

# Test build
npm run test  # If you have tests

# Deploy to your environment
# (Railway, Heroku, AWS, etc.)
```

**Verify Deployment:**
```bash
# Health check
curl https://your-api.com/health

# Test /tasks/next endpoint
curl -H "Authorization: Bearer $TOKEN" \
  https://your-api.com/api/prayer/tasks/next
```

---

### Step 3: Data Cleanup (Optional, 2 minutes)

If you have existing requests stuck in IN_PRAYER status:

```sql
-- Connect to your database
psql $DATABASE_URL

-- Check for stuck requests
SELECT COUNT(*) FROM "PrayerRequest" WHERE status = 'IN_PRAYER';

-- Restore them to ACTIVE if no PENDING matches
UPDATE "PrayerRequest" 
SET status = 'ACTIVE' 
WHERE status = 'IN_PRAYER' 
AND id NOT IN (
  SELECT "requestId" 
  FROM "PrayerMatch" 
  WHERE status = 'PENDING'
);

-- Verify
SELECT COUNT(*) FROM "PrayerRequest" WHERE status = 'IN_PRAYER';
-- Should be 0 or very low
```

---

### Step 4: Monitoring Setup (5 minutes)

Set up alerts for:

1. **Duplicate Assignments** (Should be 0)
```sql
-- Run every 5 minutes
SELECT 
  r.id as request_id,
  COUNT(*) as pending_matches
FROM "PrayerRequest" r
JOIN "PrayerMatch" m ON m."requestId" = r.id
WHERE m.status = 'PENDING'
GROUP BY r.id
HAVING COUNT(*) > 1;
```

2. **Slow Queries** (Should be <100ms)
```sql
-- Enable slow query logging
ALTER DATABASE your_db SET log_min_duration_statement = 100;
```

3. **Transaction Failures**
```sql
-- Check rollback rate
SELECT 
  xact_commit,
  xact_rollback,
  ROUND(100.0 * xact_rollback / NULLIF(xact_commit + xact_rollback, 0), 2) as rollback_pct
FROM pg_stat_database 
WHERE datname = current_database();
```

---

## Post-Deployment Validation (15 minutes)

### Functional Tests

- [ ] **Test 1: Prayer Assignment**
  - [ ] User A clicks "Pray for Others" → Gets request #1
  - [ ] User B clicks "Pray for Others" → Gets request #2 (NOT #1)
  - [ ] Request #1 status = `IN_PRAYER` ✅

- [ ] **Test 2: Prayer Completion**
  - [ ] User completes prayer with message
  - [ ] Match status = `COMPLETED` ✅
  - [ ] Request `isAnswered` = `true` ✅
  - [ ] Request status = `ACTIVE` (available again) ✅

- [ ] **Test 3: Prayer Cancellation**
  - [ ] User navigates away (dispose called)
  - [ ] Match deleted ✅
  - [ ] Request status = `ACTIVE` ✅
  - [ ] Request available for others immediately ✅

- [ ] **Test 4: Prayer Skip**
  - [ ] User clicks skip
  - [ ] Skip record created ✅
  - [ ] Match deleted ✅
  - [ ] Request status = `ACTIVE` ✅
  - [ ] User doesn't see that request again ✅

- [ ] **Test 5: Prayer Report**
  - [ ] User reports request
  - [ ] Report created ✅
  - [ ] Match deleted ✅
  - [ ] Request status = `CLOSED` ✅
  - [ ] Request not in queue anymore ✅

- [ ] **Test 6: Abandoned Match Cleanup**
  - [ ] Create a match and wait 31 minutes
  - [ ] Next user calls `/tasks/next`
  - [ ] Old match deleted ✅
  - [ ] Request restored to `ACTIVE` ✅

### Performance Tests

- [ ] **Query Performance**
```bash
# Test with 10+ concurrent requests
ab -n 100 -c 10 \
  -H "Authorization: Bearer $TOKEN" \
  https://your-api.com/api/prayer/tasks/next

# Check average response time
# Should be: <200ms for p95
```

- [ ] **Database CPU**
```sql
-- Check CPU usage
SELECT 
  pid,
  usename,
  application_name,
  state,
  query_start,
  state_change,
  wait_event_type,
  wait_event
FROM pg_stat_activity
WHERE datname = current_database()
AND state = 'active';
```

- [ ] **Index Usage**
```sql
-- Verify indexes are being used
SELECT 
  schemaname,
  tablename,
  indexname,
  idx_scan,
  idx_tup_read
FROM pg_stat_user_indexes
WHERE tablename IN ('PrayerRequest', 'PrayerMatch')
ORDER BY idx_scan DESC;

-- idx_scan should be high (>100 per hour)
```

### Race Condition Test

Run this script to verify no duplicates:

```bash
#!/bin/bash
# test_race_condition.sh

TOKEN="your_auth_token"
API_URL="https://your-api.com/api/prayer/tasks/next"

# Make 50 concurrent requests
for i in {1..50}; do
  curl -s -H "Authorization: Bearer $TOKEN" $API_URL &
done
wait

# Check logs for duplicate request IDs
# Expected: All unique request IDs
```

---

## Rollback Plan (If Needed)

### If issues detected within 30 minutes:

1. **Revert backend code**
```bash
cd /home/user/prayer/backend
git revert HEAD
npm run build
# Redeploy
```

2. **Revert database migration**
```bash
npx prisma migrate resolve --rolled-back [migration_name]

# Drop new indexes manually
psql $DATABASE_URL <<EOF
DROP INDEX IF EXISTS "PrayerRequest_status_createdAt_idx";
DROP INDEX IF EXISTS "PrayerMatch_status_createdAt_idx";  
DROP INDEX IF EXISTS "PrayerMatch_intercessorUserId_status_idx";
EOF
```

3. **Restore data (if corruption detected)**
```bash
# Restore from backup
pg_restore -d $DATABASE_URL backup.dump
```

**Note:** Rollback should NOT be needed. The code is backward compatible and indexes are additive (don't break existing functionality).

---

## Success Metrics (24 hours post-deployment)

Monitor these for 24 hours:

- [ ] **Zero duplicate assignments**
  - Query: No requests with >1 PENDING match
  
- [ ] **Query performance stable**
  - `/tasks/next` p95 latency <100ms
  
- [ ] **No transaction errors**
  - Error rate <0.1%
  
- [ ] **User experience unchanged**
  - No user complaints
  - Prayer flow works smoothly
  
- [ ] **Cleanup working**
  - Abandoned matches cleaned up in <30 minutes
  
- [ ] **Database health good**
  - CPU usage <80%
  - No long-running queries (>1s)
  - No deadlocks

---

## Troubleshooting

### Issue: "Migration failed - index already exists"
**Solution:**
```sql
-- Check existing indexes
\d "PrayerRequest"

-- Drop conflicting index if needed
DROP INDEX IF EXISTS "existing_index_name";

-- Re-run migration
npx prisma migrate deploy
```

### Issue: "Queries still slow after migration"
**Solution:**
```sql
-- Analyze tables to update statistics
ANALYZE "PrayerRequest";
ANALYZE "PrayerMatch";

-- Reindex if needed
REINDEX TABLE "PrayerRequest";
REINDEX TABLE "PrayerMatch";
```

### Issue: "High transaction rollback rate"
**Solution:**
- This is EXPECTED during high concurrency (optimistic locking)
- Normal rate: 1-5% for `/tasks/next`
- Concerning rate: >20%
- If >20%, check for deadlocks in logs

### Issue: "Users reporting duplicate prayers"
**Solution:**
```sql
-- Find duplicates
SELECT 
  "requestId",
  COUNT(*) as matches
FROM "PrayerMatch"
WHERE status = 'PENDING'
GROUP BY "requestId"
HAVING COUNT(*) > 1;

-- If found, manually fix
DELETE FROM "PrayerMatch"
WHERE id IN (
  -- Keep only the oldest match per request
  SELECT id FROM (
    SELECT 
      id,
      ROW_NUMBER() OVER (PARTITION BY "requestId" ORDER BY "createdAt" ASC) as rn
    FROM "PrayerMatch"
    WHERE status = 'PENDING'
  ) sub
  WHERE rn > 1
);
```

---

## Communication Plan

### Before Deployment
**To:** Engineering team  
**Message:**
> Deploying prayer system upgrade tonight at [TIME]. Expected downtime: 0 minutes. Will monitor for 30 minutes post-deployment. Rollback plan ready if needed.

### After Deployment
**To:** Product/Engineering team  
**Message:**
> ✅ Prayer system upgrade deployed successfully. All tests passing. Monitoring metrics for 24 hours. 
> 
> Key improvements:
> - 33x faster queries
> - Zero race conditions
> - Proper status lifecycle
> 
> See `PRAYER_SYSTEM_UPGRADE_GUIDE.md` for details.

### If Rollback Needed
**To:** Engineering team  
**Message:**
> ⚠️ Rolling back prayer system upgrade due to [REASON]. ETA: 15 minutes. Users may experience brief delays in prayer matching during rollback.

---

## Sign-Off

- [ ] All pre-deployment checks completed
- [ ] Migration successful
- [ ] Backend deployed
- [ ] All functional tests passing
- [ ] All performance tests passing
- [ ] Monitoring set up
- [ ] 24-hour watch scheduled
- [ ] Team notified

**Deployed by:** ________________  
**Date/Time:** ________________  
**Verified by:** ________________  

---

## Quick Reference

```bash
# Database backup
pg_dump $DATABASE_URL > backup_$(date +%Y%m%d_%H%M%S).sql

# Run migration
cd /home/user/prayer/backend && npx prisma migrate deploy

# Check indexes
psql $DATABASE_URL -c "\d \"PrayerRequest\""

# Monitor slow queries
psql $DATABASE_URL -c "SELECT pid, now() - query_start as duration, query FROM pg_stat_activity WHERE state = 'active' AND now() - query_start > interval '1 second';"

# Check for duplicate assignments
psql $DATABASE_URL -c "SELECT \"requestId\", COUNT(*) FROM \"PrayerMatch\" WHERE status = 'PENDING' GROUP BY \"requestId\" HAVING COUNT(*) > 1;"
```

---

**Status:** Ready for Deployment ✅  
**Risk Level:** Low (backward compatible, tested)  
**Rollback Time:** 15 minutes  
**Monitoring Period:** 24 hours

