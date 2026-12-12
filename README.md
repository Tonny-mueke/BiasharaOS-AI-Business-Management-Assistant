# BiasharaOS

A business management system for small and medium businesses, starting with Kenya.

## Status

| Part | State |
|---|---|
| Registration, login, business API, tenant checks | Written (Phase 1) |
| Public pages, sign-up, onboarding, owner screens, platform admin | Written (Phase 2) |
| Products and services | Written (Phase 3) |
| Sales, receipts, expenses | Written (Phase 4) |
| Customers, inventory screens, stock changes with reasons | Written (Phase 5) |
| Reports, charts, CSV export, optional AI assistant | Written (Phase 6) |
| Security review, docs, deployment guide, final report | Written (Phase 7) |

"Written" becomes "working" only after `npm test` passes on your computer.

## You need

- Node.js 22.12 or newer (or 24)
- MySQL 8

## Setup on Windows

### 1. Check Node (PowerShell)

```powershell
node -v
```

You should see `v22.12.0` or higher. If it is lower, install the current LTS from nodejs.org.

### 2. Create the databases (MySQL Command Line Client)

Open **MySQL Command Line Client** and enter your root password. First look at what exists:

```sql
SHOW DATABASES LIKE 'biasharaos%';
```

If `biasharaos` is already listed and holds tables you care about, stop and ask before going on.
Otherwise run these, replacing `ChooseAStrongPassword` with your own:

```sql
CREATE DATABASE IF NOT EXISTS biasharaos CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS biasharaos_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'biashara_app'@'localhost' IDENTIFIED BY 'ChooseAStrongPassword';
GRANT ALL PRIVILEGES ON biasharaos.* TO 'biashara_app'@'localhost';
GRANT ALL PRIVILEGES ON biasharaos_test.* TO 'biashara_app'@'localhost';
```

Each should answer `Query OK`. The app gets its own MySQL user so it never needs your root password.
`biasharaos_test` is erased by the tests, so never keep real data in it.

### 3. Configure the server (PowerShell)

```powershell
cd D:\Projects\BiasharaOS\server
npm install
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
notepad .env
```

In Notepad set `DB_PASSWORD` (keep the quotes) to the password you chose, and `JWT_SECRET`
to the long value the previous command printed. Save and close. Never share or commit this file.

### 4. Create the tables (PowerShell, in `server`)

```powershell
npm run migrate
```

Expected: nineteen `Applied ...` lines on a new database (two if you already ran Phase 4).

- `ER_ACCESS_DENIED_ERROR`: the user or password in `.env` is wrong.
- `ECONNREFUSED`: MySQL is not running. Start the MySQL80 service in the Windows **Services** app.
- `ER_TABLE_EXISTS_ERROR`: the database already has a table with that name. Nothing was overwritten. Ask before deleting anything.

### 5. Run the tests (PowerShell, in `server`)

```powershell
npm test
```

If PowerShell says running scripts is disabled, type `npm.cmd` instead of `npm`.
Every test should pass. If one fails, copy the whole output and ask for help.

### 6. Create the platform administrator (PowerShell, in `server`)

```powershell
npm run admin:create
```

### 7. Start the app (two PowerShell windows)

Window 1:

```powershell
cd D:\Projects\BiasharaOS\server
npm run dev
```

Window 2:

```powershell
cd D:\Projects\BiasharaOS\client
npm install
npm run dev
```

Open <http://localhost:5173> (use `localhost`, not `127.0.0.1`). You should see the home page.
Administrators sign in at <http://localhost:5173/admin/login>. Press `Ctrl+C` in each window to stop.

## Optional: AI assistant

Leave `AI_PROVIDER` empty in `server/.env` and the assistant simply stays off. To switch it on see `docs/DEPLOYMENT.md`.

## Packages added in Phase 2 (PowerShell, in `client`)

```powershell
npm install react-router@7 lucide-react recharts
npm install -D tailwindcss @tailwindcss/vite
```

## More

- [API](docs/API_DOCUMENTATION.md)
- [Database](docs/DATABASE_DESIGN.md)
- [Security](docs/SECURITY.md)
- [Deployment guide](docs/DEPLOYMENT.md)
- [User guide](docs/USER_GUIDE.md)
- [Testing](docs/TESTING.md)
- [Final report](docs/FINAL_REPORT.md)
