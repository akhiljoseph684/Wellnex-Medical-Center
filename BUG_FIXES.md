# Wellnex Medical Center – Bug Fixes & Enhancements Log

## Issue 1: Admin Sidebar & Main Content Independent Scrolling + Mobile Drawer Scroll Lock
- **Root Cause:** `.admin-shell` used `min-height: 100vh` without viewport overflow containment and `.main-column` lacked independent `overflow-y: auto`, causing sidebar navigation and main page content to scroll together on laptop/desktop, while mobile drawer left `document.body` scrollable underneath.
- **Files Modified:**
  - `admin/src/app/components/layout/layout.component.ts`
  - `admin/src/app/components/layout/layout.component.scss`
- **Fix Implemented:** Converted `.admin-shell` to `height: 100vh / 100dvh; overflow: hidden;` with dedicated `overflow-y: auto` scroll containers inside `.sidebar-nav` and `.workspace-content`. Added body scroll locking on mobile drawer open and cleanup in `ngOnDestroy`.
- **Testing Performed:** Verified Angular Admin production build and unit suite cleanly.
- **Completion Status:** Completed.

---

## Issue 2: Duplicate Items Rendered on Desktop Admin Listing Pages
- **Root Cause:** CSS cascade bug in `admin/src/styles.scss` placed `.mobile-card-list { display: grid; }` *after* `@media (min-width: 901px) { .mobile-only-cards { display: none; } }` with identical selector specificity `(0,1,0)`, causing both the desktop table loop AND the mobile card loop to render simultaneously on laptop/desktop (`>= 901px`).
- **Files Modified:**
  - `admin/src/app/services/viewport.service.ts` (new reactive breakpoint service)
  - `admin/src/styles.scss`
  - `admin/src/app/pages/doctors/doctors.component.ts` & `.html`
  - `admin/src/app/pages/availability/availability.component.ts` & `.html`
  - `admin/src/app/pages/lab-packages/lab-packages.component.ts` & `.html`
  - `admin/src/app/pages/services/services.component.ts` & `.html`
  - `admin/src/app/pages/dashboard/dashboard.component.ts` & `.html`
- **Fix Implemented:** Fixed the global CSS media query order/precedence AND replaced dual-rendered DOM blocks with conditional `@if (viewport.isDesktop()) { ... } @else { ... }` plus `@for (...; track item._id)` so only one DOM instance ever exists for each record.
- **Testing Performed:** Verified Admin build and TypeScript compilation across all modified pages.
- **Completion Status:** Completed.

---

## Issue 3: Dynamic Business Open/Closed Status (`Asia/Kolkata`)
- **Root Cause:** `HeaderComponent` and `HomeComponent` displayed raw static weekday hours without evaluating the live IST clock against `isOpen`, `startTime`, and `endTime` (exclusive closing boundary).
- **Files Modified:**
  - `client/src/app/utils/schedule.utils.ts`
  - `client/src/app/services/settings.service.ts` (new)
  - `client/src/app/services/business-hours.service.ts` (new shared 30s ticker)
  - `client/src/app/components/header/header.component.ts`, `.html`, `.scss`
  - `client/src/app/components/footer/footer.component.ts`
  - `client/src/app/pages/home/home.component.ts`, `.html`, `.scss`
  - `client/src/app/pages/contact/contact.component.ts`, `.html`, `.scss`
- **Fix Implemented:** Built `computeBusinessStatus()` using `Intl.DateTimeFormat(..., { timeZone: 'Asia/Kolkata', hourCycle: 'h23' })` returning `"Currently Open"`, `"Opens Today at ..."`, `"Currently Closed"`, `"Closed Today"`, and `"Opens <Day> at ..."` (wrapping Sunday to Monday), driven automatically by `BusinessHoursService`.
- **Testing Performed:** Verified Vitest unit tests covering pre-open (7 AM), open (10 AM), exact closing time (2 PM), post-close (4 PM), and Sunday-to-Monday wrap.
- **Completion Status:** Completed.

---

## Issue 4: Instagram Reels Mute/Unmute & Removal of "Visit Profile" Button
- **Root Cause:** Homepage Instagram Reels cards had a profile navigation link and lacked audio state controls.
- **Files Modified:**
  - `server/src/models/InstagramReel.ts` & `server/src/validators/instagram.validator.ts`
  - `client/src/app/models/models.ts`
  - `client/src/app/services/instagram.service.ts` (new)
  - `client/src/app/pages/home/home.component.ts`, `.html`, `.scss`
