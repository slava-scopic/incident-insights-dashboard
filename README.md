# Incident Insights Dashboard

Real-time error monitoring dashboard with event streaming, search, and analytics.

## What it does

This is a full-stack application that ingests frontend error events via Kafka, stores them in MongoDB, indexes them in Elasticsearch for fast search, and provides a REST API with Redis caching. There's also an Angular frontend to view and filter events.

## Tech Stack

Backend:
- Node.js + TypeScript + Express
- MongoDB (event storage)
- Elasticsearch (search/indexing)
- Redis (caching)
- Kafka (event streaming)

Frontend:
- Angular 18 (standalone components)

## Prerequisites

- Node.js 20+
- Docker & Docker Compose
- 8GB RAM recommended

## Quick Start

### Option A: Automated Setup (Recommended)

Run the setup script to initialize everything:
```bash
bash setup.sh
```

This will:
- Install dependencies
- Build shared package
- Start Docker services
- Initialize Kafka topics and Elasticsearch indices
- Verify all services are healthy

Then start the application:
```bash
npm run dev:all
```

### Option B: Manual Setup

1. Start infrastructure:
```bash
docker-compose up -d
```

Wait about 30 seconds for services to be ready.

2. Install dependencies:
```bash
npm install
```

3. Build shared types package:
```bash
npm run build --workspace=packages/shared
```

4. Initialize infrastructure (Kafka topics, Elasticsearch indices):
```bash
bash infrastructure/scripts/init-kafka-topics.sh
bash infrastructure/scripts/init-elasticsearch.sh
```

5. Run everything:
```bash
npm run dev:all
```

