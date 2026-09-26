# SmartPark — Multi-User Smart Parking Management System

A production-style, demo-ready full-stack Smart Parking Management application developed for college presentation and evaluation.

The system features a **Spring Boot 3 REST API** backend as the authoritative single source of truth, persistent database storage, pessimistic locking for concurrency safety, salted password hashing, complete customer data isolation, and a responsive web application featuring clearly separated **Public**, **Customer**, and **Admin** portals.

---

## 1. Core Architecture & Product Structure

SmartPark is architected with three clearly separated areas:

```text
                                  SMARTPARK PLATFORM
                                           │
         ┌─────────────────────────────────┼─────────────────────────────────┐
         ▼                                 ▼                                 ▼
    PUBLIC AREA                     CUSTOMER PORTAL                    ADMIN CONSOLE
     Route: /                    Routes: /customer/*                Routes: /admin/*
 ┌──────────────────────┐        ┌───────────────────────────┐      ┌───────────────────────────┐
 │ • Value Proposition  │        │ • Personal Dashboard      │      │ • Total Capacity KPIs     │
 │ • Problem Statement  │        │ • Live Slot Grid (P1..P8) │      │ • Slot Maintenance Matrix │
 │ • How It Works       │        │ • Reservation Flow (₹30/h)│      │ • Block/Unblock Controls  │
 │ • Live Slot Counters │        │ • Active Bookings List    │      │ • Active Bookings Audit   │
 │ • Customer Sign In   │        │ • Personal History Audit  │      │ • Registered Customers    │
 │ • Customer Sign Up   │        │ • Customer Profile        │      │ • Realized Revenue Stats  │
 │ • Subtle Admin Entry │        │ • Secure Logout           │      │ • Admin Logout            │
 └──────────────────────┘        └───────────────────────────┘      └───────────────────────────┘
```

---

## 2. Quick Start

### Prerequisites
- **Java 17+** (e.g. Java 17, 21, or 25)
- **Maven 3.8+**
- **Modern Web Browser** (Chrome, Edge, Firefox, Safari)
- *Optional:* MySQL 8+ (defaults automatically to disk-persisted database with zero setup required).

### Running the Project

#### Option A — One-Click (Windows)
Double-click `run-backend.bat` in the project root folder.

#### Option B — From Terminal
```powershell
cd smartpark-backend
mvn clean package -DskipTests=true
java -jar target/smartpark-backend.jar --spring.profiles.active=local
```
*(If MySQL is running on `localhost:3306` with database `smartpark` created, omit `--spring.profiles.active=local` to connect directly to MySQL).*

