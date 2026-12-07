# NovaCart — E-Commerce QA & Application Security Testing Lab

> **WARNING — ISOLATED SECURITY TRAINING ENVIRONMENT**  
> NovaCart is an **intentionally vulnerable, synthetic e-commerce training application** created exclusively for structured QA testing, API investigation, caching analysis, and defensive Application Security (AppSec) training.  
> - Do **NOT** deploy this application with real customer data or real payment gateways.  
> - Do **NOT** expose it openly without understanding its training purpose; restrict network/AWS Security Group access to authorized trainees and instructors.  
> - All payments, accounts, emails, and inventory data are 100% synthetic.

---

## Overview

NovaCart simulates a full-featured commercial e-commerce platform with interconnected business workflows:
- **Public Storefront**: Homepage, 9 departments, 45+ catalog products with variants, search, multi-filter catalog, sorting, ratings & reviews, pagination.
- **Authentication & Sessions**: Registration, simulated account activation, login, logout, remember-me, forgot/reset password simulation, password change, failed-login lockout.
- **Shopping Cart & Simulated Checkout**: Persistent guest/user cart merging, variant selection, coupon discounts, tiered shipping, 8% tax, simulated payment gateway, order confirmation, and 7 order lifecycle statuses.
- **Customer Dashboard**: Profile management, multiple delivery addresses, order history & details, wishlist, submitted reviews, password management.
- **Admin Dashboard**: KPI overview, sales reports, product & category CRUD, live inventory tracking & stock history, customer management, order lifecycle updates, coupon management, review moderation, audit logs, and cache flush.
- **Redis Caching Layer**: Real Redis caching (`ioredis`) with observable `X-Cache`, `X-Cache-TTL`, and `X-Cache-Store` HTTP headers plus automatic local in-memory TTL fallback when Redis is not running.

---

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, React Router v6, Vite, Modern Responsive CSS |
| Backend | Node.js, Express.js (modular routes, controllers, services, middleware) |
| Database | SQLite (21 relational tables, foreign keys, indexes, transactions) |
| ORM & Migrations | Prisma ORM (`prisma migrate` + idempotent `seed.js`) |
| Caching | Redis (`ioredis`) with automatic in-memory TTL fallback |
| Authentication | JWT + Server-side `sessions` table + `bcryptjs` password hashing |
| Web Server (Deployment) | Nginx reverse proxy with HTTPS/TLS configuration |
| Target Server OS | Ubuntu Linux (recommended on AWS EC2 or AWS Lightsail) |

---

## Quick Start (Local Development)

```bash
# 1. Install backend and frontend dependencies
npm run install:all

# 2. Configure backend environment
cp backend/.env.example backend/.env

# 3. Initialize SQLite database (migrations + realistic sample seed data)
npm run db:setup

# 4. Start backend API (http://localhost:4000)
npm run dev:backend

# 5. In a second terminal, start React frontend (http://localhost:5173)
npm run dev:frontend
```

> Redis is optional locally: if Redis is running on `127.0.0.1:6379`, NovaCart automatically connects to Redis (`X-Cache-Store: redis`). If Redis is stopped, it seamlessly switches to an in-memory TTL cache (`X-Cache-Store: memory-fallback`) with full `X-Cache` and `X-Cache-TTL` header support.

---

## Training Accounts (Isolated Lab Credentials)

| Role | Username | Email | Password |
|---|---|---|---|
| **Administrator** | `admin` | `admin@training-store.local` | `Admin@12345` |
| **Customer** | `testuser` | `customer@training-store.local` | `Customer@12345` |

---

## Documentation Index

| Document | Audience | Purpose |
|---|---|---|
| [Trainee Task Description & QA/AppSec Assignment](docs/TRAINEE_ASSIGNMENT.md) | **Trainee** | Complete mission brief, progressive Levels 1–5, ISTQB & DevTools checklists, and Bug/Vulnerability report templates |
| [Local Development Setup](docs/LOCAL_SETUP.md) | Trainee / Dev | Clean setup on Windows, macOS, and Linux, DB reset, and Redis fallback |
| [System & Caching Architecture](docs/ARCHITECTURE.md) | Trainee / Dev | Module boundaries, 21-table SQLite schema, and Redis caching request lifecycle |
| [REST API Documentation](docs/API_DOCUMENTATION.md) | Trainee / Dev | Endpoint reference, status codes, headers, and Postman usage |
| [Ubuntu & AWS Deployment Guide](docs/DEPLOYMENT_UBUNTU_AWS.md) | Instructor / Ops | AWS EC2/Lightsail hosting recommendation, Nginx + Let's Encrypt SSL, Redis, PM2/systemd, SQLite backups |
| [Postman Collection](postman/NovaCart_API_Collection.json) | Trainee | Importable Postman v2.1 collection covering all REST endpoints |

> **Note for Instructors:** Instructor-only answer keys (`instructor-private/`) containing the Functional Bug Register, Security Vulnerability Register, Caching Defect Guide, and Evaluation Roadmap are excluded from Git via `.gitignore` so trainees cannot accidentally read spoilers when cloning the repository.
