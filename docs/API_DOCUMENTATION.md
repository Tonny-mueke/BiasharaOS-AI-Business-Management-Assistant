# API (Phases 1 and 2)

Success: `{ "success": true, "data": ... }`.
Failure: `{ "success": false, "error": { "message": "...", "details": [...] } }`.
Login is kept in an HttpOnly cookie. Unknown fields in a request are rejected.

| Method and path | Who | Body |
|---|---|---|
| GET `/api/health` | anyone | |
| GET `/api/business-categories` | anyone | |
| POST `/api/auth/register` | anyone | fullName, email, password, acceptTerms, phone? |
| POST `/api/auth/login` | anyone | email, password |
| POST `/api/auth/logout` | anyone | |
| GET `/api/auth/me` | signed in | |
| GET `/api/businesses` | signed in | |
| POST `/api/businesses` | signed in | name, category, phone, location, description?, email?, county?, currency? |
| GET `/api/businesses/:id` | member | |
| PUT `/api/businesses/:id` | owner | name, phone, location, description?, email?, county? |
| GET `/api/businesses/:id/settings` | owner | |
| PUT `/api/businesses/:id/settings` | owner | inventoryEnabled, timezone |
| PUT `/api/auth/profile` | signed in | fullName, phone? |
| PUT `/api/auth/password` | signed in | currentPassword, newPassword |
| GET `/api/businesses/:id/items` | member | query: search?, type?, status?, categoryId?, lowStock=true?, page? |
| POST `/api/businesses/:id/items` | owner, manager, inventory manager | type, name, sellingPrice, sku?, categoryId?, description?, purchaseCost?, quantity?, reorderLevel?, durationMinutes? |
| GET `/api/businesses/:id/items/:itemId` | member | |
| PUT `/api/businesses/:id/items/:itemId` | owner, manager, inventory manager | as create, without type and quantity |
| PATCH `/api/businesses/:id/items/:itemId/status` | owner, manager, inventory manager | status: active or inactive |
| GET `/api/businesses/:id/items/summary` | member | counts |
| GET, POST `/api/businesses/:id/items/categories` | member / managers | name |
| GET `/api/admin/dashboard` | platform admin | |
| GET `/api/admin/businesses` | platform admin | query: search?, status?, category?, page? |
| POST `/api/admin/businesses` | platform admin | ownerEmail plus the business fields |
| GET `/api/admin/businesses/:id` | platform admin | |
| PATCH `/api/admin/businesses/:id/status` | platform admin | status, reason (required unless active) |
| GET, POST `/api/admin/categories` | platform admin | key, label, sells, inventoryEnabled, itemLabel, active |
| PUT `/api/admin/categories/:key` | platform admin | as above without key |
| GET `/api/admin/activity` | platform admin | query: page? |

Status codes: 400 invalid input, 401 not signed in, 403 not allowed, 404 not found or not yours,
409 duplicate, 429 too many attempts.

Items notes: there is no delete; items are deactivated. Money is sent and returned as text
(`"210.50"`). Roles outside owner, manager and inventory manager do not receive `purchaseCost`.
Stock quantity is set when a product is created; later changes come with Phase 5 stock movements.
