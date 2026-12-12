# Wellnex Medical Center – Implementation Progress & Audit Checklist

## Completed Stages (Verified in Workspace)

### Stage 1: Existing Project Audit & Schema Review — DONE
- Audited `server/`, `client/`, `admin/`, MongoDB schemas, API routes, controllers, validators, Angular build & SSR configurations, and environment templates.
- Resolved stale API endpoint paths and model mismatches in `admin/`, removed broken unstyled Tailwind references from `client/` and `admin/`, and switched SSR dynamic route config (`doctors/:slug`) to `RenderMode.Server`.

### Stage 2: Business Settings Restructuring & Migration — DONE
- Replaced legacy single-string `operatingHours` with 7-day structured weekday objects (`monday` through `sunday` containing `{ isOpen, startTime, endTime }`) in [Setting.ts](file:///c:/Users/akhil/OneDrive/Desktop/Wellnex%20Medical%20Center/server/src/models/Setting.ts).
- Added timezone configuration defaulting to `Asia/Kolkata`.
- Added strict Zod validation requiring `HH:mm` times and `endTime > startTime` for open days, while ignoring times on closed days ([setting.validator.ts](file:///c:/Users/akhil/OneDrive/Desktop/Wellnex%20Medical%20Center/server/src/validators/setting.validator.ts)).
- Added per-section settings endpoint (`PATCH /api/admin/settings/:section`) alongside full `PUT` and transparent read-time + standalone migration ([migrate.ts](file:///c:/Users/akhil/OneDrive/Desktop/Wellnex%20Medical%20Center/server/src/scripts/migrate.ts)).

### Stage 3: Admin Initialization & 90-Day Persistent Sessions — DONE
- Implemented env-driven, idempotent admin creation (`npm run seed:admin`) reading `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` with `bcryptjs` (salt rounds 12).
- Added MongoDB-backed `AdminSession` collection storing SHA-256 refresh token hashes, family IDs, and TTL auto-expiration ([AdminSession.ts](file:///c:/Users/akhil/OneDrive/Desktop/Wellnex%20Medical%20Center/server/src/models/AdminSession.ts)).
- Configured short-lived 15-minute access JWT + 90-day rotating HTTP-only cookies (`wellnex_access_token`, `wellnex_refresh_token`), theft/reuse family revocation, logout revocation, profile & password update endpoints ([auth.controller.ts](file:///c:/Users/akhil/OneDrive/Desktop/Wellnex%20Medical%20Center/server/src/controllers/auth.controller.ts)).
- Removed all `localStorage` token storage in Admin Angular; added `provideAppInitializer` session restoration and transparent 401 refresh rotation in [auth.interceptor.ts](file:///c:/Users/akhil/OneDrive/Desktop/Wellnex%20Medical%20Center/admin/src/app/interceptors/auth.interceptor.ts).

### Stage 4: Website Settings Admin Page — DONE
- Built tabbed `WebsiteSettingsComponent` (`Business Info`, `Operating Hours`, `About Section`, `Social Links`) with dirty-state warning (`beforeunload` + `unsavedChangesGuard`), loading indicators, toast notifications, and shared settings state ([website-settings.component.ts](file:///c:/Users/akhil/OneDrive/Desktop/Wellnex%20Medical%20Center/admin/src/app/pages/website-settings/website-settings.component.ts)).

### Stage 5: Cloudinary Signed Uploads — DONE
- Backend `CloudinaryService` & `MediaController` validate credentials and return structured `503 CLOUDINARY_NOT_CONFIGURED` errors if missing instead of silently failing ([cloudinary.service.ts](file:///c:/Users/akhil/OneDrive/Desktop/Wellnex%20Medical%20Center/server/src/services/cloudinary.service.ts)).
- Created reusable `ImageUploadComponent` supporting JPG/JPEG/PNG/WebP validation (5 MB max), local preview before upload, single-image replace/delete, and multi-image gallery upload + reorder (`About` images) ([image-upload.component.ts](file:///c:/Users/akhil/OneDrive/Desktop/Wellnex%20Medical%20Center/admin/src/app/shared/image-upload/image-upload.component.ts)).

### Stage 6 & 7: Doctor Management, Weekly Schedule & Live Availability — DONE
- Upgraded `Doctor` schema with per-day `consultationSchedule` (`monday`..`sunday`: `{ isAvailable, startTime, endTime }`) and schedule validation.
- Built `DoctorFormComponent` with 6 quick schedule presets (`Every Day`, `Mon–Wed`, `Mon–Fri`, `Mon–Sat`, `Sat & Sun`, `Custom Days`) and per-day time controls ([doctor-form.component.ts](file:///c:/Users/akhil/OneDrive/Desktop/Wellnex%20Medical%20Center/admin/src/app/pages/doctor-form/doctor-form.component.ts)).
- Preserved date-range `DoctorAvailability` (`AVAILABLE`, `ON_LEAVE`, `HALF_DAY` Morning/Afternoon/Custom, `UNAVAILABLE`) in `Asia/Kolkata` timezone with overlap prevention and dynamic public rendering.

### Stage 8 & 9: Services Module & Lab Packages Upgrade — DONE
- Created complete `Service` Mongoose model, Zod validator, CRUD + publish-toggle controller, routes (`/api/services`, `/api/admin/services`), Admin CRUD page, and Homepage "Our Services" grid.
- Upgraded `LabPackage` model to numeric `price`, optional `offerPrice`, computed discount %, min-1 test validation, multi-test builder in Admin, and pricing hierarchy + discount badge on public pages.

### Stage 10, 11 & 12: UI Redesign, Contact Fix, Page Removal & Component Split — DONE
- Preserved `#075B40`, `#D9F0E4`, `#FFFFFF`, `#173D30` palette across both public site and admin portal.
- Completely rebuilt `ContactComponent` with responsive CSS grid (zero Tailwind dependency, zero horizontal overflow), 7-day operating hours table, configured social links, and interactive Google Maps embed without any enquiry form.
- Removed standalone `/laboratory`, `/pharmacy`, and `/facilities` public routes, components, nav links, and sitemap entries.
- Separated all major Angular components into standalone `.component.ts`, `.component.html`, `.component.scss` files with reusable UI components (`availability-badge`, `loading-state`, `empty-state`, `image-upload`, `toast-container`, `confirm-dialog`).

### Stage 13 & 14: Seed Scripts, Environment Templates, Docker & Docs — DONE
- Created idempotent CLI seed scripts (`seed`, `seed:admin`, `seed:settings`, `seed:services`, `seed:doctors`, `seed:packages`, `seed:reels`) refusing demo data in `NODE_ENV=production`.
- Added `.env.example` at root, `server/`, `client/`, and `admin/`.
- Added Dockerfiles for `server/`, `client/`, `admin/`, Nginx configs (`nginx/nginx.conf`, `nginx/nginx.ssl.conf`), `docker-compose.yml` (with service health checks), and `docker-compose.prod.yml`.

## Remaining Environment-Specific Manual Tasks (Requires User / Hosting Environment)
1. Configure real MongoDB connection string & JWT secrets in `.env` / `server/.env`.
2. Add real Cloudinary API keys (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) to enable image uploads.
3. Add GA4 Measurement ID (`gaMeasurementId`) in `client/src/environments/environment.prod.ts` when deploying live analytics.
4. Run `docker compose build && docker compose up -d` on target AWS EC2 host and obtain Let's Encrypt TLS certificates for `nginx/nginx.ssl.conf`.
