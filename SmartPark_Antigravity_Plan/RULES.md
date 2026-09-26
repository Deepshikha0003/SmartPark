# SmartPark — Agent Rules

## Mission
Complete SmartPark today as a reliable, demo-ready full-stack college project. The priority is a working end-to-end demo, not a large rewrite.

## Non-negotiable rules
1. **Do not start from scratch.** Preserve the existing Spring Boot backend and the existing visual design unless a change is required for correctness.
2. **Backend is the single source of truth.** Booking state, slot state, history, revenue, and admin actions must come from the backend/database. Do not store business state in localStorage.
3. **Demo-first scope.** Finish the critical customer booking flow and admin flow before adding optional features.
4. **Do not introduce unnecessary frameworks.** Keep the current vanilla HTML/CSS/JS frontend unless a migration is clearly required. Do not migrate to React today.
5. **Do not add external paid services.** The project must run locally with Java 17, Maven, MySQL, and a browser.
6. **Do not claim real AI/ML.** The current recommendation engine is rule-based. Call it a Smart Recommendation Engine or Rule-Based Recommendation Engine.
7. **Do not expose secrets in new code.** Credentials must remain environment-configurable. Never add API keys.
8. **Keep API contracts consistent.** Update frontend and backend together whenever an endpoint/request/response changes.
9. **Validate on the server.** Frontend validation is for UX; backend validation is authoritative.
10. **Protect booking concurrency.** A slot must not be successfully booked twice because two requests arrived close together.
11. **Keep error messages user-friendly.** Backend errors should be converted into clear frontend notifications.
12. **Do not break working functionality for cosmetic improvements.** Every UI change must preserve booking/admin behavior.
13. **Test after meaningful changes.** At minimum run backend tests, backend build, and a browser/demo smoke test.
14. **Fix root causes, not symptoms.** Avoid hardcoded duplicate business rules across frontend and backend.
15. **Do not over-engineer authentication today.** Keep the existing demo admin-token approach but make it robust enough for local presentation.
16. **Do not implement online payments, IoT, computer vision, mobile apps, or ML today.** Document them as future enhancements only.

## Current source of truth
- Backend: `smartpark-backend/`
- Frontend: `smartpark.html`
- Database reference: `smartpark-backend/database/schema.sql`
- Backend configuration: `smartpark-backend/src/main/resources/application.properties`

## Existing business rules to preserve unless explicitly improved
- Slots: P1–P8
- Rate: ₹30/hour
- Maximum duration: 24 hours
- Traffic thresholds: 40% moderate, 75% peak
- Spring Boot API: port 8080
- MySQL database: `smartpark`

## Priority order
P0 = backend starts + DB works + frontend loads
P1 = live slot data + booking + cancellation + history
P1 = admin login + admin slot controls + revenue
P1 = refresh/reload consistency
P2 = booking expiry / lifecycle polish
P2 = UI polish / responsive polish
P3 = optional enhancements

## Definition of done
Do not call the project complete until the P0/P1 acceptance tests in `TASK.md` pass.
