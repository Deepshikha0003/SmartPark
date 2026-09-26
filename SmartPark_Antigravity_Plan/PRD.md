# SmartPark — Product Requirements Document

## 1. Product
**Name:** SmartPark
**Type:** Smart Parking Management System
**Target:** College/demo-ready local parking management application

## 2. Problem
Parking operators and drivers need a simple way to see slot availability, reserve a slot, calculate parking cost, manage occupied/maintenance slots, and review parking activity. Manual management can cause double booking, stale availability, poor record keeping, and unclear revenue information.

## 3. Proposed solution
SmartPark provides a browser-based dashboard backed by Spring Boot and MySQL. The browser displays live data from the backend. The backend owns slot state, bookings, history, revenue calculations, and admin controls.

## 4. Primary users
### Customer/Driver
Needs to:
- See current parking availability.
- Select an available slot.
- Enter name and vehicle number.
- Select parking duration.
- See calculated fee before confirmation.
- Receive a booking confirmation and booking ID.
- Cancel an active booking.
- View booking history.
- Receive a smart slot recommendation.

### Admin/Parking Operator
Needs to:
- Sign in.
- View operational statistics.
- See revenue and booking metrics.
- Block a slot for maintenance.
- Unblock a maintenance slot.
- Review booking/history information.
- Log out securely.

## 5. Core functional requirements
### FR-01 Live slots
Frontend must load slots from `GET /api/slots` and render AVAILABLE, BOOKED, and MAINTENANCE states.

### FR-02 Booking
Customer submits name, vehicle number, and duration. Frontend calls `POST /api/slots/{id}/book`. Backend validates and persists the booking.

### FR-03 Fee calculation
Fee = duration hours × ₹30. Backend is authoritative.

### FR-04 Cancellation
Customer can cancel an active booking through the backend. Slot becomes available and history records the cancellation.

### FR-05 History
Frontend loads booking/maintenance history from `GET /api/history` and displays useful filters/search.

### FR-06 Dashboard
Dashboard should show total slots, available slots, occupied/booked slots, maintenance slots, occupancy, bookings, and revenue where supported by the API.

### FR-07 Smart recommendation
`GET /api/ai/recommendation` provides traffic level, message, recommended slot, and reason. This is rule-based, not machine learning.

### FR-08 Admin authentication
Admin uses `POST /api/admin/login`, stores the returned token only for the current session, sends `Authorization: Bearer <token>` to protected endpoints, and logs out through the API.

### FR-09 Maintenance
Admin can block an available slot and unblock a maintenance slot. Booked slots cannot be blocked.

### FR-10 Persistence
Reloading the browser must not reset business state. A second browser window should observe the same backend/database state after refresh.

## 6. Important business rules
- P1–P8 are the initial parking slots.
- ₹30/hour.
- Duration must be positive and no more than 24 hours.
- A BOOKED or MAINTENANCE slot cannot be booked.
- A BOOKED slot cannot be blocked.
- Only an authenticated admin can block/unblock slots and access admin revenue.
- Backend/database is the authoritative source of state.
- Physical occupancy should mean BOOKED slots. Maintenance is reported separately.

## 7. Demo success scenario
1. Start MySQL.
2. Start Spring Boot.
3. Open the frontend.
4. Dashboard shows P1–P8.
5. Book P1 for Rahul Sharma, vehicle DL-01-AB-1234, 2 hours.
6. UI immediately shows P1 as BOOKED and ₹60 fee.
7. Refresh browser; P1 remains BOOKED.
8. Open a second browser/window; P1 is also BOOKED.
9. Cancel P1; slot becomes AVAILABLE.
10. Log in as admin.
11. Block P3; P3 becomes MAINTENANCE.
12. Unblock P3; P3 becomes AVAILABLE.
13. Dashboard/history/revenue reflect the operations.

## 8. Out of scope for today's demo
- Online payment gateway
- Real parking sensors/IoT
- License plate recognition
- Mobile application
- Machine learning model
- SMS/WhatsApp gateway
- Cloud deployment
- Multi-location enterprise support

## 9. Future enhancements
- Customer accounts and profiles
- QR-based entry/exit
- Advance time-slot reservations
- Real-time IoT sensors
- ML-based demand forecasting
- Payment integration
- Multiple parking locations
- Notifications
