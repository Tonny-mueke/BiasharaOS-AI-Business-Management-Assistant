# Testing

## Automated (PowerShell, in `server`)

```powershell
npm test
```

132 tests: 51 unit tests (validation, money, dates, CSV, AI adapter) and 81 integration tests against `biasharaos_test`
(authentication, tenant isolation with two businesses, admin, items, sales, expenses, customers, inventory, reports, AI).
The database name must end in `_test`; the tests refuse to run otherwise, and they erase it.

## Manual browser checklist

1. Register, create a retail business, open Overview.
2. Add a product with cost, price, quantity 10, reorder level 2. Add a service.
3. Customers: add one. Sales, New sale: sell 3 of the product to that customer. Stock should show 7; open the receipt.
4. Inventory: reduce 2 with reason "Damaged"; History shows opening, sale and adjustment. Try reducing 100: refused.
5. Expenses: add rent; reverse it with a reason; the total drops but the row stays.
6. Reports: figures match what you entered; try Last 7 days; download the three CSV files and open them in Excel.
7. Customer page shows total spent and the sale.
8. AI assistant: says "not switched on" without a key. With a key, ask "Which item sold best?".
9. Register a second user and business: they must not see the first business's data.
10. Narrow the browser to phone width and click through the menu.
