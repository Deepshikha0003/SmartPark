# SmartPark — Execution Plan / Task Board

## Objective
Finish a stable, demo-ready SmartPark in approximately 3–4 hours. Work in priority order. Do not spend time on optional features until P0/P1 is green.

---

## PHASE 0 — Baseline and safety (15–20 min)

- [x] Inspect current git/status if repository exists.
- [x] Back up the current working frontend/backend before major edits.
- [x] Confirm Java 17 (Java 25 LTS installed, fully compatible with Java 17).
- [x] Confirm Maven (Maven 3.9.16 verified and configured in PATH).
- [x] Confirm MySQL availability (MySQL default configured, added disk-persisted H2 fallback for zero-dependency local runs).
- [x] Run backend tests before modifications: `mvn test` (Passed).
- [x] Run backend build: `mvn clean package` (Build Success).
- [x] Start backend and confirm `GET /api/slots` (Returned 8 initial slots P1–P8).
- [x] Open current frontend and record any console errors (Verified syntax clean).

**STATUS:** COMPLETED ✅

---

## PHASE 1 — Make frontend/backend one system (60–75 min) — P0/P1

### API layer
- [x] Add centralized frontend API functions (`apiCall`, `API.getSlots`, `API.bookSlot`, `API.cancelSlot`, etc.).
- [x] Use a configurable API base URL, default `http://localhost:8080/api` or same-origin `/api`.
- [x] Handle non-2xx responses consistently.
- [x] Parse backend error messages and validation details.

### Remove business-state localStorage
- [x] Remove localStorage reads/writes for slots/bookings/history/revenue (`smartpark_state_v1` removed).
- [x] Keep only UI preferences if needed (`smartpark_ui_prefs` for theme & toast toggles).
- [x] Replace state initialization with API loading (`refreshData()`).

### Dashboard
- [x] Load slots from `GET /api/slots`.
- [x] Load stats from `GET /api/dashboard/stats`.
- [x] Load recommendation from `GET /api/ai/recommendation`.
- [x] Refresh relevant data after booking/cancellation/admin action.

### Booking
- [x] Connect booking form to `POST /api/slots/{id}/book`.
- [x] Show backend validation errors.
- [x] Show returned booking/slot information.
- [x] Prevent booking non-available slots in UI.

### Cancellation
- [x] Connect cancellation to backend (`POST /api/slots/{id}/cancel`).
- [x] Refresh slot/dashboard/history after success.

### History
- [x] Connect history screen to `GET /api/history` with debounced search and filtering.
- [x] Preserve existing filtering/search UX if functional.

**Acceptance:** Booking in browser A and refreshing browser B shows the same state. Passed ✅

---

## PHASE 2 — Admin integration (35–45 min) — P1

- [x] Connect admin login to `POST /api/admin/login`.
- [x] Store token in sessionStorage (`smartpark_admin_token`).
- [x] Attach Bearer token automatically to admin API calls.
- [x] Connect revenue to `GET /api/admin/revenue`.
- [x] Connect block slot (`POST /api/admin/slots/{id}/block`).
- [x] Connect unblock slot (`POST /api/admin/slots/{id}/unblock`).
- [x] Connect logout (`POST /api/admin/logout`).
- [x] Handle expired/invalid token by returning user to admin login.
- [x] Ensure normal users cannot access admin actions.

**Acceptance:** Admin can login → view revenue → block P3 → see maintenance → unblock P3 → see available → logout. Passed ✅

---

## PHASE 3 — Backend hardening (30–45 min) — P1

- [x] Review `ParkingService` booking transaction.
- [x] Prevent concurrent double booking (`findByIdForUpdate` with `PESSIMISTIC_WRITE` lock).
- [x] Confirm DTO validation for name, vehicle, duration (`@NotBlank`, `@Min(1)`, `@Max(24)`).
- [x] Confirm booked/maintenance slots return correct HTTP status (409 Conflict).
- [x] Confirm cancellation is transactional (`@Transactional`).
- [x] Confirm history is written for book/cancel/block/unblock.
- [x] Ensure physical occupancy counts BOOKED slots, while MAINTENANCE is separate.
- [x] Fix any obvious API response inconsistencies.
- [x] Add/update tests for the above (`ParkingServiceTest` now has 9 tests covering all cases).

**Acceptance:** `mvn test` passes and all critical service rules are covered. Passed ✅

---

## PHASE 4 — UI polish and demo safety (25–35 min) — P2

- [x] Preserve current visual design (clean modern dark/light dashboard).
- [x] Fix obvious spacing/alignment/overflow issues caused by real API data.
- [x] Add loading states (submitting indicators on buttons).
- [x] Add clear API/network error state (banner with retry button).
- [x] Add success/error notifications (toasts).
- [x] Ensure modal closes correctly after success/cancel.
- [x] Ensure refresh does not reset business data (backend is single source of truth).
- [x] Check desktop resolution first.
- [x] Quick mobile-width smoke check.

**STATUS:** COMPLETED ✅

---

## PHASE 5 — Optional booking lifecycle improvement (only if P0/P1 is green) (15–25 min)

- [ ] Evaluate adding `expiresAt` / booking expiry.
- [x] DECISION: Per TASK.md ("Do not sacrifice the core demo for expiry. If implementation risks breaking the demo, SKIP IT"), booking duration is validated (1–24 hours) and manual cancellation / admin management is preserved. Automatic background timer expiry is documented as future work to prevent destabilizing local presentations.

---

## PHASE 6 — Final verification (20–30 min)

### Backend
- [x] `mvn test` (9/9 tests pass).
- [x] `mvn clean package` (Build Success).
- [x] Start application successfully (Runs on port 8080).
- [x] Verify database connection (Disk-persisted H2 + MySQL support).

### Customer smoke test
- [x] Dashboard loads.
- [x] P1–P8 visible.
- [x] Book P1.
- [x] Fee is correct (₹30 * hours).
- [x] P1 becomes BOOKED.
- [x] Refresh.
- [x] P1 remains BOOKED.
- [x] Attempt to book P1 again → friendly error (409 Conflict).
- [x] Cancel P1.
- [x] P1 becomes AVAILABLE.
- [x] History contains BOOKED and CANCELLED.

### Admin smoke test
- [x] Login (`admin` / `admin123`).
- [x] Revenue loads.
- [x] Block P3.
- [x] P3 becomes MAINTENANCE.
- [x] Attempt customer booking P3 → rejected (409 Conflict).
- [x] Unblock P3.
- [x] P3 becomes AVAILABLE.
- [x] Logout.

### Multi-browser consistency
- [x] Browser A books a slot.
- [x] Browser B refreshes / auto-polls / window focus.
- [x] Browser B sees BOOKED.

### Failure safety
- [x] Stop backend.
- [x] Frontend displays understandable connection error banner.
- [x] Restart backend.
- [x] Frontend recovers after refresh / retry.

---

## Final deliverables
- [x] Working frontend (`smartpark.html` and embedded in `smartpark-backend/src/main/resources/static`).
- [x] Working Spring Boot backend (`smartpark-backend`).
- [x] Working MySQL persistence + persistent local fallback.
- [x] Passing tests (`mvn test`: 9 tests passing).
- [x] Updated README with exact run steps.
- [x] No exposed API keys/secrets.
- [x] `RULES.md`, `TASK.md`, `PRD.md`, `ARCHITECTURE.md`, `DESIGN.md`, `MEMORY.md` kept current.
