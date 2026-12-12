# Wellnex Medical Center – Implementation Report

## Overview
This report documents all UI improvements, structural bug fixes, schema updates, server-side pagination endpoints, and test verifications completed in the existing **Wellnex Medical Center** (`server/`, `admin/`, `client/`) full-stack workspace.

---

## 1. Public Website Fixed Navbar (`client/`)
- **Issue Identified:** The public website navigation bar used `position: sticky`, which depended on scroll ancestor containment, and lacked dynamic fixed-height spacing on the main content container.
- **Root Cause:** `.site-header` in `header.component.scss` was `position: sticky` without measured header chrome offset on `<main>` or `scroll-padding-top`.
- **Files Modified:**
  - `client/src/app/components/header/header.component.ts`
  - `client/src/app/components/header/header.component.html`
  - `client/src/app/components/header/header.component.scss`
  - `client/src/app/app.html`
  - `client/src/app/app.scss`
  - `client/src/styles.scss`
- **Changes Implemented:**
  - Converted `.site-header` to `position: fixed; top: 0; left: 0; right: 0; width: 100%; z-index: 1000;`.
  - Wrapped the persistent top bar + navigation bar in `#headerChrome` and added a browser-guarded `ResizeObserver` in `HeaderComponent` that dynamically updates CSS custom property `--header-height` (default `108px`), preventing layout jumps when the mobile drawer opens.
  - Added `padding-top: var(--header-height, 108px)` on `.public-main` and `scroll-padding-top: var(--header-height, 108px)` on `html` so page content and anchor targets are never obscured.
  - Added `Escape` key closing and viewport-bounded scrolling (`max-height: calc(100dvh - var(--header-height, 108px))`) to `.mobile-drawer`.

---

## 2. Admin Sidebar Scrollbar Removal (`admin/`)
- **Issue Identified:** Desktop/laptop Admin portal displayed a visible OS vertical scrollbar along `.sidebar-nav`.
- **Root Cause:** `.sidebar-nav` used `overflow-y: auto` without cross-browser scrollbar-hiding rules.
- **Files Modified:**
  - `admin/src/app/components/layout/layout.component.scss`
- **Changes Implemented:**
  - Preserved independent vertical scrolling (`overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; -webkit-overflow-scrolling: touch;`) while hiding visible scrollbars via `scrollbar-width: none`, `-ms-overflow-style: none`, and `::-webkit-scrollbar { display: none; width: 0; height: 0; }`.
  - Kept `.workspace-content` scrolling independent and mobile drawer responsiveness intact.

---

## 3. Instagram Reels Improvements & Visible Mute/Unmute Controls (`client/`, `server/`)
- **Issues Identified:**
  1. Multiple reel `<video>` elements with unconditional `autoplay` could play and download simultaneously.
  2. Cross-origin `<iframe>` embeds flickered/reloaded when homepage timers (`BusinessHoursService` 30s clock tick / `DoctorAvailabilityService` 60s poll) triggered change detection, because `getEmbedUrl()` returned a new `SafeResourceUrl` object every pass and `*ngFor` lacked `track`.
  3. Duplicate `/api/doctors` calls occurred between `DoctorAvailabilityService` constructor and `HomeComponent.ngOnInit()`.
  4. Visible circular mute/unmute UI control was hidden while `isLoadingMedia()` was true and lacked explicit `volume-x` / `volume-2` circular icon styling synchronized with actual `video.muted` across reel switches.
- **Root Cause:** Unmemoized sanitizer references, missing `OnPush` card isolation, unconditional `<video autoplay>`, no centralized playback registry or `IntersectionObserver`, and loading-gated button visibility.
- **Files Modified:**
  - `client/src/app/services/instagram.service.ts`
  - `client/src/app/services/doctor-availability.service.ts`
  - `client/src/app/shared/reel-card/reel-card.component.ts` (new, `ChangeDetectionStrategy.OnPush`)
  - `client/src/app/shared/reel-card/reel-card.component.html` (new)
  - `client/src/app/shared/reel-card/reel-card.component.scss` (new)
  - `client/src/app/pages/home/home.component.ts`
  - `client/src/app/pages/home/home.component.html`
  - `client/src/app/pages/home/home.component.scss`