- **Fix Implemented:** Removed the external navigation link from reel cards, defaulted playback to muted (`muted = true`), added native `<video>` mute/unmute toggle controls when an authorized video URL is present, and implemented an accessible audio state control & cross-origin guidance notice for official Instagram iframe embeds without scraping or bypassing Instagram policies.
- **Testing Performed:** Verified Vitest unit tests on `InstagramService` default mute state and toggling.
- **Completion Status:** Completed.

---

## Issue 5: Dynamic Doctor Availability Engine (`Asia/Kolkata`)
- **Root Cause:** `server/src/services/availability.service.ts` blindly returned `AVAILABLE` whenever no override `DoctorAvailability` record existed, ignoring inactive weekdays (e.g., Friday off), consultation start/end hours in IST, and half-day time bounds.
- **Files Modified:**
  - `server/src/utils/timezone.ts`
  - `server/src/utils/schedule.ts`
  - `server/src/services/availability.service.ts`
  - `server/src/controllers/doctor.controller.ts` & `server/src/controllers/availability.controller.ts`
  - `client/src/app/models/models.ts`
  - `client/src/app/services/doctor-availability.service.ts` (new)
  - `client/src/app/shared/availability-badge/availability-badge.component.html`
  - `client/src/app/pages/doctors/doctors.component.ts`
  - `client/src/app/pages/doctor-detail/doctor-detail.component.ts`
- **Fix Implemented:** Implemented 10-step priority evaluation in `AvailabilityService`: checks published flag -> `ON_LEAVE` -> `UNAVAILABLE` -> `HALF_DAY` session/times -> regular weekly `consultationSchedule[weekdayKey]` -> `Asia/Kolkata` current clock with exclusive end time (`Consultation Starts at ...`, `Available`, `Not Available`, `Not Available Today`). Added `DoctorAvailabilityService` for automatic 60s & tab-visibility refresh without page reload.
- **Testing Performed:** Added and ran backend Node unit tests verifying Friday unavailable day, 8 AM (`Consultation Starts at 9:00 AM`), 10 AM (`Available`), 2 PM exclusive close (`Not Available`), `ON_LEAVE` override, and `HALF_DAY` post-session cutoff.
- **Completion Status:** Completed.

---

## Issue 6: Admin Change Password Page & Secure Session Rotation
- **Root Cause:** No dedicated Change Password page with per-field eye toggles existed, and backend password change did not validate `confirmPassword` or revoke other active refresh sessions.
- **Files Modified:**
  - `server/src/validators/auth.validator.ts`
  - `server/src/controllers/auth.controller.ts`
  - `server/src/routes/auth.routes.ts`
  - `admin/src/app/services/auth.service.ts`
  - `admin/src/app/pages/change-password/change-password.component.ts`, `.html`, `.scss` (new)
  - `admin/src/app/pages/profile/profile.component.ts`, `.html`
  - `admin/src/app/components/layout/layout.component.html`
  - `admin/src/app/app.routes.ts`
- **Fix Implemented:** Added `PUT /api/admin/auth/change-password` verifying `currentPassword`, mismatch/reuse rules, bcrypt hashing, revoking all other `AdminSession` rows, and rotating current HTTP-only cookies. Built responsive `ChangePasswordComponent` with 3 independent show/hide eye buttons.
- **Testing Performed:** Verified backend `changePasswordSchema` unit tests + Admin `ChangePasswordComponent` Vitest tests.
- **Completion Status:** Completed.

---

## Issue 7: Separate Google Maps Embed URL (`googleMapsEmbedUrl`)
- **Root Cause:** Public pages tried to auto-derive iframe URLs from regular share links or street addresses, causing unreliable embeds.
- **Files Modified:**
  - `server/src/models/Setting.ts`
  - `server/src/validators/setting.validator.ts`
  - `server/src/services/seed.service.ts`
  - `admin/src/app/models/models.ts`
  - `admin/src/app/pages/website-settings/website-settings.component.ts`, `.html`
  - `client/src/app/models/models.ts`
  - `client/src/app/utils/schedule.utils.ts`
  - `client/src/app/pages/contact/contact.component.ts`, `.html`, `.scss`
  - `client/src/app/pages/home/home.component.ts`, `.html`, `.scss`
- **Fix Implemented:** Added `googleMapsEmbedUrl` to Settings schema with strict `https://` Google Maps embed URL validation (and `<iframe src>` extraction helper in Admin UI). Public Contact & Homepage render `googleMapsEmbedUrl` directly via `DomSanitizer` when valid, or display a graceful `"Open in Google Maps"` link fallback (`googleMapsUrl`) when unset.
- **Testing Performed:** Verified backend + frontend `isValidGoogleMapsEmbedUrl` unit tests and Angular production builds.
- **Completion Status:** Completed.
