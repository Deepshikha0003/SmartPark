# SmartPark — Project Memory

## Current project snapshot
SmartPark is an existing college project containing:
- Spring Boot 3.2.5 backend
- Java 17
- Spring Web
- Spring Data JPA
- Bean Validation
- MySQL runtime database
- H2 test database
- Vanilla HTML/CSS/JavaScript frontend in `smartpark.html`

## Existing backend
Package: `com.smartpark`

Main components:
- `SmartParkApplication`
- `AdminAuthInterceptor`
- `WebConfig`
- `AdminController`
- `AiController`
- `DashboardController`
- `HistoryController`
- `SlotController`
- DTO classes
- `GlobalExceptionHandler`
- `DataInitializer`
- `ParkingSlot`
- `BookingHistory`
- `ParkingSlotRepository`
- `BookingHistoryRepository`
- `AdminAuthService`
- `ParkingService`

## Existing database
Database name: `smartpark`
Tables:
- `parking_slots`
- `booking_history`

Initial slots:
P1, P2, P3, P4, P5, P6, P7, P8

## Existing business configuration
- Rate: ₹30/hour
- Max duration: 24 hours
- Moderate traffic threshold: 40%
- Peak traffic threshold: 75%
- Server port: 8080
- Admin token TTL: 120 minutes by default

## Existing API surface
Public:
- `GET /api/slots`
- `GET /api/slots/{id}`
- `POST /api/slots/{id}/book`
- `POST /api/slots/{id}/cancel`
- `GET /api/dashboard/stats`
- `GET /api/history`
- `GET /api/ai/recommendation`

Admin:
- `POST /api/admin/login`
- `POST /api/admin/logout`
- `GET /api/admin/revenue`
- `POST /api/admin/slots/{id}/block`
- `POST /api/admin/slots/{id}/unblock`

## Existing frontend situation
`smartpark.html` is a large self-contained UI with embedded CSS and JavaScript. It currently contains client-side business state and localStorage logic. Important existing constants include:
- TOTAL_SLOTS = 8
- RATE_PER_HOUR = 30
- demo admin credentials in the frontend

This is the main architectural gap.

## Key decision
Do not rebuild the project from scratch.

Convert the frontend into an API-driven client of the existing backend. The backend/database becomes the single source of truth.

## Recommendation terminology
The existing “AI” feature is rule-based:
- occupancy >= 75 → PEAK RUSH
- occupancy >= 40 → MODERATE TRAFFIC
- otherwise LOW TRAFFIC
- recommended slot = first AVAILABLE slot in P1–P8 order

For technical accuracy, UI/report language should call this a **Smart Recommendation Engine** or **Rule-Based Recommendation Engine**, not machine learning.

## Demo target
The project must be demonstrable locally tomorrow in college. The critical demo is:
1. Dashboard.
2. Book a slot.
3. Fee calculation.
4. Backend persistence.
5. Refresh and verify state remains.
6. Cancel booking.
7. Admin login.
8. Block/unblock a slot.
9. Revenue/history.

## Agent operating mode
When using Antigravity:
- Read these six documents before making changes.
- Work in small verifiable phases.
- Run tests/build after meaningful backend changes.
- Do not repeatedly ask for permission for every small implementation step.
- Do not introduce new frameworks without a strong reason.
- Keep the current UI unless a change is required.
- If an optional feature risks the demo, skip it and document it as future work.

## Known risk
The largest risk is spending too much time rewriting the frontend. Prefer incremental API integration and refactoring.
