# Security

## What is in place

- Passwords: bcrypt (cost 12). Hashes are never returned by the API.
- Sessions: signed token in an HttpOnly, SameSite=Lax cookie; `Secure` in production; 8 hours.
  Logging out or changing the password ends that user's sessions on **all** devices (`token_version`).
- Each request re-checks the account in the database.
- Business access comes from a membership row, never from an ID or role sent by the browser. "Not found" and
  "not yours" give the same 404.
- Roles are checked on the server for every route (`requireRole`). Hidden buttons in the browser are only convenience.
- Platform administrators are created only with `npm run admin:create`. They cannot read a business's transactions.
- Changes from other websites are refused by checking the `Origin` header.
- Register, login and password change are rate limited; AI questions are limited to 30 per person per hour.
- SQL values are always passed as parameters. Input is validated with Zod, rejects unknown fields (so
  `business_id` or `role` in a body is refused) and is size-limited.
- Composite foreign keys `(business_id, id)` stop a record pointing at another business's rows, even through a bug.
- Money is exact (`DECIMAL(12,2)`, whole-cent arithmetic). Sale totals and stock are decided by the server.
- Sales are saved with their stock changes in one transaction; a repeated submit cannot create a second sale.
- Sales, expenses, customers and items are never deleted. Expenses are reversed with a reason; the rest are deactivated.
- CSV export neutralises spreadsheet formulas in text cells.
- Errors shown to the browser never include stack traces or SQL.
- Helmet sets standard security headers.
- Administrator actions are recorded in `audit_logs`.

## The AI assistant

- The provider key lives only in `server/.env`. It is never sent to the browser, logged, or returned.
- The model gets a summary built by the server for the signed-in business only. It cannot run queries.
- Customer names, phone numbers, staff details and other businesses' data are never included (a test checks this).
- Item names and similar text are escaped and labelled as data, so text such as "ignore the rules" in an item name is
  not treated as an instruction. This reduces prompt-injection risk; it cannot remove it. The assistant can only
  read figures, so the worst outcome is a wrong or odd answer, never a changed record.
- Answers are shown as plain text, so they cannot inject HTML into the page.
- Treat answers as advice: they are checked against nothing but the figures sent.

## Personal data

Customer names, phones and emails are personal data. Collect only what you need, keep downloads private, and see
the Kenya Data Protection Act if you hold customer data commercially (registration with the Data Commissioner may apply).
BiasharaOS does not yet export or erase one customer's data on request; do that by hand in the database for now.

## Known limits (not done)

- No email verification and no password reset. Someone who forgets a password needs an administrator to help.
- No two-factor sign-in.
- Frontend and API must be served from the **same site** (see DEPLOYMENT.md). With the frontend and API on different
  sites (for example Vercel plus Render) the Lax cookie is not sent; that design needs a separate review.
- No sale voiding or refunds yet; reports already ignore voided sales if they are ever added.
- `npm audit` (12 Dec 2026): client 0 issues. Server 2 moderate issues, both in `minimatch` used only by `nodemon`, a development tool that is not installed in production (`npm ci --omit=dev`). Re-run before going online.
- Live M-Pesa is not connected. M-Pesa codes typed into a sale are recorded, not verified.
- The AI path was tested with the provider call replaced by a stand-in. It has not been run against a live provider.
