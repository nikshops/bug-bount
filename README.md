# QA & Application Security Testing Assignment — NovaCart E-Commerce Platform

Welcome to your hands-on **QA Engineering & Application Security Testing Assignment**!

**NovaCart** is a live, full-stack commercial e-commerce application built with React, Node.js/Express, SQLite, Redis, and Nginx behind HTTPS. Before it can be cleared for release, your job is to conduct a thorough **manual QA, business logic, API, caching, browser DevTools, and application security assessment** directly on the live website.

> **Important:** Do not rely on casual UI clicking alone. Many issues only reveal themselves when you inspect frontend/backend calculations, test boundary values and state transitions, examine **Chrome DevTools (Network, Application, Console, Security)**, probe REST APIs in **Postman**, verify **Redis cache headers**, and check **OWASP Top 10** security controls.

---

## 1. Live Testing Environment

| Resource | Details |
|---|---|
| **Live Storefront URL** | **https://bount-hunt.qtrob.com** |
| **REST API Base URL** | **https://bount-hunt.qtrob.com/api** |
| **Health Check** | https://bount-hunt.qtrob.com/api/health |
| **Postman Collection** | [postman/NovaCart_API_Collection.json](postman/NovaCart_API_Collection.json) *(update `baseUrl` variable to `https://bount-hunt.qtrob.com/api`)* |
| **Excel Reporting Sheet** | [docs/NovaCart_QA_Security_Report_Template.xlsx](docs/NovaCart_QA_Security_Report_Template.xlsx) |

### Assigned Test Accounts

| Role | Username | Email | Password | Portal |
|---|---|---|---|---|
| **Customer** | `testuser` | `customer@training-store.local` | `Customer@12345` | https://bount-hunt.qtrob.com/login |
| **Administrator** | `admin` | `admin@training-store.local` | `Admin@12345` | https://bount-hunt.qtrob.com/admin |

> You are encouraged to register additional synthetic customer accounts (for example, `qa_user_2@training-store.local`) to verify multi-user behavior and access controls.

---

## 2. Target Issue Count (Mission Tracker)

There are **34 hidden defects and security weaknesses** embedded across the application, API, caching layer, and server configuration. Your goal is to independently discover, reproduce, verify, and professionally report as many as possible:

| Category | Total Hidden Issues | Focus Areas |
|---|---:|---|
| **Functional & UI Bugs** | **10** | Pricing totals, stock limits, pagination, sorting, wishlist sync, form validation, reviews, checkout UI, console errors |
| **Business Logic Flaws** | **6** | Coupon rules, cart quantities, order cancellation/restocking, duplicate checkout, discount clamping, order status transitions |
| **Caching & Invalidation Defects** | **4** | Redis `X-Cache: HIT/MISS` behavior, `X-Cache-TTL`, stale listings, stale inventory, category refresh, search cache keys |
| **Application Security & Infrastructure Issues** | **14** | OWASP Top 10 & API Security (Access Control/IDOR, Authorization, Injection/XSS, Auth & Session handling, Data Exposure, Rate Limiting, CORS, Error/Header/TLS configuration) |
| **TOTAL TARGET** | **34** | Track your discovery progress in [NovaCart_QA_Security_Report_Template.xlsx](docs/NovaCart_QA_Security_Report_Template.xlsx) |

---

## 3. Rules of Engagement (Isolated Lab)

1. **Test only** on https://bount-hunt.qtrob.com (or your own local instance).
2. **Use synthetic data only.** Never enter real credit cards, real addresses, or real personal data. All payments are simulated.
3. **Stay non-destructive.** Do not attempt to compromise the host OS, delete server files, or run denial-of-service floods. Use benign proof-of-concept probes (e.g., `console.log` markers, harmless read-only queries) to prove impact safely.
4. **Work independently.** Design your own test scenarios and test cases from application behavior before running exploratory and security checks.

---

## 4. Progressive 5-Level Task Breakdown

### Level 1 — Beginner QA & ISTQB Fundamentals
- Explore all modules across **Guest**, **Customer**, and **Admin** roles (Homepage, Catalog, Filters, Sorting, Pagination, Product Details, Cart, Checkout, Customer Dashboard, Admin Dashboard).
- Design your own ISTQB-aligned test cases using:
  - Positive & Negative Testing
  - Boundary Value Analysis (quantities, stock limits, shipping threshold, ratings, pagination)
  - Equivalence Partitioning (forms, addresses, prices, credentials)
  - Usability, Smoke, Sanity, and Responsive/Compatibility checks
