#!/usr/bin/env bash
set -euo pipefail

# Recreates the NovaCart SQLite database cleanly from Prisma migrations and seed data
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$(cd "${SCRIPT_DIR}/../../backend" && pwd)"

cd "${BACKEND_DIR}"

if [ ! -f ".env" ]; then
  cp .env.example .env
  echo "Created backend/.env from .env.example"
fi

echo "Generating Prisma Client..."
npx prisma generate

echo "Applying SQLite migrations..."
npx prisma migrate deploy

echo "Seeding synthetic e-commerce dataset..."
npm run db:seed

echo "Database initialization complete!"
