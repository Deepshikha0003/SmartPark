# SmartPark — Architecture

## 1. Architecture decision
Use the existing Spring Boot backend as the system of record and keep the existing vanilla HTML/CSS/JavaScript UI. Refactor only enough to make the frontend a real API client.

```text
Browser
  |
  | HTTP/JSON
  v
SmartPark Frontend (smartpark.html + extracted JS/CSS if useful)
  |
  | REST API
  v
Spring Boot 3.2.5 / Java 17
  |
  +-- Controllers
  +-- DTOs + Validation
  +-- Services / Business Rules
  +-- Repositories
  +-- Admin Auth
  |
  v
MySQL 8+
```

## 2. Existing backend structure
`com.smartpark`
- `config/` — CORS and admin authentication interceptor
- `controller/` — REST controllers
- `dto/` — request/response contracts
- `exception/` — domain errors and global handler
- `init/` — P1–P8 seed data
- `model/` — JPA entities
- `repository/` — Spring Data repositories
- `service/` — business logic

## 3. Existing APIs
### Public/customer
- `GET /api/slots`
- `GET /api/slots/{id}`
- `POST /api/slots/{id}/book`
- `POST /api/slots/{id}/cancel`
- `GET /api/dashboard/stats`
- `GET /api/history`
- `GET /api/ai/recommendation`

### Admin
- `POST /api/admin/login`
- `POST /api/admin/logout`
- `GET /api/admin/revenue`
- `POST /api/admin/slots/{id}/block`
- `POST /api/admin/slots/{id}/unblock`

## 4. Critical architecture correction
Current frontend stores parking state in localStorage. This must stop for business data.

Bad:
```text
Frontend -> localStorage -> booking state
Backend -> MySQL -> different booking state
```

Correct:
```text
Frontend -> REST API -> Service -> Repository -> MySQL
Frontend <- JSON response <- REST API
```

localStorage/sessionStorage may be used only for non-business UI preferences or a short-lived admin token if necessary. Prefer sessionStorage for the admin token.

## 5. Frontend API layer
Create a small centralized API module/function set, for example:
- `apiGet(path)`
- `apiPost(path, body, options)`
- `loginAdmin(credentials)`
- `getSlots()`
- `bookSlot(slotId, payload)`
- `cancelSlot(slotId)`
- `getDashboardStats()`
- `getHistory(filters)`
- `getRecommendation()`
- `getAdminRevenue()`
- `blockSlot(slotId)`
- `unblockSlot(slotId)`

Do not scatter raw `fetch()` calls throughout rendering code.

## 6. Backend reliability improvements
Implement only high-value improvements:
1. Transaction-safe booking.
2. Prevent double booking under concurrent requests using a database lock/atomic update/appropriate transaction strategy.
3. Keep validation on DTOs and service layer.
4. Keep consistent HTTP errors.
5. Add booking identifier if it can be done without destabilizing the current schema/API.
6. If implementing expiry, do it only after core demo flows pass.

## 7. Booking lifecycle
Preferred lifecycle:
```text
AVAILABLE
   |
   | book
   v
BOOKED
   |
   +---- cancel ----> AVAILABLE
   |
   +---- expiry ----> AVAILABLE (optional P2)
```
Maintenance:
```text
AVAILABLE <----> MAINTENANCE
```
A booked slot cannot transition to maintenance.

## 8. Data model
Current core entities:
- `ParkingSlot`
- `BookingHistory`

Current database tables:
- `parking_slots`
- `booking_history`

Do not introduce a large new schema today unless required for correctness.

## 9. Authentication
Current admin authentication is token-based and in-memory. Keep this approach for the demo. Improve frontend handling and ensure protected endpoints reject missing/expired tokens.

Do not pretend this is production-grade identity management.

## 10. Configuration
Business constants should be backend-configurable:
- total slots
- rate per hour
- max duration
- traffic thresholds

Frontend should not hardcode a second conflicting copy where avoidable.

## 11. Testing strategy
Backend:
- `mvn test`
- `mvn clean package`

Manual/browser:
- load slots
- book
- refresh
- second browser
- cancel
- admin login
- block/unblock
- revenue/history
- invalid input
- attempt booking booked/maintenance slot

## 12. Architecture constraints for today
Do not migrate to React, add Docker, add cloud infrastructure, or introduce microservices. The objective is a stable monolith demo.
