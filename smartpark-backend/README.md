# SmartPark Backend

A Spring Boot 3 REST API for the SmartPark Smart Parking Management System, backed by MySQL.
It implements the same business rules as the original console application and the SmartPark
web dashboard: 8 slots (P1–P8), ₹30/hour, rule-based AI recommendation, and admin maintenance.

---

## 1. Requirements

- Java 17+
- Maven 3.8+ (or use the included wrapper if you add one — plain `mvn` commands below assume Maven is installed)
- MySQL 8+ running locally or remotely

---

## 2. Install & run

### Step 1 — Create the database

You don't have to create tables by hand — the app creates/updates them automatically on
startup (`spring.jpa.hibernate.ddl-auto=update`). You only need the empty database to exist:

```sql
CREATE DATABASE smartpark;
```

(If you'd rather see the exact tables, `database/schema.sql` has the reference DDL and matches
what Hibernate generates.)

### Step 2 — Configure the connection

Either edit `src/main/resources/application.properties` directly, or set environment variables
(recommended — the properties file already reads from these with sensible defaults):

```bash
export DB_HOST=localhost
export DB_PORT=3306
export DB_NAME=smartpark
export DB_USERNAME=root
export DB_PASSWORD=your_mysql_password

# Local demo credentials (override in production via environment variables)
export ADMIN_USERNAME=admin
export ADMIN_PASSWORD=admin123

# Comma-separated list of origins allowed to call the API from a browser.
# Leave as * while developing locally (e.g. opening smartpark.html directly as a file).
export CORS_ORIGINS=*
```

### Step 3 — Build and run

```bash
cd smartpark-backend
mvn spring-boot:run
```

The API starts on **http://localhost:8080**. On first boot, `DataInitializer` seeds P1–P8 as
`AVAILABLE` automatically — you don't need to insert anything manually.

To build a standalone jar instead:

```bash
mvn clean package
java -jar target/smartpark-backend.jar
```

### Step 4 — Run the tests

```bash
mvn test
```

Tests run against an in-memory H2 database (see `src/test/resources/application-test.properties`),
so you don't need MySQL running just to run `mvn test`. They cover the core rules: fee calculation,
booking/cancelling, blocking, the AI recommendation order, and occupancy math.

---

## 3. API reference

Base URL: `http://localhost:8080/api`

All responses are JSON. Errors follow a consistent shape:

```json
{ "timestamp": "...", "status": 409, "error": "Conflict", "message": "Slot P3 is already booked." }
```

### Slots

| Method | Endpoint                  | Description                                  | Auth |
|--------|----------------------------|-----------------------------------------------|------|
| GET    | `/slots`                  | List all 8 slots with current state           | —    |
| GET    | `/slots/{id}`              | Get one slot (e.g. `/slots/P2`)               | —    |
| POST   | `/slots/{id}/book`         | Book a slot                                    | —    |
| POST   | `/slots/{id}/cancel`       | Cancel an active booking                       | —    |

**Book a slot** — `POST /api/slots/P2/book`
```json
{ "customerName": "Rahul Sharma", "vehicleNumber": "DL-01-AB-1234", "durationHours": 3 }
```
→ `200 OK` with the updated slot (`fee` = `durationHours × 30`), or `409 Conflict` if already
booked/blocked, or `400 Bad Request` if validation fails (empty name/vehicle, duration ≤ 0).

### Dashboard

| Method | Endpoint            | Description                                              | Auth |
|--------|----------------------|------------------------------------------------------------|------|
| GET    | `/dashboard/stats`  | totalSlots, available, occupied, maintenance, occupancyRate, totalRevenue, totalBookings | — |

### Smart AI Assistant

| Method | Endpoint              | Description | Auth |
|--------|------------------------|-------------|------|
| GET    | `/ai/recommendation`  | occupancyRate, trafficLevel (`LOW TRAFFIC` / `MODERATE TRAFFIC` / `PEAK RUSH`), trafficMessage, recommendedSlotId, reason | — |

Thresholds: occupancy ≥ 75% → PEAK RUSH, ≥ 40% → MODERATE TRAFFIC, else LOW TRAFFIC.
Recommendation is always the first slot in P1→P8 order that is AVAILABLE.

