# Trainee Assignment Brief: E-Commerce QA & Application Security Testing Lab

**Target Application:** NovaCart E-Commerce Platform  
**Role:** Junior QA Engineer (AppSec Track)  
**Testing Scope:** Manual Functional QA, ISTQB Test Design, Business Logic, API Testing, Browser DevTools Investigation, Caching Verification, Web Application Security, and Infrastructure/HTTPS Auditing.

---

## 1. Mission Objective

Welcome to your first major hands-on QA and Application Security engagement!

NovaCart is a newly built commercial e-commerce application that is preparing for launch. Your engineering manager has asked you to perform a **comprehensive, end-to-end quality and security assessment** before go-live.

You are expected to go beyond surface-level UI clicking. Real bugs and security weaknesses often hide in:
- Frontend-to-backend calculations and state synchronization
- Business rules (coupons, discounts, inventory limits, order status transitions)
- REST API payloads, query parameters, status codes, and authorization boundaries
- Browser storage (Cookies, Local Storage, Session Storage) and Chrome DevTools Network/Console activity
- Redis caching and cache invalidation behavior after updates
- Web server, SSL/TLS, and HTTP security header configurations

Your goal is to **think critically, design structured test cases independently, trace issues back to their root layer (Frontend, Backend, API, Database, Cache, Browser, or Web Server/TLS), and document every finding professionally.**

---

## 2. Lab Access & Test Accounts

| Role | Username | Email | Password | Portal URL |
|---|---|---|---|---|
| **Customer** | `testuser` | `customer@training-store.local` | `Customer@12345` | `/login` → `/account` |
| **Administrator** | `admin` | `admin@training-store.local` | `Admin@12345` | `/login` → `/admin` |

> **Rules of Engagement:**
> 1. Only test against your assigned local or training server instance of NovaCart.
> 2. Never use real personal information or real payment card numbers (all payment flows are simulated).
> 3. Keep your testing non-destructive: do not attempt to damage the host operating system or delete the database file.
> 4. You may register additional synthetic customer accounts (e.g., `trainee_alt_1@training-store.local`) to test multi-user interactions and access controls.

---

## 3. Application Modules in Scope

1. **Public Storefront**: Homepage, categories, featured & trending collections, search, filtering, sorting, product detail pages, variants, pagination, ratings & reviews.
2. **Authentication & Session Management**: Registration, account activation simulation, login, remember-me, logout, failed login lockout, forgot password, password reset, change password.
3. **Customer Account**: Overview, profile updates, delivery address book, order history & details, order cancellation, wishlist, submitted reviews.
4. **Shopping Cart & Checkout**: Guest-to-user cart merge, item quantity updates, stock validation, promo codes/coupons, tax & shipping calculation, simulated payment, order confirmation.
5. **Admin Dashboard & Inventory**: KPI overview, sales reports, product management, category management, inventory adjustments & transaction history, customer management, order status transitions, coupon management, review moderation, audit logs.
6. **Caching Layer (Redis)**: Product lists, product details, categories, search responses, inventory availability, and cache invalidation on admin updates.
7. **Web Server & HTTPS (Once Deployed)**: SSL/TLS certificate, HTTP-to-HTTPS redirect, HTTP response headers, cookie security attributes.

---

## 4. Progressive 5-Level Testing Roadmap

Work through the assignment progressively from Level 1 to Level 5. Do not skip documentation—maintain your test scenarios, evidence screenshots, and bug/vulnerability logs as you go.

### Level 1 — Beginner QA & ISTQB Fundamentals
- Explore every page and module as both a **Guest**, **Customer**, and **Admin**.
- Create a **Test Plan** and **Test Scenarios** covering every workflow (do not rely on pre-written scripts).
- Write structured **Test Cases** applying ISTQB techniques:
  - Positive & Negative Testing
  - Equivalence Partitioning (valid vs. invalid inputs on forms, prices, ratings, postal codes)
  - Boundary Value Analysis (quantities `0`, `1`, max stock, `stock + 1`, shipping threshold `$99.99` vs `$100.00`, pagination boundaries, password lengths)
  - Usability, Smoke, Sanity, and Compatibility Testing (desktop & mobile viewports)
- Log every UI, validation, pagination, sorting, and display defect you discover.

### Level 2 — Intermediate QA & Business Logic Testing
- Build **Decision Tables** for:
  - Coupon eligibility (minimum order value, expiration dates, single-use vs. multi-use, fixed vs. percentage discounts)
  - Shipping cost rules (`Standard`, `Express`, `Overnight`, free-shipping threshold before vs. after discounts)
- Build a **State Transition Diagram** for Order Statuses (`PENDING`, `CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`, `REFUNDED`) and test both valid and invalid transitions from Customer and Admin sides.
- Test **Inventory Consistency**: verify available stock, reserved stock, sold stock, multi-variant stock isolation, out-of-stock handling, and cancellation restocking.
- Investigate **Caching Behavior** using Chrome DevTools Network headers (`X-Cache`, `X-Cache-TTL`, `X-Cache-Store`):
  - Confirm `MISS` → `HIT` behavior on catalog endpoints.
  - Perform updates in Admin (edit product price, edit inventory, add/delete category, place orders) and verify whether public storefront endpoints reflect fresh data or serve stale cached responses.