This starts:
- Backend API (http://localhost:3000)
- Event simulator (generates test events)
- Frontend (http://localhost:4200)

## Running Components Separately

Backend only:
```bash
npm run dev:backend
```

Event simulator only:
```bash
npm run dev:simulator
```

Frontend only:
```bash
npm run dev:frontend
```

## API Endpoints

### GET /health
Health check

### GET /api/events/search
Search and filter events

Query params:
- userId (string) - case-insensitive
- browser (string) - case-insensitive
- url (string) - supports special characters
- keyword (string) - fuzzy search in error messages/stack traces
- startDate (ISO date)
- endDate (ISO date)
- page (number, default: 1)
- pageSize (number, default: 50, max: 100)

Response:
```json
{
  "events": [...],
  "total": 150,
  "page": 1,
  "pageSize": 50,
  "totalPages": 3
}
```

### GET /api/events/stats
Get aggregated statistics

Query params:
- startDate (ISO date)
- endDate (ISO date)

Response:
```json
{
  "byBrowser": { "Chrome": 45, "Firefox": 30 },
  "byUrl": { "/dashboard": 35, "/profile": 20 },
  "errorsOverTime": [...]
}
```

### GET /api/admin/retention-stats
Get data retention statistics

Response:
```json
{
  "retentionDays": 7,
  "oldestEvent": "2025-11-01T10:00:00.000Z",
  "totalEvents": 1234,
  "eventsToDelete": 56
}
```

## Testing the API

Basic search:
```bash
curl "http://localhost:3000/api/events/search?page=1&pageSize=10"
```

Filter by browser:
```bash
curl "http://localhost:3000/api/events/search?browser=Chrome"
```

Search by keyword:
```bash
curl "http://localhost:3000/api/events/search?keyword=TypeError"
```

Get statistics:
```bash
curl "http://localhost:3000/api/events/stats"
```

Get retention stats:
```bash
curl "http://localhost:3000/api/admin/retention-stats"
```

## Architecture

```
Event Simulator → Kafka → Backend Consumer
                             ↓
                    MongoDB (raw storage)
                             ↓
                    Elasticsearch (indexing)
                             ↓
                    Redis (caching)
                             ↓
                    REST API ← Frontend
```

Key design decisions:
- Elasticsearch is used for filtering, then results are enriched with full documents from MongoDB
- This preserves original data (like case-sensitive userIds) while enabling fast case-insensitive filtering
- Results are cached in Redis (5 min for search, 1 min for stats)
- Event simulator generates 1000 events at 2-second intervals, then slows to 1 event per 10 seconds
- Automatic data retention service runs cleanup every 24 hours, deleting events older than 7 days (configurable), and automatically invalidates Redis cache after cleanup

## Environment Variables

Create .env file:
```env
PORT=3000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/incident-insights
ELASTICSEARCH_NODE=http://localhost:9200
REDIS_HOST=localhost
REDIS_PORT=6379
KAFKA_BROKERS=localhost:9092
KAFKA_TOPIC=frontend-incidents
KAFKA_GROUP_ID=incident-insights-consumer
ELASTICSEARCH_INDEX=incidents
DATA_RETENTION_DAYS=7
CLEANUP_INTERVAL_HOURS=24
```

## Testing

The backend includes comprehensive unit tests covering critical business logic:

**Test Suites** (5 test suites, 41 tests):
- **EventsCacheService** - Redis caching operations (get, set, getOrSet, invalidatePattern)
- **EventIndexingService** - Elasticsearch query building logic (filters, fuzzy search, pagination)
- **EventStorageService** - MongoDB batch loading optimization (N+1 query prevention)
- **DataRetentionService** - Cleanup logic and cache invalidation
- **Validation Middleware** - Request parameter validation

Run tests:
```bash
npm test --workspace=apps/backend
```

With coverage:
```bash
npm run test:coverage --workspace=apps/backend
```

Watch mode:
```bash
npm run test:watch --workspace=apps/backend
```

**Key test coverage:**
- Query building with multiple filter combinations (userId, browser, url, keyword, date range)
- Case-insensitive filtering logic
- Fuzzy search functionality
- Batch loading optimization (single query vs N+1)
- Cache invalidation after data retention cleanup
- Pagination logic
- Error handling and edge cases

## Project Structure

```
apps/
  backend/          - Express API server
  event-simulator/  - Kafka event producer
  frontend/         - Angular dashboard
packages/
  shared/           - Shared TypeScript types
infrastructure/     - Docker configs and init scripts
```

## Troubleshooting

Check if all Docker services are running:
```bash
docker-compose ps
```

Check MongoDB:
```bash
docker logs incident-insights-mongodb
```

Check Elasticsearch:
```bash
curl http://localhost:9200/_cluster/health
```

Check Redis:
```bash
docker exec -it incident-insights-redis redis-cli ping
```

Check Kafka:
```bash
docker logs incident-insights-kafka
```

If backend won't start, make sure all services are healthy first.

If no events show up, wait 10-20 seconds for the simulator to generate events and the backend to process them.

To start fresh:
```bash
docker-compose down -v
docker-compose up -d
npm run dev:all
```

## Development

Format code:
```bash
npm run format
```

Lint:
```bash
npm run lint --workspace=apps/backend
npm run lint:fix --workspace=apps/backend
```

Build for production:
```bash
npm run build --workspace=apps/backend
npm run build --workspace=apps/frontend
```

## Notes

- First API query will be slower (cache miss), subsequent queries are fast
- Search results include full original events from MongoDB
- Case-insensitive filtering works for userId and browser
- Fuzzy search works for error messages and stack traces
- Frontend is intentionally simple (test task requirement)

## Potential Improvements Not Implemented

The following features would be useful for production but weren't implemented for this test task:

### Configuration Management
- Replace hardcoded values (Kafka topic names, cache TTLs, etc.) with environment variables throughout the codebase
- Create centralized config service to encapsulate all environment variable reading
- Add config validation on application startup (using Joi, Zod, or similar)
- Add separate config files per environment (dev, staging, prod)
- Add secret management solution (AWS Secrets Manager, HashiCorp Vault)

### Logging
- Replace console.log with proper logging library (Winston, Pino)
- Add log levels (debug, info, warn, error)
- Add request correlation IDs for tracing
- Structured logging with JSON format

### Caching Resilience
- Add fallback when Redis is unavailable - continue serving from MongoDB/Elasticsearch directly
- Implement circuit breaker pattern for Redis connection
- Handle high-frequency event ingestion when cache is overloaded - bypass cache and query storage directly
- Add in-memory cache as L1 cache before Redis

### Data Management
- Add event deduplication logic
- Add bulk event ingestion endpoint for batch processing
- Implement database connection pooling optimization
- Add manual cleanup trigger endpoint (currently only automatic)
- Add reindexing mechanism to rebuild Elasticsearch index from MongoDB (for index corruption recovery or mapping changes)

### Security & Access Control
- Add authentication (JWT tokens, API keys)
- Add authorization for multi-tenant scenarios
- Implement rate limiting per user/IP
- Add input sanitization and XSS protection
- Add HTTPS/TLS in production

### Monitoring & Observability
- Add Prometheus metrics (request count, latency, error rate)
- Add health checks for all dependencies
- Add Grafana dashboards
- Add alerting for service failures
- Add distributed tracing (OpenTelemetry, Jaeger)

### Testing & Quality
- Add integration tests for API endpoints
- Add E2E tests for frontend
- Add load testing scenarios
- Add contract tests between services
- Increase unit test coverage

### DevOps
- Add CI/CD pipeline (GitHub Actions, Jenkins)
- Add Docker multi-stage builds for production
- Add Kubernetes deployment configs
- Add automated database migrations
- Add blue-green deployment strategy

### Performance
- Add database query optimization and explain plan analysis
- Add CDN for frontend static assets
- Add compression for API responses (already have gzip, could add brotli)
- Add pagination cursor-based for large datasets
- Consider read replicas for MongoDB and Elasticsearch
