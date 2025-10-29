# 25k Concurrent User Readiness Plan

## Snapshot (October 2025)

- **Product state:** No active users yet; traffic limited to staging/dev.
- **Runtime:** Node.js/Express API on Railway, PostgreSQL (managed), Redis (ioredis client), Flutter frontend.
- **Goal:** Sustain ~25,000 simultaneous users (~1,500 RPS peak, 150 ms p95) without regressions.

## Work Completed in This Pass

- **Configurable Prisma pooling** – `DATABASE_POOL_SIZE` and `DATABASE_POOL_TIMEOUT` env vars now supported so each API replica can dial in its connection footprint without code edits.
- **High-concurrency indexes** – Added partial and composite indexes tailored to hot prayer flows (request assignment, pending cleanup, skip checks) to keep scans O(log n) at 25k scale.
- **Documentation** – This roadmap catalogs current gaps and the action plan for scaling.

## Current Capacity Estimate

| Layer | With today’s defaults | With tuning knobs applied |
| --- | --- | --- |
| API workers | 1 Express process (~150 RPS) | 4 replicas or PM2 cluster (~600 RPS) |
| Postgres connections | Prisma default (~9) | 30–40 per replica, PgBouncer if >120 total |
| Queries | Indexed for prayer/reflection flows | Partial indexes eliminate table scans |
| Redis | Single instance, no persistence | Scale vertically; add monitoring |

**Outcome:** After applying env overrides + indexes and adding 3 more API replicas, the stack should support ~2,000 RPS. Additional effort is required for the remaining gap to 25k concurrent users.

## Roadmap to 25k Concurrent Users

### 1. Application Layer (API & Workers)
- Run 4–6 API replicas (Railway) or use PM2 cluster mode to exploit available vCPUs.
- Add `/healthz` endpoint touching DB + Redis; configure Railway health checks.
- Offload non-critical work:
  - Move abandoned-match cleanup into a cron or BullMQ worker.
  - Queue Vertex AI calls; respond 202 + polling to keep request threads free.
- Enable structured logging + distributed tracing (Pino transport, OpenTelemetry).

### 2. Database Layer (Postgres)
- **Pool planning:** For 25k conc. users (~1.5k RPS, 120 ms p95) target ≈180 concurrent queries.
  - Set `DATABASE_POOL_SIZE=45` per replica (4 replicas → 180 connections).
  - Raise Postgres `max_connections` ≥ 250 or deploy PgBouncer in front.
- Monitor with `pg_stat_statements`, slow query logging, disk IO metrics.
- Schedule regular VACUUM / ANALYZE; ensure storage autoscaling enabled.
- Load-test migrations against staging to confirm lock times are acceptable.

### 3. Redis & Rate Limiting
- Upgrade to a managed Redis with metrics & alerting (Redis Cloud, Upstash, etc.).
- Configure `maxmemory` + `allkeys-lru`; enable data persistence for recovery.
- Add fallbacks so rate limiting degrades gracefully but surfaces alerts.
- Consider sharding counters if per-action throughput exceeds 50k ops/sec.

### 4. Observability & Operations
- Set up real-time dashboards (Railway metrics + external APM). Track: RPS, latency histograms, DB pool saturation, Redis hit rate, AI call latency.
- Implement alerting thresholds (e.g., p95 > 250 ms, pool wait > 20 ms, Redis ping > 50 ms).
- Create runbooks for: scaling replicas, rotating API keys, reverting deployments.
- Automate load tests (k6/Gatling) and add them to CI/CD before high-traffic releases.

### 5. Frontend & Client Strategies
- Ensure aggressive caching for static assets (CDN) and HTTP caching for read-heavy endpoints.
- Implement exponential backoff and jitter on client retries to avoid thundering herds.
- Prefetch critical data and use client-side queues for writes when backend is throttled.

## Immediate Next Steps

1. **Verify migrations:** `npx prisma migrate dev` locally, ensure indexes apply cleanly.
2. **Load test baseline:** Run a 500 RPS scenario on staging to confirm new indexes/pooling keep p95 < 150 ms.
3. **Set env overrides:** Add `DATABASE_POOL_SIZE`/`DATABASE_POOL_TIMEOUT` to Railway config (start with 30 / 5 seconds).
4. **Plan replica scaling:** Document the infra change (Railway replicas or PM2) and schedule a rehearsal deploy.
5. **Create monitoring checklist:** Choose logging/APM solution and define alert thresholds.

## Definition of Done for 25k Concurrent Users

- ✅ API horizontally scaled (≥4 workers) with health checks + canary deploys.
- ✅ Postgres pool tuned with PgBouncer or equivalent; no connection saturation under load tests.
- ✅ Redis hardened (managed service, metrics, alerts) with observed latency < 2 ms.
- ✅ Load tests at 1.5k RPS show p95 latency < 180 ms and <1% error rate.
- ✅ Runbooks + observability dashboards in place for on-call response.

Keep this file updated after each scaling-related change to maintain a living document of readiness.

