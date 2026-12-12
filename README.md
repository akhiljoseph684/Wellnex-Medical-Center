# Wellnex Medical Center – Healthcare Website & Admin CMS

Production-ready full-stack healthcare platform for **Wellnex Medical Center** consisting of three independent applications coordinated behind Nginx / Docker Compose:

1. **Public Website (`client/`)** – Angular 21 SSR (`https://www.wellnexmedicalcenter.in`)
2. **Admin Dashboard (`admin/`)** – Angular 21 SPA (`https://admin.wellnexmedicalcenter.in`)
3. **Backend REST API (`server/`)** – Node.js, Express, TypeScript, MongoDB/Mongoose, Zod (`https://api.wellnexmedicalcenter.in`)

---

## Key Features Implemented

- **Dynamic Business Settings & 7-Day Operating Hours (`Asia/Kolkata`)**: Structured weekday schedule (`isOpen`, `startTime`, `endTime`), Business Contact Details, About section with multi-image gallery, and Social Media links (`facebook`, `instagram`, `youtube`, `linkedin`).
- **Admin Initialization & 90-Day Persistent Sessions**: Password hashing via `bcryptjs`, short-lived 15-minute access JWT + 90-day rotating HTTP-only cookies backed by MongoDB `AdminSession` records (no `localStorage` tokens), refresh reuse detection, and logout revocation.
- **Doctor Management & Weekly Consultation Schedules**: Per-day schedule builder (`Every Day`, `Mon–Wed`, `Mon–Fri`, `Mon–Sat`, `Sat & Sun`, `Custom Days`) dynamically rendered on public doctor cards and profile pages.
- **Live Doctor Availability Overrides**: Date/date-range overrides (`Available`, `On Leave`, `Half Day – Morning/Afternoon/Custom`, `Unavailable`) evaluated in `Asia/Kolkata` without overwriting regular weekly schedules.
- **Medical Services Management**: Dedicated backend module (`OP Consultation`, `Pharmacy`, `Laboratory`, `ECG`, `Observation Beds`, `Procedure Room`, `Clinical Pharmacist Service`, `Drug Information Service`) rendered cleanly on the homepage.
- **Laboratory Health Packages**: Original price, optional offer price, automatic discount percentage calculation, included tests builder, and pre-filled WhatsApp enquiry actions.
- **Cloudinary Signed Uploads**: Reusable Angular file upload component supporting JPG/JPEG/PNG/WebP preview, 5 MB limit validation, signature generation on the backend, and explicit missing-credential warnings.
- **Instagram Reels & Direct WhatsApp / Phone Integration**: Official Instagram reel embed/fallback cards on the homepage and dynamic `wa.me` / `tel:` links across header, doctor profiles, packages, contact page, and floating buttons (no booking or enquiry forms).
- **SEO & Analytics**: Dynamic `/sitemap.xml`, `/robots.txt`, OpenGraph/Twitter/canonical tags, JSON-LD `MedicalClinic` / `Physician` schema, and Google Analytics 4 route + CTA event tracking.

---

## Environment Configuration

Copy the `.env.example` files and fill in your credentials before running:

- Root (Docker Compose): `.env.example` &rarr; `.env`
- Backend API: `server/.env.example` &rarr; `server/.env`
- Public Website: `client/.env.example` (set `client/src/environments/environment*.ts`)
- Admin Dashboard: `admin/.env.example` (set `admin/src/environments/environment*.ts`)

| Variable | Description |
|---|---|
| `MONGODB_URI` | MongoDB connection URI (`mongodb://127.0.0.1:27017/wellnex_medical_center` locally, `mongodb://mongodb:27017/...` in Docker) |
| `JWT_ACCESS_SECRET` | Secret key signing 15m access tokens |
| `JWT_REFRESH_SECRET` | Secret key signing 90d rotating refresh tokens |
| `SESSION_DURATION_DAYS` | Admin refresh session lifetime (default `90`) |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Initial superadmin credentials used by `npm run seed:admin` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary credentials for signed admin file uploads |
| `CLIENT_URL`, `ADMIN_URL`, `API_URL` | Subdomain URLs for CORS, SEO sitemap, and cookie domain resolution |
| `COOKIE_DOMAIN` | Optional shared domain in production (e.g. `.wellnexmedicalcenter.in`) |
| `BUSINESS_TIMEZONE` / `TZ` | `Asia/Kolkata` |

---

## Local Development Setup

### 1. Database & Backend API (`server/`)

```bash
cd server
npm install
# Create server/.env from server/.env.example and set MONGODB_URI, JWT secrets, and ADMIN_* variables

# Run database schema migrations (safe & idempotent for existing databases)
npm run migrate

# Initialize first administrator account
npm run seed:admin

# Seed development/demonstration data (blocked automatically if NODE_ENV=production)
npm run seed
# Or seed individual modules:
# npm run seed:settings
# npm run seed:services
# npm run seed:doctors
# npm run seed:packages
# npm run seed:reels

npm run dev
```

API server listens on `http://localhost:5000` (`GET /api/health`).

### 2. Admin Dashboard (`admin/`)

```bash
cd admin
npm install
npm start -- --port 4201
```

Open `http://localhost:4201` and sign in using the `ADMIN_EMAIL` and `ADMIN_PASSWORD` initialized via `npm run seed:admin`.

### 3. Public Website (`client/`)

```bash
cd client
npm install
npm start -- --port 4200
```

Open `http://localhost:4200`.

---

## Build & Test Commands

```bash
# Backend TypeScript compilation & unit tests
cd server && npm run build && npm test

# Admin SPA production build & Vitest unit tests
cd admin && npm run build && npm test -- --watch=false

# Public Website Angular SSR production build & Vitest unit tests
cd client && npm run build && npm test -- --watch=false
```

---

## Production Docker & AWS EC2 Deployment

1. Copy `.env.example` to `.env` in the repository root and fill in production `JWT_*`, `ADMIN_*`, `CLOUDINARY_*`, and `https://...` domains.
2. Start all services behind Nginx:
   ```bash
   docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
   ```
3. Initialize your first admin and base settings inside the running backend container:
   ```bash
   docker exec -it wellnex-server node dist/scripts/seed.js admin
   docker exec -it wellnex-server node dist/scripts/seed.js settings
   docker exec -it wellnex-server node dist/scripts/seed.js services
   ```
4. For HTTPS via Let's Encrypt SSL on EC2, issue certificates against `/var/www/certbot` via Certbot and switch the Nginx mount to `nginx/nginx.ssl.conf`.
