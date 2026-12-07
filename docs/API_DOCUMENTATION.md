# NovaCart REST API Documentation

**Base URL (Local):** `http://localhost:4000/api`  
**Base URL (Deployed):** `https://<your-domain>/api`  
**Postman Collection:** [NovaCart_API_Collection.json](../postman/NovaCart_API_Collection.json)

---

## Standard Response Format

### Success Response
```json
{
  "success": true,
  "message": "Products retrieved",
  "data": { ... },
  "meta": {
    "pagination": { "page": 1, "limit": 12, "total": 45, "totalPages": 4 }
  }
}
```

### Error Response
```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [
    { "field": "email", "message": "Valid email address is required" }
  ]
}
```

### Observability & Cache Headers
Cached read endpoints include:
- `X-Cache`: `HIT` or `MISS`
- `X-Cache-TTL`: Remaining lifetime in seconds
- `X-Cache-Store`: `redis` or `memory-fallback`

---

## Authentication Headers
Protected endpoints accept either:
- `Authorization: Bearer <jwt_token>`
- Cookie: `novacart_session=<jwt_token>`

Guest cart endpoints also accept `X-Cart-Session: <session_key>`.

---

## Endpoint Reference

### 1. System & Health
| Method | Endpoint | Auth | Cached | Description |
|---|---|---|---|---|
| `GET` | `/api/health` | Public | No | Service, SQLite, and cache store health check |
| `GET` | `/api/products/stats` | Public | Yes (120s) | Public storefront catalog statistics |

### 2. Authentication
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register a new customer account (returns simulated activation token) |
| `POST` | `/api/auth/activate` | Public | Activate account using simulated activation token |
| `POST` | `/api/auth/login` | Public | Authenticate with email/username & password (`rememberMe` supported) |
| `POST` | `/api/auth/logout` | User | Revoke current session and clear session cookie |
| `POST` | `/api/auth/forgot-password` | Public | Request a simulated password reset code |
| `POST` | `/api/auth/reset-password` | Public | Reset password using email, reset code, and new password |
| `POST` | `/api/auth/change-password` | User | Change current account password |
| `GET` | `/api/auth/me` | Active Session | Return authenticated user details and active sessions |

### 3. Products, Categories & Reviews
| Method | Endpoint | Auth | Cached | Description |
|---|---|---|---|---|
| `GET` | `/api/categories` | Public | Yes (3600s) | List all active product categories with counts |
| `GET` | `/api/products` | Public | Yes (300s) | List products (`page`, `limit`, `category`, `search`, `minPrice`, `maxPrice`, `minRating`, `inStock`, `featured`, `trending`, `sort`) |
| `GET` | `/api/products/featured` | Public | Yes (300s) | Featured homepage products |
| `GET` | `/api/products/trending` | Public | Yes (300s) | Trending homepage products |
| `GET` | `/api/products/search` | Public | Yes (300s) | Keyword product search (`q`, `sort`, `category`) |
| `GET` | `/api/products/:id` | Public | Yes (300s) | Product details by numeric ID or slug, variants, reviews, related products |
| `GET` | `/api/products/:id/availability` | Public | Yes (180s) | Live/cached inventory availability by product & variant |
| `GET` | `/api/products/:id/reviews` | Public | No | Approved reviews for a product |
| `POST` | `/api/products/:id/reviews` | User | No | Submit a new product review (`rating`, `title`, `comment`) |

### 4. Shopping Cart & Coupons
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/cart` | Optional | Retrieve user or guest cart with summary totals (`?shippingMethod=STANDARD\|EXPRESS\|OVERNIGHT`) |
| `POST` | `/api/cart/items` | Optional | Add product/variant to cart (`productId`, `variantId`, `quantity`) |
| `PATCH` | `/api/cart/items/:id` | Optional | Update quantity of cart item |
| `DELETE` | `/api/cart/items/:id` | Optional | Remove cart item |
| `POST` | `/api/cart/coupon` | Optional | Apply coupon code to cart |
| `DELETE` | `/api/cart/coupon` | Optional | Remove applied coupon from cart |
| `DELETE` | `/api/cart` | Optional | Clear all cart items |
| `POST` | `/api/coupons/validate` | Optional | Validate a coupon code against a given subtotal |

### 5. Wishlist
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/wishlist` | User | Retrieve authenticated customer's saved wishlist |
| `POST` | `/api/wishlist/items` | User | Add `productId` to wishlist |
| `DELETE` | `/api/wishlist/items/:id` | User | Remove wishlist item by wishlist item ID |

