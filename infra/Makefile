.PHONY: up down logs seed migrate clean restart

# Start all services
up:
	docker compose up -d

# Stop all services and remove volumes
down:
	docker compose down -v

# View API logs
logs:
	docker compose logs -f api

# Seed database with sample data
seed:
	docker compose exec api npm run prisma:seed

# Run database migrations
migrate:
	docker compose exec api npm run prisma:migrate:dev

# Reset database (migrate + seed)
reset: migrate seed

# Clean up everything
clean: down
	docker system prune -f

# Restart services
restart: down up

# Show service status
status:
	docker compose ps

# Access API container shell
shell:
	docker compose exec api sh

# View database logs
db-logs:
	docker compose logs -f postgres

# View Redis logs
redis-logs:
	docker compose logs -f redis