### Accessing the Portals
Once the backend is started (`Tomcat started on port 8080`):
- **Public Landing Page:** [http://localhost:8080/](http://localhost:8080/)
- **Customer Sign In:** [http://localhost:8080/login](http://localhost:8080/login)
- **Customer Registration:** [http://localhost:8080/register](http://localhost:8080/register)
- **Customer Portal:** [http://localhost:8080/customer](http://localhost:8080/customer)
- **Admin Portal Login:** [http://localhost:8080/admin/login](http://localhost:8080/admin/login)
- **Admin Dashboard:** [http://localhost:8080/admin/dashboard](http://localhost:8080/admin/dashboard)

---

## 3. Demo Credentials

### Default Demo Accounts Seeded in Database:
- **Demo Customer Account:**
  - **Email:** `rahul@gmail.com`
  - **Password:** `customer123`
- **Demo Administrator Account:**
  - **Username / Email:** `admin` or `admin@smartpark.com`
  - **Password:** `admin123`

---

## 4. College Presentation Demo Walkthrough

### Part 1: Public Landing Page
1. Open [http://localhost:8080/](http://localhost:8080/).
2. Notice the modern landing page explaining the campus parking problem, How It Works, platform features, and live availability preview.
3. Observe that private customer data, revenue, and admin controls are completely absent from the guest view.

### Part 2: Customer Registration & Login
1. Click **Sign Up** (or go to `/register`).
2. Register a new student/customer (e.g. `Aarav Sharma`, `aarav@campus.edu`, password `secret123`).
3. You are automatically signed in and redirected to the **Customer Portal** at `/customer`.

### Part 3: Finding & Booking Parking
1. On the Customer Dashboard, notice the **Smart Rule-Based Recommendation** card suggesting the nearest available slot (e.g. `P1`).
2. Click **Find & Book** in the navigation bar to view slots `P1` through `P8`.
3. Click **Book This Slot** on slot `P1`.
4. Enter vehicle number: `KA-01-AB-1234` and select duration: `3 Hours`.
5. Notice the live rate calculation: **3 hrs × ₹30 = ₹90**.
6. Click **Confirm & Reserve Slot**.
7. A booking receipt appears with slot, vehicle, duration, fee, and status.

### Part 4: Concurrency Protection & Persistence
1. Open a second browser tab (or incognito window) and try to book `P1`.
2. Notice the system immediately displays a conflict notification: `"Slot P1 is already booked"`.
3. Refresh the page: the booking persists in the database.

### Part 5: Customer Data Isolation
1. Go to **My Bookings** (`/customer/bookings`): your active booking on `P1` is visible with vehicle, fee, and cancel action.
2. Go to **My History** (`/customer/history`): the `BOOKED` audit record is visible.
3. Open an Incognito window, register a second customer (`Customer B`), and log in:
   - Customer B's **My Bookings** is empty.
   - Customer B's **My History** is empty.
   - Customer B cannot view or cancel Customer A's reservation.

### Part 6: Customer Cancellation
1. Under Customer A's **My Bookings**, click **Cancel Reservation** on `P1`.
2. Slot `P1` transitions back to `AVAILABLE`.
3. Check **My History**: both `BOOKED` and `CANCELLED` audit events are present with exact timestamps.

### Part 7: Admin Console & Slot Maintenance
1. Navigate to `/admin/login` (or click "Administrator Access" in the landing page footer).
2. Login with credentials `admin` / `admin123`.
3. The **Admin Console** loads with campus-wide metrics: Total Slots (8), Available, Occupied, Maintenance, and Total Revenue.
4. Under **Slot Maintenance**, click **Block Slot** on slot `P3`.
5. Slot `P3` transitions to `MAINTENANCE`.
6. Switch to the customer portal: `P3` is disabled and marked as "Under Maintenance" (booking attempts are rejected with 409 Conflict).
7. Return to Admin view and click **Unblock Slot** on `P3`: slot `P3` is restored to `AVAILABLE`.
8. View **Registered Customers** and **Revenue Analytics** for detailed platform reporting.
9. Click **Sign Out** to terminate the administrative session.

---

## 5. Security & Isolation Highlights

- **Salted Password Hashing:** User passwords are never stored in plain text. Passwords use cryptographically random 16-byte salts and SHA-256 digest hashing with constant-time verification.
- **Server-Side Authorization & Interceptors:** Admin APIs under `/api/admin/**` and customer APIs under `/api/customer/**` require valid Bearer tokens. Customer tokens cannot access admin endpoints.
- **Backend Data Isolation:** Customer queries are strictly filtered by authenticated `userId` on the server.
- **Database Concurrency Lock:** `@Lock(LockModeType.PESSIMISTIC_WRITE)` guarantees zero race conditions during slot reservations.
- **Single Source of Truth:** `localStorage` is used solely for non-business UI preferences (dark/light theme). All business data resides in the relational database.

---

## 6. Automated Verification & Tests

To execute the full test suite:
```powershell
cd smartpark-backend
mvn test
```
All 12 backend unit and integration tests run automatically:
1. `customerRegistrationAndLoginLifecycle` — Verifies registration, password hashing, salted validation, and token resolution.
2. `customerDataIsolationTest` — Verifies Customer A and Customer B data isolation, query boundaries, and cancellation authorization.
3. `adminLoginValidatesAdminRole` — Verifies admin credentials and role rejection for customer tokens.
4. `bookingASlotCalculatesFeeAsDurationTimesRate` — Verifies fee calculation formula (`duration * ₹30`).
5. `cannotBookAnAlreadyBookedSlot` — Verifies 409 Conflict rejection for double bookings.
6. `cancellingReturnsTheSlotToAvailable` — Verifies slot lifecycle and state cleanup.
7. `blockedSlotCannotBeBooked` — Verifies maintenance slot protection.
8. `aiRecommendsFirstAvailableSlotInOrder` — Verifies rule-based topology recommendations.
9. `occupancyRateReflectsBookedAndBlockedSlots` — Verifies occupancy rate formulas.
10. `durationExceedingMaxHoursThrowsException` — Verifies max 24-hour limit.
11. `cannotBlockAnAlreadyBookedSlot` — Verifies active booking protection before maintenance.
12. `historyRecordsBookCancelBlockAndUnblock` — Verifies immutable audit trail.
