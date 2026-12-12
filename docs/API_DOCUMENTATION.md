# API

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
| GET `/api/businesses/:id/sales` | owner, manager (all sales); cashier, salesperson (own) | query: from?, to?, paymentMethod?, customerId?, page? |
| POST `/api/businesses/:id/sales` | owner, manager, cashier, salesperson | idempotencyKey (UUID), items [{itemId, quantity}], paymentMethod, customerId?, discount? (owner and manager), paymentReference? |
| GET `/api/businesses/:id/sales/:saleId` | as above | |
| GET `/api/businesses/:id/sales/summary` | owner, manager | revenue today, this week, this month |
| GET, POST `/api/businesses/:id/expenses` | owner, manager | description, category, amount, expenseDate, paymentMethod?, notes? |
| GET, PUT `/api/businesses/:id/expenses/:expenseId` | owner, manager | |
| POST `/api/businesses/:id/expenses/:expenseId/reverse` | owner, manager | reason |
| GET `/api/businesses/:id/expenses/summary` | owner, manager | this month's recorded total |
| GET `/api/businesses/:id/customers` | owner, manager, cashier, salesperson | query: search?, status?, page? (totals for owner and manager only) |
| POST `/api/businesses/:id/customers` | owner, manager, cashier, salesperson | name, phone?, email?, notes? |
| GET `/api/businesses/:id/customers/:customerId` | owner, manager, cashier, salesperson | |
| PUT `/api/businesses/:id/customers/:customerId` | owner, manager | as create |
| PATCH `/api/businesses/:id/customers/:customerId/status` | owner, manager | status: active or inactive |
| GET `/api/businesses/:id/customers/:customerId/sales` | owner, manager | query: page? |
| GET `/api/businesses/:id/inventory/summary` | owner, manager, inventory manager | tracked products, low, out, value at cost |
| GET `/api/businesses/:id/inventory/movements` | owner, manager, inventory manager | query: itemId?, type?, page? |
| POST `/api/businesses/:id/inventory/adjustments` | owner, manager, inventory manager | itemId, direction (in or out), quantity, reason |
| GET `/api/businesses/:id/reports` | owner, manager | query: from?, to? (YYYY-MM-DD, at most 366 days; default this month so far) |
| GET `/api/businesses/:id/reports/export/sales.csv` | owner, manager | query: from?, to? |
| GET `/api/businesses/:id/reports/export/expenses.csv` | owner, manager | query: from?, to? |
| GET `/api/businesses/:id/reports/export/stock.csv` | owner, manager | |
| GET `/api/businesses/:id/ai/status` | owner, manager | `{ enabled }` |
| POST `/api/businesses/:id/ai/ask` | owner, manager | question (3 to 500 characters), from?, to? |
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
Stock quantity is set when a product is created. Every later change is a stock movement (a sale, or an adjustment with a reason).

Sales notes: the browser sends only item ids and quantities; prices, totals and stock are decided by the
server. Repeating a request with the same `idempotencyKey` returns the first sale (200 instead of 201).
Out-of-stock returns 409. There is no delete or edit for sales or expenses; expenses are reversed.
Date filters use the business time zone. Sale cost prices (`unitCost`) are shown to owners and managers only.

Customers notes: customers are deactivated, never deleted. A phone number is unique inside one business.
Cashiers and salespeople can find and add customers but do not receive spending totals or purchase history.
A sale may name a customer of the same business only; another business's customer id is refused with 400.

Inventory notes: a stock change locks the item row, refuses to go below zero (409), needs a reason, and is
saved together with its `inventory_movements` row. Services never have stock. These routes return 409
when the business has stock tracking switched off.

Reports notes: figures use completed sales only and recorded (not reversed) expenses. `revenue` is money
taken after discounts. `grossProfit` = revenue - `costOfGoodsSold` (costs as they were when each sale was made).
`operatingProfitEstimate` = `grossProfit` - `expenses`; it can be negative and is an estimate, not an accounting
statement. `productsWithoutCost` counts sold products that have no purchase cost (counted as 0). Days follow the
business time zone, both ends included. CSV files start with a byte-order mark so Excel reads them correctly, and
any text cell that starts with `=`, `+`, `-` or `@` gets a leading apostrophe so it cannot run as a formula.
At most 50,000 rows per file.

AI notes: `ask` sends the provider only this business's totals, top items, payment mix, expense categories, low stock
and daily trend for the period. It never sends customers, staff, emails or other businesses' data. Item names are
passed as data, not instructions. If AI is not configured the answer is 503; if the provider fails or times out (25 s)
the answer is 502 with a friendly message and nothing else breaks. At most 30 questions per person per hour (429).
