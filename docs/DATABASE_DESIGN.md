# Database (Phases 1 and 2)

| Table | Purpose |
|---|---|
| `users` | Accounts. Only a bcrypt hash of the password is stored. |
| `platform_admins` | Which users administer BiasharaOS. Filled only by `npm run admin:create`. |
| `businesses` | Business profile, category, currency and status. |
| `business_memberships` | Which user belongs to which business, and their role. |
| `business_settings` | What the business sells, inventory on or off, time zone. |
| `business_modules` | Modules switched on for each business. |
| `item_categories` | A business's own categories for its products and services. |
| `items` | Products and services. Prices are `DECIMAL(12,2)` with a non-negative check. |
| `sales`, `sale_items` | A sale and its lines. Lines keep the name, price and cost at the time of sale. |
| `inventory_movements` | Every stock change (opening balance, sales; adjustments come in Phase 5). |
| `expenses` | Expenses. Reversed, never deleted. |
| `business_categories` | Categories and their defaults. Hidden, never deleted. |
| `audit_logs` | Business registrations and administrator actions. |
| `schema_migrations` | Which migration files have run. |

## Rules

- One statement per migration file. Never edit a file that has run; add a new one.
- Every business-owned table carries `business_id`. From Phase 3, child tables will also use
  composite foreign keys such as `(business_id, item_id)`, so a record cannot point at another
  business's data.
- Money will use `DECIMAL(12,2)`. Timestamps are UTC; reports will convert to the business time zone.
- Inventory and what a business sells are copied from its category when it is created.

## Items and isolation

`items` has a composite foreign key `(business_id, category_id)` to `item_categories (business_id, id)`,
so an item can never point at another business's category, even through a bug. `(business_id, id)` is
also unique on `items`, ready for composite keys on sales and stock tables in later phases. SKUs are
unique per business.

## Sales and stock

- `sale_items` and `inventory_movements` use composite keys `(business_id, sale_id)` and `(business_id, item_id)`.
- `CHECK` constraints enforce `total = subtotal - discount` and `line_total = unit_price * quantity`.
- A sale, its lines, the stock deduction and the movement records are saved in one transaction.
- `UNIQUE (business_id, idempotency_key)` stops a repeated submit creating a second sale.
- An item with no recorded cost is stored with cost 0, so gross profit can look higher than it really is
  until costs are filled in.
- `customer_id` on sales has no foreign key yet; it is added when customers arrive (Phase 5).
- "Stock bought for resale" is not an expense category on purpose, to avoid counting it twice.
