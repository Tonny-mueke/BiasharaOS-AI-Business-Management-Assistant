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
