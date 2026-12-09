# Security (Phases 1 and 2)

- Passwords: bcrypt (cost 12). Hashes are never returned by the API.
- Sessions: signed token in an HttpOnly, SameSite=Lax cookie; `Secure` in production; 8 hours.
  Logging out ends that user's sessions on **all** devices.
- Each request re-checks the account in the database.
- Business access comes from a membership row, never from an ID or role sent by the browser.
- Changes from other websites are refused by checking the `Origin` header.
- Register and login are limited to 20 attempts (shared) per 15 minutes per address.
- SQL values are passed as parameters. Input is validated with Zod and size-limited.

- Administrator status changes and category edits are recorded in `audit_logs`.
- Administrator screens show registration details and members, never business transactions.

## Before going online (not done yet)

- If the frontend and API are on different sites (for example Vercel and Render), the Lax cookie
  will not be sent. Serve both under one site, or revisit the cookie and CSRF design.
- Behind a hosting proxy, configure Express `trust proxy` or rate limiting will see one address.
- Add email verification and password reset.
- Run `npm audit` and review the results.