- **Changes Implemented:**
  - Built centralized single-active playback management in `InstagramService` (`registerVideo`, `unregisterVideo`, `requestPlay`, `pauseReel`, `pauseAll`, `pauseFromViewport`, `setSectionInViewport`, `reportVisibility`, `onElementPlay`, `onElementPause`, `syncMutedFromElement`): starting any reel via user interaction or autoplay pauses every other registered video immediately, and monotonic `playGeneration` + `cancelledPlayIds` guards reject stale async `play()` resolutions/events during rapid scrolling.
  - Added per-card `IntersectionObserver` (`threshold: [0.1, 0.45]`) in `ReelCardComponent` AND a section-level `IntersectionObserver` (`#reelsSection`, `threshold: 0.05`) in `HomeComponent` to pause out-of-viewport cards and pause playback immediately when scrolling away from the reels section, with full cleanup in `ngOnDestroy()` / `visibilitychange`.
  - Added circular (`40px x 40px`) semi-transparent mute/unmute speaker button (`bottom-right` corner, `z-index: 12`) rendered immediately for every video reel (`!hasLoadError()`), displaying Volume X when muted and Volume 2 when unmuted, directly driving and syncing via `(volumechange)` with `video.muted`, stopping event propagation, and handling autoplay blocks cleanly.
  - Replaced `autoplay` with `preload="metadata"` to avoid simultaneous video downloads, added loading spinner + failed-load retry overlay, and enforced consistent `aspect-ratio: 9 / 14` (max height `430px`).
  - Memoized `SafeResourceUrl` inside `InstagramService`, used `@for (reel of reels(); track reel._id)`, deduplicated `loadOnce()` requests with `shareReplay(1)`, added change-diff checking in `refreshReels()`, and removed duplicate initial `DoctorAvailabilityService` requests on Homepage. (Official cross-origin Instagram iframe embeds retain honest player-hint text without scraping or bypassing Instagram policies.)

---

## 4. Complete Removal of `displayOrder` Field (`server/`, `admin/`, `client/`)
- **Issue Identified:** Manual `displayOrder` fields, form inputs, table columns, validators, and DB sorting remained in Doctors, Services, Laboratory Packages, Instagram Reels, and Facilities.
- **Root Cause:** Legacy ordering fields across schemas, DTO validators, seed data, and admin forms.
- **Database & Schema Changes:**
  - Removed `displayOrder` from Mongoose interfaces, schemas, and indexes in:
    - `server/src/models/Doctor.ts` (indexed `{ isPublished: 1, name: 1 }` and `{ isPublished: 1, createdAt: -1 }`)
    - `server/src/models/Service.ts` (indexed `{ isPublished: 1, createdAt: -1 }`)
    - `server/src/models/LabPackage.ts` (indexed `{ isPublished: 1, createdAt: -1 }`)
    - `server/src/models/InstagramReel.ts` (indexed `{ isPublished: 1, createdAt: -1 }`)
    - `server/src/models/Facility.ts` (indexed `{ isPublished: 1, createdAt: -1 }`)
  - Preserved all existing MongoDB documents safely without deleting or resetting data; queries project `.select('-displayOrder')` and Zod validators omit `displayOrder`.
- **Other Files Modified:**
  - `server/src/validators/doctor.validator.ts`, `service.validator.ts`, `labPackage.validator.ts`, `instagram.validator.ts`, `facility.validator.ts`
  - `server/src/controllers/doctor.controller.ts`, `service.controller.ts`, `labPackage.controller.ts`, `instagram.controller.ts`, `facility.controller.ts`
  - `server/src/services/seed.service.ts`
  - `admin/src/app/models/models.ts`, `client/src/app/models/models.ts`
  - `admin/src/app/pages/doctor-form/*`, `doctors/*`, `services/*`, `lab-packages/*`, `reels/*`
