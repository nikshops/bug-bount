# NovaCart Application Architecture

## 1. High-Level System Architecture

```
┌──────────────┐     HTTPS      ┌──────────────┐     Static SPA     ┌────────────────────┐
│   Browser    │ ─────────────▶ │    Nginx     │ ─────────────────▶ │ React Production   │
│ (DevTools)   │                │ Reverse Proxy│                    │ Bundle (/dist)     │
└──────────────┘                └──────┬───────┘                    └────────────────────┘
                                       │ /api/*
                                       ▼
                           ┌────────────────────────┐
                           │   Node.js / Express    │
                           │  Routes → Middleware   │
                           │  Controllers → Services│
                           └───────┬────────┬───────┘
                                   │        │
                      Cache Check  │        │ Prisma ORM / SQL
                                   ▼        ▼
                         ┌──────────────┐  ┌─────────────────────┐
                         │ Redis Cache  │  │ SQLite Relational DB│
                         │ (or In-Mem   │  │ (21 Tables, FK,     │
                         │  TTL Fallback│  │  Transactions)      │
                         └──────────────┘  └─────────────────────┘
```

---

## 2. Backend Modular Structure (`backend/src/`)

| Directory | Responsibility |
|---|---|
| `config/` | Environment loading (`env.js`), Prisma SQLite connector (`database.js`), Redis client & fallback (`redis.js`), Winston structured logger (`logger.js`) |
| `middleware/` | JWT & session auth (`auth.js`), RBAC (`authorize.js`), Zod validation (`validate.js`), Redis cache helper (`cache.js`), rate limiting (`rateLimit.js`), audit logging (`auditLogger.js`), error handling (`errorHandler.js`) |
| `routes/` | Express route definitions grouped by domain (`auth`, `products`, `categories`, `cart`, `wishlist`, `orders`, `customer`, `coupons`, `admin`) |
| `controllers/` | HTTP layer translating Express `req`/`res` to service invocations and attaching cache/cookie headers |
| `services/` | Core e-commerce business logic, database transactions, pricing, inventory movements, and cache invalidation calls |
| `utils/` | Currency/shipping/tax/discount calculations (`pricing.js`), JWT & code generators (`tokens.js`), standard API envelopes (`response.js`) |

---

## 3. SQLite Relational Database Schema (21 Tables)

Managed by Prisma (`backend/prisma/schema.prisma`) with foreign keys (`PRAGMA foreign_keys = ON`), indexes, unique constraints, and ACID transactions for checkout and inventory operations:

1. `roles` — Role definitions (`ADMIN`, `CUSTOMER`)
2. `users` — Customer & administrator accounts (`bcryptjs` password hashes, lockout counters, loyalty tier)
3. `user_addresses` — Multiple saved shipping addresses per user
4. `categories` — Product departments with unique slugs and display ordering
5. `products` — Catalog items with pricing, sale discount, availability status, ratings, featured/trending flags
6. `product_variants` — Color, size, material variations with optional price deltas and unique SKUs
7. `inventory` — Available, reserved, and sold stock levels plus low-stock thresholds
8. `inventory_transactions` — Immutable ledger of `RESTOCK`, `SALE`, `RETURN`, `ADJUSTMENT` movements
9. `carts` — Persistent authenticated (`user_id`) and guest (`session_key`) carts
10. `cart_items` — Line items within a cart
11. `wishlists` — Customer saved product lists
12. `wishlist_items` — Individual wishlisted products
13. `orders` — Customer orders with immutable address snapshot, totals, coupon code, and 7-state status lifecycle
14. `order_items` — Ordered line-item snapshots (SKU, unit price, quantity, variant label)
15. `payments` — Simulated payment transactions (`SIMULATED_CARD`, `SIMULATED_WALLET`, `SIMULATED_BANK`, `COD`)
16. `coupons` — Percentage & fixed-amount discount rules (min order, max cap, usage limits, validity dates)
17. `coupon_usage` — Historical log of coupon redemptions per user/order
18. `sessions` — Server-side session registry tracking active/revoked JWT IDs (`jti`)
19. `reviews` — Customer product ratings and comments
20. `audit_logs` — User and administrator security/activity trail
21. `password_resets` — Simulated password reset request tokens and expiry timestamps

---

## 4. Redis Caching Architecture & Request Lifecycle

### Data Flow
`Browser → React Frontend → Express API → Redis Cache → SQLite Database`

1. Client sends a read request (e.g., `GET /api/products`, `GET /api/products/:id`, `GET /api/categories`, `GET /api/products/featured`, `GET /api/products/trending`, `GET /api/products/:id/availability`, `GET /api/products/stats`).
2. Express checks Redis via `withCache()`.
3. **Cache HIT**: Returns cached JSON immediately and sets:
   - `X-Cache: HIT`
   - `X-Cache-TTL: <remaining seconds>`
   - `X-Cache-Store: redis` (or `memory-fallback`)
4. **Cache MISS**: Queries SQLite through Prisma, writes the serialized payload into Redis with the configured TTL, and responds with `X-Cache: MISS`.
5. **Local Development Fallback**: If Redis is unreachable on `REDIS_HOST:REDIS_PORT` or `REDIS_ENABLED=false`, `CacheManager` automatically switches to `MemoryCacheFallback` so all cache headers and TTL behaviors remain testable without Docker or a local Redis daemon.

### Cache Invalidation Triggers
Write operations (product creation/updates, category changes, inventory adjustments, review moderation, or manual `POST /api/admin/cache/flush`) interact with `cacheService.js` to invalidate affected cache entries.

---

## 5. Authentication & Role-Based Access Control (RBAC)

- Passwords are always hashed with `bcryptjs` (10 salt rounds); plaintext passwords are never stored.
- Successful login issues a signed JWT (24h default, 14d with `rememberMe`) containing `sub`, `username`, `email`, `role`, and `jti`, records a row in `sessions`, and sets a session cookie (`novacart_session`).
- Backend routes enforce authentication (`requireAuth` / `requireActiveSession`) and role checks (`requireRole('ADMIN')`) independently of frontend React route guards.
