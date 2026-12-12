# Database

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
| `inventory_movements` | Every stock change: opening balance, sale, stock added, stock reduced (with a reason). |
| `customers` | A business's customers. Deactivated, never deleted. Phone unique per business. |
| `expenses` | Expenses. Reversed, never deleted. |
| `business_categories` | Categories and their defaults. Hidden, never deleted. |
| `audit_logs` | Business registrations and administrator actions. |
| `schema_migrations` | Which migration files have run. |

## Rules

- One statement per migration file. Never edit a file that has run; add a new one.
- Every business-owned table carries `business_id`. From Phase 3, child tables will also use
  composite foreign keys such as `(business_id, item_id)`, so a record cannot point at another
  business's data.
- Money uses `DECIMAL(12,2)`. Timestamps are UTC; reports convert to the business time zone in the application.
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
- `sales.customer_id` has a composite foreign key `(business_id, customer_id)` to `customers (business_id, id)` (migration 019), so a sale cannot name another business's customer.
- "Stock bought for resale" is not an expense category on purpose, to avoid counting it twice.

## Customers and stock changes (Phase 5)

- `customers` has `UNIQUE (business_id, phone)`. MySQL allows several rows with no phone.
- `inventory_movements.quantity_after` records the balance after each change, so history can be checked against
  the item's current quantity. Types: `opening`, `sale`, `adjustment_in`, `adjustment_out`.
- An adjustment locks the item row (`SELECT ... FOR UPDATE`), so two people changing the same stock take turns.

## Reports (Phase 6)

Reports read existing tables and add none. Revenue is `sales.total` (after discount) for `status = 'completed'`;
cost of goods sold is the sum of `sale_items.unit_cost * quantity`, which was copied at the time of sale; expenses
are rows with `status = 'recorded'`. Voided sales and reversed expenses are therefore left out.

## Migrations

001 to 019. Run `npm run migrate` in `server`; it only applies files that have not run.
