# Deployment guide

Nothing has been deployed. This guide is for when you decide to put BiasharaOS online. Do not do it until the
checklist at the end is done.

## What you need

- A Linux server or hosting service that runs Node.js 22.12+ and MySQL 8 (for example a small VPS).
- A domain name and HTTPS certificate (Let's Encrypt is free; Caddy or Nginx can handle it).
- Backups of the database.

## Shape of the setup

Serve **one site**, for example `https://app.yourbusiness.co.ke`:

- `/` and every page: the built React files (`client/dist`), served by Nginx or Caddy.
- `/api/...`: forwarded to the Node server on `127.0.0.1:5000`.

Because the browser sees one address, the login cookie works and no CORS setup is needed.

## Steps

1. **Database (MySQL client).** Create a database and a dedicated user with a strong password, as in the README.
   Do not use `root` for the app.
2. **Copy the code** to the server (`git clone`, or upload the ZIP). Do not copy your laptop's `.env`.
3. **Configure** `server/.env` on the server:
   - `NODE_ENV=production`
   - `FRONTEND_URL=https://app.yourbusiness.co.ke` (exactly the address in the browser)
   - `DB_*` for the production database, `JWT_SECRET` = a new random 48-byte value (never reuse your laptop's)
   - `TRUST_PROXY=1` when one proxy (Nginx or Caddy) is in front, so rate limits see each visitor's address
   - Optional AI: `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` (see below)
4. **Install and migrate (shell, in `server`):** `npm ci --omit=dev`, then `npm run migrate`.
5. **Create the administrator:** `npm run admin:create`.
6. **Build the client (in `client`):** `npm ci` then `npm run build`. Upload or serve `client/dist`.
7. **Keep the API running** with a process manager such as `pm2` (`pm2 start server.js --name biasharaos`) or a systemd service, so it restarts after a crash or reboot.
8. **Proxy** `/api` to port 5000 and serve `client/dist` for everything else (with a fallback to `index.html` so page refreshes work). Example Caddyfile:

```
app.yourbusiness.co.ke {
  handle /api/* {
    reverse_proxy 127.0.0.1:5000
  }
  handle {
    root * /var/www/biasharaos/client/dist
    try_files {path} /index.html
    file_server
  }
}
```

9. **Backups:** schedule `mysqldump` daily to a place that is not the same server, and test restoring one.
10. **Updates:** back up, upload new code, `npm run migrate`, restart the API.

## The AI assistant

Leave `AI_PROVIDER` empty to run without it; nothing else changes.

- `AI_PROVIDER=anthropic`, `AI_API_KEY=<key from your Anthropic console>`, `AI_MODEL=<a model name from their docs>`
- `AI_PROVIDER=openai`, `AI_API_KEY=...`, `AI_MODEL=...` for OpenAI, or add `AI_BASE_URL=https://...` for a service with a compatible "chat completions" interface.

The server prints `AI assistant: on (...)` or `off` when it starts. Usage is billed by the provider; each person is
limited to 30 questions per hour. Keep the key out of Git and out of screenshots. Rotate it if it leaks.

## Before going online: checklist

- [ ] `npm test` passes on your computer.
- [ ] `npm audit` run in `server` and `client`, and the results reviewed.
- [ ] HTTPS works and HTTP redirects to it.
- [ ] `NODE_ENV=production`, a new `JWT_SECRET`, `TRUST_PROXY` set.
- [ ] Database user has access to the app database only.
- [ ] Backups run and a restore was tested.
- [ ] You have decided how people recover a forgotten password (not built yet).
- [ ] You have read the "Known limits" in SECURITY.md.
- [ ] Terms and privacy wording reviewed (ideally by someone who knows Kenyan data protection rules).