### Level 3 — API Testing & Chrome DevTools Investigation
- Import [NovaCart_API_Collection.json](../postman/NovaCart_API_Collection.json) into Postman.
- Open **Chrome DevTools** during normal shopping and account workflows:
  - **Network Tab**: Inspect HTTP methods, status codes, request headers, response headers, JSON payloads, query parameters, timing, and hidden background failures.
  - **Application Tab**: Inspect Cookies (flags: `HttpOnly`, `Secure`, `SameSite`), `Local Storage`, and `Session Storage`. Test what happens to stored tokens after logout.
  - **Console Tab**: Monitor runtime JavaScript exceptions, warnings, and unhandled promise errors across every user flow.
- Test REST API endpoints directly in Postman:
  - Compare frontend validation vs. backend API validation (e.g., negative quantities, invalid status transitions, unexpected extra JSON fields, expired/below-minimum coupons).
  - Verify error responses and HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `422`, `423`, `500`).

### Level 4 — Web Application Security Testing (OWASP Top 10)
Conduct structured, non-destructive security testing across these OWASP categories:
1. **Broken Access Control (A01 / API1 / API5)**:
   - Can a customer view or modify another customer's orders or addresses by changing numeric IDs?
   - Can a normal customer invoke any `/api/admin/*` endpoints directly?
   - Can a user supply unexpected privilege or account-status fields during registration or profile updates?
2. **Injection & Cross-Site Scripting (A03)**:
   - Test search, review submission, and form inputs for unsafe HTML rendering (Reflected/DOM & Stored XSS using benign markers like `<b>test</b>` or harmless `console.log` probes).
   - Test search queries for improper database query handling using non-destructive probes (e.g., quote characters or boolean conditions) to verify whether unlisted/draft records leak.
3. **Authentication & Session Management (A07)**:
   - Test login failure messages for user/account enumeration.
   - Test password reset workflow in DevTools Network tab—check token strength, token exposure, and session invalidation after reset or logout.
   - Check rate limiting on login, forgot-password, and coupon validation endpoints.
4. **Excessive Data Exposure & Information Disclosure (A02 / A05)**:
   - Inspect full JSON API responses (e.g., product reviews, user profiles, error payloads) for sensitive internal fields, stack traces, or version disclosure headers.
   - Inspect CORS behavior (`Origin` reflection with `Access-Control-Allow-Credentials`).

### Level 5 — Infrastructure, SSL/TLS & Executive Security Reporting
Once deployed behind Nginx with HTTPS:
- Inspect the TLS certificate in Chrome DevTools **Security Tab** (validity, issuer, expiration, SAN hostname match, TLS version).
- Verify HTTP (`port 80`) → HTTPS (`port 443`) redirection and check for mixed content.
- Audit HTTP response headers (`Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Server`, `X-Powered-By`).
- Verify cookie attributes (`Secure`, `HttpOnly`, `SameSite`).
- Compile your final deliverables:
  1. **QA Test Summary & Bug Report Log**
  2. **Application Security Assessment Report** with severity ratings, business impact, reproducible PoC evidence, and actionable remediation steps.

---

## 5. Required Reporting Templates

### A. QA Bug Report Template

| Field | Your Entry |
|---|---|
| **Bug ID** | `QA-BUG-001` |
| **Title** | Concise summary of the defect |
| **Module** | e.g., Shopping Cart / Checkout / Wishlist / Admin / Cache |
| **Environment** | Browser version, OS, URL (e.g., Chrome 131, `http://localhost:5173`) |
| **Preconditions** | Required account state, cart contents, or seed data |
| **Steps to Reproduce** | Numbered, exact step-by-step actions |
| **Expected Result** | Correct behavior per business requirements |
| **Actual Result** | Exact observed behavior |
| **Root Layer** | Frontend / Backend / API / Database / Cache / Browser |
| **Severity** | Critical / High / Medium / Low |
| **Priority** | P1 / P2 / P3 / P4 |
| **Evidence** | Screenshots, Chrome DevTools Network/Console capture, HAR/JSON snippets |
| **Status** | Open |

---

### B. Security Vulnerability Report Template

| Field | Your Entry |
|---|---|
| **Vulnerability ID** | `SEC-VULN-001` |
| **Title** | Clear vulnerability name (e.g., IDOR in Order Details Endpoint) |
| **Category** | OWASP Top 10 / OWASP API Security Top 10 category |
| **Affected Endpoint** | HTTP method + URL (e.g., `GET /api/orders/:id`) |
| **Severity (CVSS)** | Critical / High / Medium / Low (with CVSS v3.1 score if applicable) |
| **Description** | Technical explanation of the weakness |
| **Preconditions** | Required role, authentication token, or test data |
| **Reproduction Steps** | Exact reproducible steps (UI, DevTools, curl, or Postman) |
| **Evidence** | Sanitized HTTP request/response pairs and screenshots |
| **Business Impact** | Realistic confidentiality, integrity, availability, or financial impact |
| **Remediation** | Specific code-level or configuration fix |

---

## 6. Deliverables Checklist for Submission

- [ ] Mind map / Test Scope document covering all NovaCart modules
- [ ] ISTQB Test Cases spreadsheet (Boundary Value Analysis, Equivalence Partitioning, Decision Tables, State Transitions)
- [ ] QA Bug Report Log (with DevTools screenshots & Network logs)
- [ ] Caching & Invalidations Observation Log (`X-Cache`, `X-Cache-TTL` experiments)
- [ ] Postman Test Run / API Findings Summary
- [ ] Security Assessment Report (OWASP findings + SSL/Headers audit + Remediation roadmap)
