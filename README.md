# SmartPark — Smart Parking Management System

A production-style, demo-ready full-stack Smart Parking Management application developed for college presentation and evaluation.

The system features a **Spring Boot 3 REST API** backend as the authoritative single source of truth, persistent database storage, pessimistic locking for concurrency safety, and a responsive web dashboard.

---

## 1. Quick Start

### Prerequisites
- **Java 17+** (Java 17 or higher, e.g. Java 25 LTS)
- **Maven 3.8+** (for building/testing)
- **Modern Web Browser** (Chrome, Edge, Firefox, Safari)
- *Optional:* MySQL 8+ (if running with an external MySQL server; otherwise a disk-persisted database is automatically used).

### Running the Project

#### Option A — One-Click (Windows)
Double-click `run-backend.bat` in the project root folder.

#### Option B — From Terminal
```powershell
cd smartpark-backend
mvn clean package
java -jar target/smartpark-backend.jar --spring.profiles.active=local
```
*(If MySQL is running on `localhost:3306` with database `smartpark` created, omit `--spring.profiles.active=local` to connect directly to MySQL).*

### Accessing the Application
Once the backend starts (`Tomcat started on port 8080`), open your browser to:
- **Web App:** [http://localhost:8080](http://localhost:8080)
- Or open `smartpark.html` directly in any browser.

---

## 2. Core Demo Walkthrough (College Presentation)

Follow these steps for a complete demonstration:

1. **Live Dashboard & Map**
   - Open [http://localhost:8080](http://localhost:8080).
   - Observe the 6 KPI cards (Total Slots: 8, Available: 8, Occupied: 0, Maintenance: 0, Occupancy: 0%, Revenue: ₹0).
   - View slots **P1 through P8**, all marked **AVAILABLE**.

2. **Customer Booking & Fee Calculation**
   - Click **Book now** on slot **P1**.
   - Enter Customer Name: `Rahul Sharma`
   - Enter Vehicle Number: `DL-01-AB-1234`
   - Select Duration: `2 hours`
   - Notice the live rate calculation: **₹30 / hour × 2 hrs = ₹60**.
   - Click **Continue to confirm**, then **Confirm booking**.
   - P1 immediately turns **BOOKED** (red) with customer and vehicle details displayed.
   - Total Revenue reflects ₹60, Occupied shows 1, and Occupancy Rate updates.

3. **Database Persistence & Multi-Browser Sync**
   - Refresh the page or open a second browser window / incognito tab.
   - P1 remains **BOOKED** across page reloads and across different browsers.

4. **Concurrency & Double-Booking Protection**
   - Try to book P1 again.
   - Notice the system rejects the booking with an error message: `"Slot P1 is already booked."`

5. **Customer Cancellation**
   - Navigate to **My Booking** or click **View details** / **Cancel booking** on P1.
   - Confirm cancellation.
   - Slot P1 immediately returns to **AVAILABLE** (green).
   - Check the **Booking History** tab: both `BOOKED` and `CANCELLED` audit events are recorded with exact timestamps.

6. **Admin Dashboard & Maintenance Controls**
   - Click **Admin** in the navigation bar.
   - Sign in using credentials:
     - **Username:** `admin`
     - **Password:** `admin123`
   - View the Admin Revenue metrics (Total Revenue, Total Bookings, Cancelled, Active, Average Booking Fee).
   - Under **Maintenance management**, click **Block slot** on **P3**.
   - Slot P3 changes to **MAINTENANCE** (amber).
   - Switch back to the public Dashboard: P3 shows as under maintenance and cannot be booked.
   - In Admin view, click **Unblock slot** on P3.
   - P3 returns to **AVAILABLE**.

7. **Rule-Based Smart Recommendation**
   - Navigate to **Smart AI Assistant**.
   - The engine displays live traffic level (`LOW TRAFFIC`, `MODERATE TRAFFIC`, or `PEAK RUSH`) based on occupancy thresholds (40% moderate, 75% peak).
   - Shows the recommended next slot in priority order (e.g. `P1`).

---

## 3. Architecture & Design Highlights

```text
Browser Client (smartpark.html)
      |
      | HTTP REST (JSON)
      v
Spring Boot 3 Backend (:8080)
   ├── Controllers (SlotController, AdminController, DashboardController, HistoryController, AiController)
   ├── Services (ParkingService, AdminAuthService)
   ├── Concurrency Control (Pessimistic Write Lock: SELECT ... FOR UPDATE)
   ├── JPA Repositories (ParkingSlotRepository, BookingHistoryRepository)
   └── Persistence (MySQL / Persistent H2 disk mode)
```

- **Backend Single Source of Truth:** Business state is stored in the database. `localStorage` is used solely for non-business UI preferences (dark mode, toast notifications).
- **Double Booking Prevention:** Uses database-level pessimistic write locking (`@Lock(LockModeType.PESSIMISTIC_WRITE)`) in transactional methods.
- **Audit Logging:** Every state transition (`BOOKED`, `CANCELLED`, `BLOCKED`, `UNBLOCKED`) is recorded immutably in `booking_history`.
- **Revenue Integrity:** Revenue is derived from historical transaction sums (`SUM(fee)` over `BOOKED` records) to avoid counter drift.
- **Admin Security:** Protected endpoints require bearer tokens issued upon validation.

---

## 4. Running Backend Tests

To run the automated test suite:
```powershell
cd smartpark-backend
mvn test
```
All 9 unit and integration tests will run and verify:
- Fee calculation (`duration * ₹30`)
- Double booking prevention
- Cancellation lifecycle
- Blocked maintenance slot rejection
- AI recommendation priority
- Occupancy rate calculation
- Max duration boundary validation (≤ 24 hours)
- Audit history logging for all four actions
