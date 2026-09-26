# SmartPark — Project Memory

## Current project snapshot
SmartPark is a complete, stable, demo-ready full-stack college project containing:
- Spring Boot 3.2.5 backend
- Java 17+ (running with Java 25 LTS compatibility)
- Spring Web (REST API on port 8080)
- Spring Data JPA with Pessimistic Locking for double-booking concurrency safety
- Bean Validation (Hibernate Validator)
- Dual database support: MySQL as primary production database, with persistent file-backed H2 (`smartpark.mv.db`) fallback when running locally without a MySQL daemon.
- Single source of truth: All slots, bookings, transactions, audit history, and revenues are persisted in the database.
- Vanilla HTML/CSS/JavaScript frontend in `smartpark.html` (and also packaged inside Spring Boot's `static/` resources so visiting `http://localhost:8080/` loads the UI directly).
- Removed all business state from `localStorage` (`smartpark_state_v1` eliminated).
- Centralized asynchronous API client connecting the UI to all Spring Boot REST endpoints.
- Auto-refresh and focus-sync for multi-browser consistency.

## Backend components
Package: `com.smartpark`
- `SmartParkApplication`: Entry point and Spring Boot configuration.
- `AdminAuthInterceptor`: Enforces `Authorization: Bearer <token>` for `/api/admin/**`.
- `WebConfig`: CORS mappings and interceptor registration.
- `AdminController`: `/api/admin/login`, `/api/admin/logout`, `/api/admin/revenue`, `/api/admin/slots/{id}/block`, `/api/admin/slots/{id}/unblock`.
- `SlotController`: `/api/slots`, `/api/slots/{id}`, `/api/slots/{id}/book`, `/api/slots/{id}/cancel`.
- `DashboardController`: `/api/dashboard/stats`.
- `HistoryController`: `/api/history` with optional filtering by action, slotId, search.
- `AiController`: `/api/ai/recommendation` (rule-based smart recommendation).
- `DTO classes`: Validated request and response contracts (`BookingRequest`, `AdminLoginRequest`, `DashboardStatsResponse`, `RevenueDetailResponse`, etc.).
- `GlobalExceptionHandler`: Centralized JSON error mapping with 400, 401, 404, 409 status codes.
- `DataInitializer`: Seeds slots P1–P8 as `AVAILABLE` on initial boot.
- `ParkingSlot`: Entity mapping table `parking_slots`.
- `BookingHistory`: Audit log entity mapping table `booking_history`.
- `ParkingSlotRepository`: Spring Data repository with `findByIdForUpdate` pessimistic write locking.
- `BookingHistoryRepository`: Audit queries and `@Query("select coalesce(sum(b.fee), 0) from BookingHistory b where b.action = 'BOOKED'")`.
- `AdminAuthService`: In-memory bearer-token lifecycle with TTL expiry and logout invalidation.
- `ParkingService`: Transactional business logic, concurrency control, and calculations.

## Database & configuration
- Database: `smartpark`
- Primary DB: MySQL 8+ via `spring.datasource.url=jdbc:mysql://${DB_HOST:localhost}:${DB_PORT:3306}/${DB_NAME:smartpark}...`
- Fallback profile: `local` via `spring.datasource.url=jdbc:h2:file:./data/smartpark;MODE=MySQL;DB_CLOSE_DELAY=-1;AUTO_SERVER=TRUE`
- Slots: P1–P8
- Rate: ₹30/hour
- Max duration: 24 hours
- Server port: 8080
- Admin credentials: `admin` / `admin123`

## Verified demo flow
1. Dashboard: displays 8 live slots from backend database.
2. Booking: Customer reserves P1 for Rahul Sharma, 2 hrs -> fee ₹60 -> P1 is BOOKED.
3. Refresh / Multi-browser: Refreshing tab or opening second browser displays P1 BOOKED.
4. Concurrency / Double booking: Attempting to book P1 again returns 409 Conflict.
5. Cancellation: Customer cancels P1 -> slot becomes AVAILABLE -> audit history updated.
6. Admin Login: Logs in with `admin` / `admin123` -> bearer token issued.
7. Maintenance: Admin blocks P3 -> P3 becomes MAINTENANCE -> customer booking is rejected.
8. Unblock: Admin unblocks P3 -> P3 becomes AVAILABLE.
9. Revenue & History: Admin dashboard displays live metrics and full history audit log.
10. Failure recovery: Server restart preserves all database records.
