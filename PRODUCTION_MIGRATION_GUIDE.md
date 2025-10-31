# 🚀 Production Migration Guide

## ⚠️ IMPORTANT: Choose ONE Option

You have two ways to run the database migration. Choose the one you're most comfortable with.

---

## 🎯 **OPTION 1: Manual SQL in pgAdmin (RECOMMENDED)**

### Why This Option?
- ✅ **Full control** - You see exactly what's being executed
- ✅ **No surprises** - Run queries one by one
- ✅ **Safe rollback** - Can stop at any point
- ✅ **Works offline** - No need for Prisma CLI

### Step-by-Step Instructions

#### 1. **Backup Your Database First** ⚠️
```sql
-- In pgAdmin, right-click your database → Backup
-- Or use command line:
pg_dump $DATABASE_URL > backup_$(date +%Y%m%d_%H%M%S).sql
```

#### 2. **Open the Migration Script**
- Open the file: `/home/user/prayer/migration.sql`
- This contains all the SQL commands

#### 3. **Run in pgAdmin**

**Method A: Run Entire Script (Fastest)**
1. Open pgAdmin
2. Connect to your production database
3. Tools → Query Tool
4. Open File → Select `migration.sql`
5. Click Execute (▶️ button)
6. Wait 30-60 seconds
7. Check output for "Migration completed successfully! ✅"

**Method B: Run Step-by-Step (Safest)**
1. Open pgAdmin Query Tool
2. Copy and paste each section from `migration.sql`
3. Run each section individually
4. Verify output before proceeding to next section

#### 4. **Verify Success**

Run this query to confirm all indexes were created:

```sql
SELECT 
  tablename, 
  indexname,
  pg_size_pretty(pg_relation_size(indexname::regclass)) as size
FROM pg_indexes 
WHERE schemaname = 'public' 
AND tablename IN ('PrayerRequest', 'PrayerMatch')
AND indexname LIKE '%_status_%'
ORDER BY tablename, indexname;
```

**Expected Output:**
```
tablename      | indexname                                  | size
---------------|--------------------------------------------|---------
PrayerMatch    | PrayerMatch_intercessorUserId_status_idx  | 40 kB
PrayerMatch    | PrayerMatch_status_createdAt_idx          | 40 kB
PrayerRequest  | PrayerRequest_status_createdAt_idx        | 56 kB
```

✅ **Done!** Now deploy your backend code.

---

## 🎯 **OPTION 2: Prisma Migrate (Automatic)**

### Why This Option?
- ✅ **Faster** - One command
- ✅ **Prisma handles it** - Tracks migrations automatically
- ❌ **Less visible** - Don't see SQL being executed

### Step-by-Step Instructions

#### 1. **Backup Your Database First** ⚠️
```bash
pg_dump $DATABASE_URL > backup_$(date +%Y%m%d_%H%M%S).sql
```

#### 2. **Generate Migration File**

```bash
cd /home/user/prayer/backend

# Create migration (doesn't run yet)
npx prisma migrate dev --name add_prayer_indexes --create-only
```

This creates a migration file in `/backend/prisma/migrations/`

#### 3. **Review the Migration**

Open the generated migration file and review it. It should contain:
- `CREATE INDEX "PrayerRequest_status_createdAt_idx"`
- `CREATE INDEX "PrayerMatch_status_createdAt_idx"`
- `CREATE INDEX "PrayerMatch_intercessorUserId_status_idx"`

#### 4. **Deploy to Production**

```bash
# This applies the migration to your production database
npx prisma migrate deploy
```

**Expected Output:**
```
Prisma schema loaded from prisma/schema.prisma
Datasource "db": PostgreSQL database

1 migration found in prisma/migrations

Applying migration `20250131_add_prayer_indexes`

The following migration(s) have been applied:

migrations/
  └─ 20250131_add_prayer_indexes/
      └─ migration.sql

✔ Applied 1 migration
```

#### 5. **Verify Success**

```bash
# Check indexes were created
npx prisma db execute --stdin <<EOF
SELECT tablename, indexname 
FROM pg_indexes 
WHERE tablename IN ('PrayerRequest', 'PrayerMatch')
AND indexname LIKE '%_status_%';
EOF
```

