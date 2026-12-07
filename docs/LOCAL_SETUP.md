# Local Development Setup Guide

This guide explains how to boot NovaCart from a completely clean checkout on Windows, macOS, or Linux.

## Prerequisites
- **Node.js** v20+ or v22+ (with `npm` v10+)
- **Git**
- **Redis** *(optional for local development — automatic in-memory TTL fallback is built in)*

---

## Step 1: Clone & Install Dependencies

```bash
git clone https://github.com/nikshops/bug-bount.git novacart-lab
cd novacart-lab
npm run install:all
```

---

## Step 2: Configure Environment Variables

Copy the example environment file:

- **macOS / Linux:**
  ```bash
  cp backend/.env.example backend/.env
  ```
- **Windows PowerShell:**
  ```powershell
  Copy-Item backend\.env.example backend\.env
  ```

Default local settings:
- API runs on `http://localhost:4000`
- React frontend runs on `http://localhost:5173` (proxies `/api` to `http://127.0.0.1:4000`)
- SQLite DB file is created at `backend/prisma/novacart.db`

---

## Step 3: Initialize SQLite Database & Seed Data

Run Prisma migrations and populate the synthetic training dataset:

```bash
npm run db:setup
```

This creates all 21 SQLite tables and seeds:
- 9 categories, 47 products (including multi-variant, discounted, out-of-stock, and draft records)
- 6 discount coupons (`WELCOME10`, `SAVE25`, `FLAT50`, `FREESHIP15`, `FLASH50`, `VIP20`)
- Default `admin` and `testuser` accounts plus 4 additional synthetic customers
- Sample orders across all 7 statuses, reviews, wishlists, inventory transactions, and audit logs

### Resetting the Database Anytime
To wipe test artifacts and return to a clean initial state:
```bash
npm run db:reset
```

---

## Step 4: Redis Setup (Optional Local Mode)

### Option A: Use Real Redis Locally (Recommended for Full Parity)
- **Docker:** `docker run -d --name novacart-redis -p 6379:6379 redis:7-alpine`
- **Ubuntu/WSL:** `sudo apt install redis-server && sudo service redis-server start`
- **macOS:** `brew install redis && brew services start redis`

Verify Redis is active by calling `GET http://localhost:4000/api/health` and confirming `"cacheStore": "redis"`.

### Option B: Automatic In-Memory TTL Fallback (Zero External Services)
If Redis is not running locally (or `REDIS_ENABLED=false` in `backend/.env`), NovaCart logs a warning on startup and automatically activates `MemoryCacheFallback`. All `X-Cache: HIT|MISS` and `X-Cache-TTL` headers function identically (`X-Cache-Store: memory-fallback`).

---

## Step 5: Run Backend and Frontend

Open two terminals:

**Terminal 1 (Express API):**
```bash
npm run dev:backend
```

**Terminal 2 (React Storefront):**
```bash
npm run dev:frontend
```

Open `http://localhost:5173` in Chrome and open Chrome DevTools (`F12`) to start testing!

---

## Step 6: Production Build Check (Local)

```bash
npm run build:frontend
```
Compiled static assets are generated in `frontend/dist/`.