### History

| Method | Endpoint                                          | Description | Auth |
|--------|-----------------------------------------------------|-------------|------|
| GET    | `/history?action=&slotId=&search=`                 | Filterable booking/cancellation/maintenance log. All params optional and combinable. `action` is one of `BOOKED`, `CANCELLED`, `BLOCKED`, `UNBLOCKED`. | — |

### Admin

| Method | Endpoint                        | Description | Auth |
|--------|-----------------------------------|-------------|------|
| POST   | `/admin/login`                  | `{ "username": "admin", "password": "admin123" }` → `{ token, expiresInSeconds }` | — |
| POST   | `/admin/logout`                 | Invalidates the token sent in `Authorization` | Bearer |
| GET    | `/admin/revenue`                | totalRevenue, totalBookings, cancelledBookings, activeBookings, averageBookingAmount | Bearer |
| POST   | `/admin/slots/{id}/block`       | Marks a slot MAINTENANCE (fails if it's currently booked) | Bearer |
| POST   | `/admin/slots/{id}/unblock`     | Marks a slot AVAILABLE again | Bearer |

Every `/admin/**` route except `/admin/login` requires:
```
Authorization: Bearer <token from login>
```
Tokens expire after `admin.token-ttl-minutes` (default 120 minutes).

---

## 4. Quick test with curl

```bash
# List slots
curl http://localhost:8080/api/slots

# Book P1
curl -X POST http://localhost:8080/api/slots/P1/book \
  -H "Content-Type: application/json" \
  -d '{"customerName":"Rahul Sharma","vehicleNumber":"DL-01-AB-1234","durationHours":3}'

# Cancel P1
curl -X POST http://localhost:8080/api/slots/P1/cancel

# Admin login
curl -X POST http://localhost:8080/api/admin/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'

# Block P3 (use the token from the login response above)
curl -X POST http://localhost:8080/api/admin/slots/P3/block \
  -H "Authorization: Bearer <token>"
```

---

## 5. Connecting the SmartPark frontend

The `smartpark.html` dashboard currently keeps its state in the browser (localStorage). To wire
it to this backend instead, replace its in-memory `state` reads/writes with `fetch()` calls to
the endpoints above — e.g. `bookSlot()` becomes:

```js
async function bookSlot(slotId, customerName, vehicleNumber, durationHours) {
  const res = await fetch(`http://localhost:8080/api/slots/${slotId}/book`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ customerName, vehicleNumber, durationHours })
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.message);
  }
  return res.json();
}
```

Happy to do this wiring for you as a follow-up — just ask.

---

## 6. Project structure

```
smartpark-backend/
├── pom.xml
├── database/schema.sql              # reference DDL (Hibernate auto-generates this at runtime)
├── src/main/java/com/smartpark/
│   ├── SmartParkApplication.java
│   ├── config/                      # CORS + admin auth interceptor
│   ├── controller/                  # REST endpoints
│   ├── dto/                         # request/response shapes + validation
│   ├── exception/                   # domain exceptions + global handler
│   ├── init/                        # seeds P1..P8 on first boot
│   ├── model/                       # JPA entities (ParkingSlot, BookingHistory)
│   ├── repository/                  # Spring Data JPA repositories
│   └── service/                     # ParkingService (business rules), AdminAuthService
├── src/main/resources/application.properties
└── src/test/java/com/smartpark/service/ParkingServiceTest.java
```

---

## 7. Notes for your report

- Business rules are centralized in `ParkingService` and match the original spec exactly:
  `isAvailable = (status == AVAILABLE)`, `fee = durationHours × 30`,
  `occupancy% = (booked + blocked) / totalSlots × 100`.
- Revenue is derived from the `booking_history` table (`SUM(fee)` over `BOOKED` rows) rather
  than a separate counter, so it can never drift out of sync with actual bookings.
- Admin auth is a deliberately simple bearer-token scheme suitable for an academic demo; the
  README calls this out so you can explain the tradeoff if asked (a production system would use
  Spring Security with hashed passwords and a real user table).