### 6. Orders
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/orders` | User | Create order from cart (simulated payment & SQLite inventory transaction) |
| `GET` | `/api/orders` | User | List authenticated user's order history (`page`, `limit`, `status`) |
| `GET` | `/api/orders/:id` | User | Retrieve order details, line items, and simulated payment info |
| `POST` | `/api/orders/:id/cancel` | User / Admin | Cancel an order and restock inventory |

### 7. Customer Account
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/customer/profile` | User | Retrieve profile and activity counts |
| `PATCH` | `/api/customer/profile` | User | Update personal profile fields |
| `GET` | `/api/customer/addresses` | User | List saved delivery addresses |
| `POST` | `/api/customer/addresses` | User | Create a new delivery address |
| `PATCH` | `/api/customer/addresses/:id` | User | Update an existing address |
| `DELETE` | `/api/customer/addresses/:id` | User | Delete an address |
| `GET` | `/api/customer/reviews` | User | List reviews submitted by the current user |

### 8. Admin Management
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/admin/dashboard` | Admin | KPI totals, recent orders, orders by status, low-stock alerts |
| `GET` | `/api/admin/reports/sales` | Auth | Sales summary, top selling products, category revenue |
| `GET` | `/api/admin/users` | Admin | List all customer and admin accounts |
| `PATCH` | `/api/admin/users/:id` | Admin | Activate/deactivate, unlock, or change tier/role |
| `GET` | `/api/admin/products` | Admin | List all products (including drafts/discontinued) |
| `POST` | `/api/admin/products` | Admin | Create new product and initial inventory |
| `PATCH` | `/api/admin/products/:id` | Admin | Update product pricing, discounts, availability, metadata |
| `DELETE` | `/api/admin/products/:id` | Admin | Delete product (or soft-archive if linked to past orders) |
| `GET` | `/api/admin/categories` | Admin | List all categories |
| `POST` | `/api/admin/categories` | Admin | Create category |
| `PATCH` | `/api/admin/categories/:id` | Admin | Update category |
| `DELETE` | `/api/admin/categories/:id` | Admin | Delete empty category |
| `GET` | `/api/admin/inventory` | Admin | List all inventory rows (`lowStock=true`, `outOfStock=true`, `search`) |
| `PATCH` | `/api/admin/inventory/:id` | Admin | Update available stock and record `InventoryTransaction` |
| `GET` | `/api/admin/inventory/transactions` | Admin | View inventory stock movement history |
| `GET` | `/api/admin/orders` | Admin | View all orders across all customers |
| `PATCH` | `/api/admin/orders/:id` | Admin | Update order status (`PENDING` → `DELIVERED`, `CANCELLED`, `REFUNDED`) |
| `GET` | `/api/admin/coupons` | Admin | List all coupons |
| `POST` | `/api/admin/coupons` | Admin | Create coupon |
| `PATCH` | `/api/admin/coupons/:id` | Admin | Update or toggle coupon active state |
| `DELETE` | `/api/admin/coupons/:id` | Admin | Delete coupon |
| `GET` | `/api/admin/reviews` | Admin | View all product reviews |
| `PATCH` | `/api/admin/reviews/:id` | Admin | Approve or hide a review |
| `DELETE` | `/api/admin/reviews/:id` | Admin | Delete a review |
| `GET` | `/api/admin/audit-logs` | Admin | View user and administrator audit logs |
| `POST` | `/api/admin/cache/flush` | Admin | Flush Redis / fallback cache |
