# IT Ops & App Hub

Internal IT operations platform for managing squad-scoped application dossiers, multi-PIC daily operational activities, Team Lead approvals (including auditable Self-Approval), and weekly rollups for Department Head review.

## Security & Hygiene Policy (No Secrets in Notes)

- **Never paste database passwords, API tokens, private keys, or credentials** into application summaries, key-value blocks, Markdown notes, incident notes, or activity logs.
- **Link-only external references:** No binary/file/image upload endpoints exist. Architecture diagrams, SharePoint folders, runbooks, and tickets are referenced exclusively via validated `http://` or `https://` Link Cards.
- **Local authentication & strict squad isolation:** Accounts use `bcryptjs` password hashes and DB-backed `HttpOnly` SHA-256 session tokens (`SameSite=Lax`, `Secure` when `COOKIE_SECURE="true"`). Non-Admin accounts are strictly scoped to their assigned `squadId` on every server endpoint.
- **WIB (`Asia/Jakarta`, UTC+7) time normalization:** Activity dates and ISO-8601 week keys (`YYYY-Www`, Monday–Sunday) are computed deterministically in `Asia/Jakarta`.

---

## 1. Local Development Setup

### Prerequisites
- Node.js `20.x` or `22.x`
- PostgreSQL `15+`

### Steps

1. Install dependencies from the lockfile:
   ```bash
   npm ci
   ```
2. Copy `.env.example` to `.env` and configure `DATABASE_URL`, `SEED_ADMIN_PASSWORD`, and `SEED_DEMO_PASSWORD`:
   ```bash
   cp .env.example .env
   ```
3. Generate the Prisma client and apply PostgreSQL migrations:
   ```bash
   npx prisma generate
   npx prisma migrate deploy
   ```
4. Seed the idempotent demo organization, users, applications, and sample workflow records (reads passwords strictly from `.env`):
   ```bash
   npx prisma db seed
   ```
5. Start the development server:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000/login` (health endpoint: `GET http://localhost:3000/api/health`).

---

## 2. Seeded Demo Accounts

Passwords are **not** hardcoded in source code. When `npx prisma db seed` runs:
- The `ADMIN` account uses `SEED_ADMIN_PASSWORD` from `.env`.
- All `TEAM_LEAD` and `OFFICER` accounts use `SEED_DEMO_PASSWORD` from `.env`.

| Username | Display Name | Role | Squad | Department Unit |
| :--- | :--- | :--- | :--- | :--- |
| `suhendra` | Pak Suhendra | `ADMIN` | All Squads | Department Head |
| `yan` | Yan Achsri | `TEAM_LEAD` | `SQ-YAN` | `EIAS` - Enterprise & Internal Application System |
| `irza` | Irza | `OFFICER` | `SQ-YAN` | `EIAS` - Enterprise & Internal Application System |
| `fajar` | Fajar | `TEAM_LEAD` | `SQ-FAJAR` | `BCOS` - Branch & Central Operations System |
| `diki` | Diki | `OFFICER` | `SQ-FAJAR` | `BCOS` - Branch & Central Operations System |
| `tato` | Tato | `TEAM_LEAD` | `SQ-TATO` | `BCOS` - Branch & Central Operations System |
| `nisa` | Nisa | `OFFICER` | `SQ-TATO` | `BCOS` - Branch & Central Operations System |
| `faiq` | Faiq | `TEAM_LEAD` | `SQ-FAIQ` | `RAS` - Robotic Automation System |
| `andhini` | Andhini | `OFFICER` | `SQ-FAIQ` | `RAS` - Robotic Automation System |

---

## 3. Verification & Automated Smoke Test

Static checks and standalone production build:

```bash
npx tsc --noEmit
npm run lint
npm run build
```

Run the automated HTTP RBAC, squad-isolation, URL-safety, TL self-approve, and weekly rollup deduplication smoke test against a running server (cleans up its temporary `[SMOKE]` records automatically):

```bash
BASE_URL="http://127.0.0.1:3000" node --env-file=.env ./node_modules/tsx/dist/cli.mjs scripts/smoke-test.ts
```

---

## 4. Production Linux Deployment (`systemd` + NGINX)

`next.config.ts` is configured with `output: "standalone"`.

1. **Build the release bundle:**
   ```bash
   npm ci
   npx prisma generate
   npm run build
   ```
2. **Assemble the standalone directory (`/opt/it-ops-app-hub`):**
   ```bash
   sudo mkdir -p /opt/it-ops-app-hub/.next
   sudo cp -r .next/standalone/* /opt/it-ops-app-hub/
   sudo cp -r .next/standalone/.next/* /opt/it-ops-app-hub/.next/
   sudo cp -r .next/static /opt/it-ops-app-hub/.next/static
   # If a public/ directory is added later, also copy: sudo cp -r public /opt/it-ops-app-hub/public
   ```
3. **Configure environment & database migrations:**
   - Place `/opt/it-ops-app-hub/.env` (`chmod 600`, owned by non-root `itops:itops`) with production `DATABASE_URL`, `APP_URL="https://ops-hub.example.internal"`, and `COOKIE_SECURE="true"`.
   - Apply schema migrations before starting the service:
     ```bash
     npx prisma migrate deploy
     ```
4. **Enable `systemd` unit:**
   ```bash
   sudo useradd --system --no-create-home --shell /usr/sbin/nologin itops || true
   sudo chown -R itops:itops /opt/it-ops-app-hub
   sudo cp deploy/it-ops-app-hub.service /etc/systemd/system/it-ops-app-hub.service
   sudo systemctl daemon-reload
   sudo systemctl enable --now it-ops-app-hub
   curl -fsS http://127.0.0.1:3000/api/health
   ```
5. **Configure NGINX reverse proxy (HTTPS, Gzip & Static Asset Caching):**
   - Copy `deploy/nginx.conf.example` to `/etc/nginx/sites-available/it-ops-app-hub.conf`, set your internal `server_name` and TLS certificate paths, test with `sudo nginx -t`, and reload NGINX (`sudo systemctl reload nginx`).
   - `deploy/nginx.conf.example` enables `gzip on` for JSON/JS/CSS/HTML payloads and serves `/_next/static/` with `Cache-Control: public, max-age=31536000, immutable` so hashed static bundles stay cached across navigations.

---

## 5. Session Table Housekeeping & PostgreSQL Backup / Restore

### Session Housekeeping
Expired sessions are pruned opportunistically during login (`createSession`). For low-login periods or scheduled maintenance (e.g., weekly `cron` / `systemd` timer), run:

```bash
psql "$DATABASE_URL" -c 'DELETE FROM "Session" WHERE "expiresAt" <= NOW();'
```

### Create a compressed custom-format backup
```bash
pg_dump --format=custom --no-owner --no-acl "$DATABASE_URL" -f "opscore_$(date +%Y%m%d_%H%M).dump"
```

### Restore into a target database
```bash
pg_restore --clean --if-exists --no-owner --no-acl --dbname="$DATABASE_URL" opscore_YYYYMMDD_HHMM.dump
```
