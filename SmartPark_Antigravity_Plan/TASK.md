# SmartPark — Execution Plan / Task Board

## Objective
Finish a stable, demo-ready SmartPark in approximately 3–4 hours. Work in priority order. Do not spend time on optional features until P0/P1 is green.

---

## PHASE 0 — Baseline and safety (15–20 min)

- [ ] Inspect current git/status if repository exists.
- [ ] Back up the current working frontend/backend before major edits.
- [ ] Confirm Java 17.
- [ ] Confirm Maven.
- [ ] Confirm MySQL availability.
- [ ] Run backend tests before modifications: `mvn test`.
- [ ] Run backend build: `mvn clean package`.
- [ ] Start backend and confirm `GET /api/slots`.
- [ ] Open current frontend and record any console errors.

**STOP CONDITION:** If baseline does not build, fix baseline build first. Do not start UI refactoring until the backend builds.

---

## PHASE 1 — Make frontend/backend one system (60–75 min) — P0/P1

### API layer
- [ ] Add centralized frontend API functions.
- [ ] Use a configurable API base URL, default `http://localhost:8080/api`.
- [ ] Handle non-2xx responses consistently.
- [ ] Parse backend error messages.

### Remove business-state localStorage
- [ ] Remove localStorage reads/writes for slots/bookings/history/revenue.
- [ ] Keep only UI preferences if needed.
- [ ] Replace state initialization with API loading.

### Dashboard
- [ ] Load slots from `GET /api/slots`.
- [ ] Load stats from `GET /api/dashboard/stats`.
- [ ] Load recommendation from `GET /api/ai/recommendation`.
- [ ] Refresh relevant data after booking/cancellation/admin action.

### Booking
- [ ] Connect booking form to `POST /api/slots/{id}/book`.
- [ ] Show backend validation errors.
- [ ] Show returned booking/slot information.
- [ ] Prevent booking non-available slots in UI.

### Cancellation
- [ ] Connect cancellation to backend.
- [ ] Refresh slot/dashboard/history after success.

### History
- [ ] Connect history screen to `GET /api/history`.
- [ ] Preserve existing filtering/search UX if functional.

**Acceptance:** Booking in browser A and refreshing browser B shows the same state.

---

## PHASE 2 — Admin integration (35–45 min) — P1

- [ ] Connect admin login to `POST /api/admin/login`.
- [ ] Store token in sessionStorage or controlled runtime state.
- [ ] Attach Bearer token automatically to admin API calls.
- [ ] Connect revenue to `GET /api/admin/revenue`.
- [ ] Connect block slot.
- [ ] Connect unblock slot.
- [ ] Connect logout.
- [ ] Handle expired/invalid token by returning user to admin login.
- [ ] Ensure normal users cannot access admin actions.

**Acceptance:** Admin can login → view revenue → block P3 → see maintenance → unblock P3 → see available → logout.

---

## PHASE 3 — Backend hardening (30–45 min) — P1

- [ ] Review `ParkingService` booking transaction.
- [ ] Prevent concurrent double booking.
- [ ] Confirm DTO validation for name, vehicle, duration.
- [ ] Confirm booked/maintenance slots return correct HTTP status.
- [ ] Confirm cancellation is transactional.
- [ ] Confirm history is written for book/cancel/block/unblock.
- [ ] Ensure physical occupancy counts BOOKED slots, while MAINTENANCE is separate.
- [ ] Fix any obvious API response inconsistencies.
- [ ] Add/update tests for the above.

**Acceptance:** `mvn test` passes and all critical service rules are covered.

---

## PHASE 4 — UI polish and demo safety (25–35 min) — P2

- [ ] Preserve current visual design.
- [ ] Fix obvious spacing/alignment/overflow issues caused by real API data.
- [ ] Add loading states.
- [ ] Add clear API/network error state.
- [ ] Add success/error notifications.
- [ ] Ensure modal closes correctly after success/cancel.
- [ ] Ensure refresh does not reset business data.
- [ ] Check desktop resolution first.
- [ ] Quick mobile-width smoke check.

---

## PHASE 5 — Optional booking lifecycle improvement (only if P0/P1 is green) (15–25 min)

- [ ] Evaluate adding `expiresAt` / booking expiry.
- [ ] If implementation risks breaking the demo, SKIP IT.
- [ ] If implemented, test expired booking release.

Do not sacrifice the core demo for expiry.

---

## PHASE 6 — Final verification (20–30 min)

### Backend
- [ ] `mvn test`
- [ ] `mvn clean package`
- [ ] Start application successfully.
- [ ] Verify database connection.

### Customer smoke test
- [ ] Dashboard loads.
- [ ] P1–P8 visible.
- [ ] Book P1.
- [ ] Fee is correct.
- [ ] P1 becomes BOOKED.
- [ ] Refresh.
- [ ] P1 remains BOOKED.
- [ ] Attempt to book P1 again → friendly error.
- [ ] Cancel P1.
- [ ] P1 becomes AVAILABLE.
- [ ] History contains BOOKED and CANCELLED.

### Admin smoke test
- [ ] Login.
- [ ] Revenue loads.
- [ ] Block P3.
- [ ] P3 becomes MAINTENANCE.
- [ ] Attempt customer booking P3 → rejected.
- [ ] Unblock P3.
- [ ] P3 becomes AVAILABLE.
- [ ] Logout.

### Multi-browser consistency
- [ ] Browser A books a slot.
- [ ] Browser B refreshes.
- [ ] Browser B sees BOOKED.

### Failure safety
- [ ] Stop backend.
- [ ] Frontend displays understandable connection error.
- [ ] Restart backend.
- [ ] Frontend recovers after refresh.

---

## Final deliverables
- [ ] Working frontend.
- [ ] Working Spring Boot backend.
- [ ] Working MySQL persistence.
- [ ] Passing tests.
- [ ] Updated README with exact run steps.
- [ ] No exposed API keys/secrets.
- [ ] `RULES.md`, `TASK.md`, `PRD.md`, `ARCHITECTURE.md`, `DESIGN.md`, `MEMORY.md` kept current.

## If time runs short
Finish in this exact order:
1. Backend starts.
2. Frontend loads backend slots.
3. Booking works.
4. Cancellation works.
5. Refresh persistence works.
6. Admin login works.
7. Admin block/unblock works.
8. History/revenue works.
9. Tests pass.
10. UI polish.

Never spend the final hour on optional architecture changes.