- **Default Ordering Strategy:** Deterministic tie-broken sorting (`{ name: 1, _id: 1 }` for Public Doctors, `{ createdAt: 1, _id: 1 }` for Public Services, `{ createdAt: -1, _id: -1 }` for Lab Packages, Reels, and Admin listings).

---

## 5. Server-Side Pagination (12 per Page) (`server/`, `admin/`, `client/`)
- **API Changes:**
  - Added `server/src/utils/pagination.ts` (`parsePaginationQuery`, `buildPaginationMeta`, `escapeRegex`).
  - Added validated `page` and `limit` (default `12`, rejects non-positive/non-integer values with `400 Bad Request`, clamps pages beyond `totalPages` to avoid orphaned empty pages after deletions) on:
    - `GET /api/doctors?page=1&limit=12&search=...&specialization=...` (+ `filters.specializations` distinct published specialties)
    - `GET /api/admin/doctors?page=1&limit=12&search=...&isPublished=...`
    - `GET /api/services?page=1&limit=12&search=...`
    - `GET /api/admin/services?page=1&limit=12&search=...&isPublished=...`
    - `GET /api/lab-packages?page=1&limit=12&search=...`
    - `GET /api/admin/lab-packages?page=1&limit=12&search=...&isPublished=...`
  - Consistent response metadata: `pagination: { currentPage, limit, totalItems, totalPages, hasNextPage, hasPreviousPage }`.
- **Frontend Files Modified:**
  - Created reusable `PaginationComponent` in both `admin/src/app/shared/pagination/*` and `client/src/app/shared/pagination/*` (`Previous`, smart page numbers with ellipsis, `Next`, active state highlight, disabled boundary states, and `Showing X–Y of Z` summary).
  - Updated `AdminApiService`, Admin `DoctorsComponent`, `ServicesComponent`, `LabPackagesComponent`, and `AvailabilityComponent` (`limit: 100` for full doctor dropdown). Search/status filters debounce and reset cleanly to page `1`; create/update/publish/delete update pagination and counts accurately.
  - Updated `ApiService`, Public `DoctorsComponent` (with `ActivatedRoute` query sync + 60s IST badge refresh of current page), Public `LabPackagesComponent` (with search + URL query sync), and Public `HomeComponent` Services section (`?servicesPage=` query sync).

---

## 6. Verification Results

- **Backend (`server/`):** `npm run build && npm test` -> Exit code **0**, **15/15 tests passing** across 4 suites (`Schedule & Migration Helpers`: 4 pass, `Cookie Parsing & Zod Validators`: 6 pass, `Dynamic Doctor Availability & IST Time Rules`: 2 pass, `Pagination & Display Order Removal`: 3 pass including Zod schema `displayOrder` stripping, query param validation/clamping, and controller pagination mocks).
- **Admin (`admin/`):** `npm run build` -> Exit code **0**; `npm test -- --watch=false` -> Exit code **0**, **3/3 Vitest tests passing** (`ChangePasswordComponent` toggles/validation + Admin `PaginationComponent` `Showing 1–12 of 35` output).
- **Public Client SSR (`client/`):** `npm run build` (Browser + Server SSR bundles) -> Exit code **0**; `npm test -- --watch=false` -> Exit code **0**, **9/9 Vitest tests passing** (`App` shell, `computeBusinessStatus`, `isValidGoogleMapsEmbedUrl`, `InstagramService` mute/playback/memoization, rapid-scroll async playback exclusivity & section-leave pause, schedule formatting, `PaginationComponent`, and `ReelCardComponent` circular Volume-X / Volume-2 toggle synchronized with `video.muted`). *(Non-fatal warnings observed: `home.component.scss` stylesheet budget `5.64 kB` vs `4.00 kB` target, `@lmdb/lmdb-win32-x64` Windows Node 25 cache warning, and jsdom `HTMLMediaElement.prototype.play()` notice.)*

---

## 7. Remaining / External Verification Notes
- **Live End-to-End Runtime & Multi-Viewport Visual Check (`320px`–`1440px`):** Requires configured MongoDB connection, Cloudinary credentials, and running SSR/API containers to interactively verify live scrolled pixels and external stream playback in a real browser.