✅ **Done!** Now deploy your backend code.

---

## 📊 **What These Migrations Do**

Both options do the **exact same thing**:

### 1. Add Index on PrayerRequest
```sql
CREATE INDEX "PrayerRequest_status_createdAt_idx" 
ON "PrayerRequest"("status", "createdAt");
```
**Purpose:** Speeds up finding ACTIVE requests (the main queue query)

### 2. Add Index on PrayerMatch (cleanup)
```sql
CREATE INDEX "PrayerMatch_status_createdAt_idx" 
ON "PrayerMatch"("status", "createdAt");
```
**Purpose:** Speeds up cleanup of abandoned PENDING matches

### 3. Add Index on PrayerMatch (user lookups)
```sql
CREATE INDEX "PrayerMatch_intercessorUserId_status_idx" 
ON "PrayerMatch"("intercessorUserId", "status");
```
**Purpose:** Speeds up finding user's PENDING matches for skip/cancel

---

## ⚠️ **Important Notes**

### Indexes Are Safe to Add
- ✅ **No data changes** - Only adds indexes
- ✅ **No downtime** - Database stays online
- ✅ **Reversible** - Can drop indexes if needed
- ✅ **Fast** - Takes 30-60 seconds for 100K records

### If Something Goes Wrong

**If indexes fail to create:**
```sql
-- Check for errors
SELECT * FROM pg_stat_activity 
WHERE state = 'active';

-- Kill long-running queries if needed
SELECT pg_terminate_backend(pid) 
FROM pg_stat_activity 
WHERE pid = <pid_from_above>;
```

**If you need to rollback:**
```sql
-- Drop the indexes
DROP INDEX IF EXISTS "PrayerRequest_status_createdAt_idx";
DROP INDEX IF EXISTS "PrayerMatch_status_createdAt_idx";
DROP INDEX IF EXISTS "PrayerMatch_intercessorUserId_status_idx";
```

---

## 🚀 **After Migration**

Once indexes are created:

1. **Deploy Backend Code**
```bash
cd /home/user/prayer/backend
npm run build
# Deploy to your environment
```

2. **Verify Everything Works**
- Test prayer flow in production
- Check logs for errors
- Monitor query performance

3. **Check Performance**
```sql
-- Should show index usage
EXPLAIN ANALYZE 
SELECT * FROM "PrayerRequest" 
WHERE status = 'ACTIVE' 
ORDER BY "createdAt" ASC 
LIMIT 1;

-- Expected: "Index Scan using PrayerRequest_status_createdAt_idx"
-- Execution time: < 20ms
```

---

## 🎯 **Which Option Should I Choose?**

### Choose **Option 1 (pgAdmin)** if:
- ✅ You want to see exactly what's being executed
- ✅ You want to run commands one-by-one
- ✅ You're more comfortable with SQL
- ✅ You want maximum control

### Choose **Option 2 (Prisma)** if:
- ✅ You're comfortable with Prisma CLI
- ✅ You want Prisma to track migrations
- ✅ You want it done in one command
- ✅ You trust automated tools

---

## 📞 **Need Help?**

### Common Issues

**"Index already exists"**
- No problem! It means indexes are already there
- Skip to verification step

**"Out of memory" or "Timeout"**
- Your database might be under heavy load
- Try during low-traffic hours
- Or add `CONCURRENTLY` to CREATE INDEX (already in migration.sql)

**"Permission denied"**
- Your database user needs CREATE permission
- Check with: `\du` in psql
- Contact your DBA if needed

---

## ✅ **Quick Decision Matrix**

| Factor | Option 1 (pgAdmin) | Option 2 (Prisma) |
|--------|-------------------|-------------------|
| **Control** | High | Medium |
| **Visibility** | See all SQL | Hidden |
| **Speed** | 2 minutes | 1 minute |
| **Rollback** | Easy (manual) | Easy (Prisma) |
| **Recommended for** | Production | Development |

---

## 🎉 **Bottom Line**

Both options are **100% safe** and do the same thing. 

**My recommendation for production:** Use **Option 1 (pgAdmin)** for maximum control and visibility.

The migration file is ready at: `/home/user/prayer/migration.sql`

Just open it in pgAdmin and run it! 🚀

