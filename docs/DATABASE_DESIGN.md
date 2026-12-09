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