- Document every UI, validation, display, sorting, pagination, and Console error you find.

### Level 2 — Intermediate QA, Business Logic & Caching
- Build **Decision Tables** for coupon eligibility (minimum spend, expiry, single-use, fixed vs. percentage discounts) and shipping fees (Standard / Express / Overnight & free-shipping threshold).
- Build a **State Transition Diagram** for all 7 order statuses (`PENDING`, `CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`, `REFUNDED`) and test both legal and illegal transitions.
- Test inventory accuracy (available, reserved, sold, variant stock vs. parent stock, out-of-stock handling, cancellation restocking).
- Inspect **Redis caching** via Chrome DevTools Network response headers (`X-Cache`, `X-Cache-TTL`, `X-Cache-Store`):
  - Confirm `MISS` → `HIT` caching across catalog, details, categories, search, and availability endpoints.
  - Perform updates in Admin and Checkout, then verify whether public endpoints serve fresh or stale cached data.

### Level 3 — API Testing & Chrome DevTools Investigation
- Import [NovaCart_API_Collection.json](postman/NovaCart_API_Collection.json) into Postman and set `baseUrl` to `https://bount-hunt.qtrob.com/api`.
- Use **Chrome DevTools** systematically:
  - **Network Tab:** Inspect HTTP methods, status codes, headers, request payloads, query strings, background failures, and cache headers.
  - **Application Tab:** Inspect Cookies (`HttpOnly`, `Secure`, `SameSite`), `Local Storage`, and `Session Storage` before and after logout.
  - **Console Tab:** Capture uncaught runtime exceptions and warnings.
- Compare frontend form constraints against direct backend API calls in Postman (status codes, validation gaps, payload tampering).

### Level 4 — Web Application Security Testing (OWASP Top 10)
Perform structured, non-destructive security testing covering:
- **Broken Access Control (IDOR / BOLA / BFLA / Mass Assignment):** Test cross-user object access on orders and addresses, role boundaries across `/api/admin/*`, and unexpected payload fields on registration/profile updates.
- **Injection & Cross-Site Scripting (XSS):** Test search, review inputs, and query parameters for unsafe HTML rendering and improper query handling.
- **Authentication & Session Management:** Test login error messages, password reset token handling in Network responses, post-logout token reuse, and rate limiting.
- **Data Exposure & Misconfiguration:** Inspect full API JSON responses for unnecessary user fields, verbose error stack traces, and CORS `Origin` reflection.

### Level 5 — SSL/TLS, Security Headers & Executive Reporting
- Inspect **https://bount-hunt.qtrob.com** in Chrome DevTools **Security Tab** and via `curl -I`:
  - TLS certificate validity, expiration, hostname match, certificate chain
  - HTTP (`http://`) → HTTPS (`https://`) redirect and mixed-content check
  - Presence/absence of `Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`
  - Exposure of `Server`, `X-Powered-By`, and version headers
  - Cookie security attributes (`Secure`, `HttpOnly`, `SameSite`)
- Compile your completed findings into the Excel workbook and final assessment summary.

---

## 5. Required Deliverables & Reporting Formats

Download and complete **[docs/NovaCart_QA_Security_Report_Template.xlsx](docs/NovaCart_QA_Security_Report_Template.xlsx)**, which includes pre-formatted tabs for:
1. **Overview & Progress Tracker** (auto-tracks your counts against the 34 hidden issues)
2. **ISTQB Test Cases**
3. **QA Bug Reports** (`Bug ID`, `Title`, `Module`, `Environment`, `Preconditions`, `Steps to Reproduce`, `Expected Result`, `Actual Result`, `Severity`, `Priority`, `Evidence`, `Status`)
4. **Redis Caching Observations**
5. **Security Vulnerability Reports** (`Vulnerability ID`, `Title`, `OWASP Category`, `Affected Endpoint`, `Severity / CVSS`, `Description`, `Preconditions`, `Reproduction Steps`, `Evidence`, `Impact`, `Remediation`)
6. **SSL/TLS & HTTP Headers Audit Checklist**

---

## 6. Reference Documentation

- [Detailed Trainee Assignment Guide](docs/TRAINEE_ASSIGNMENT.md)
- [REST API Documentation](docs/API_DOCUMENTATION.md)
- [System & Caching Architecture](docs/ARCHITECTURE.md)
- [Local Setup Guide](docs/LOCAL_SETUP.md) *(optional, if you prefer running locally)*
- [Ubuntu & AWS Deployment Guide](docs/DEPLOYMENT_UBUNTU_AWS.md)
