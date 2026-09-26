# SmartPark — UI/UX Design Specification

## Design goal
Make the existing SmartPark interface look like a polished real parking-management dashboard while keeping the current visual identity. Functionality and clarity are more important than decorative effects.

## 1. Main navigation
Recommended sections:
- Dashboard
- Parking / Book Parking
- My Booking
- History
- Smart Recommendation
- Admin (only when appropriate)
- Settings / theme

## 2. Dashboard
Top KPI cards:
- Total Slots
- Available
- Occupied
- Maintenance
- Occupancy Rate
- Revenue / bookings where relevant

Parking layout should clearly show P1–P8 with a strong status distinction:
- AVAILABLE — can be selected
- BOOKED — cannot be selected
- MAINTENANCE — cannot be selected

Do not rely on color alone. Include text/icon/status labels for accessibility.

## 3. Booking modal
Fields:
- Customer name
- Vehicle number
- Duration

Show live summary:
- Slot
- Rate: ₹30/hour
- Duration
- Total fee

Primary action: Confirm Booking
Secondary action: Cancel/Close

After success, show:
- Booking ID if available
- Slot
- Vehicle number
- Duration
- Amount
- Status

## 4. Notifications
Use consistent success/error/info notifications.
Examples:
- “P1 booked successfully.”
- “P1 is already booked. Please choose another slot.”
- “P3 is under maintenance.”
- “Admin session expired. Please log in again.”

Never show raw Java stack traces to users.

## 5. Admin dashboard
Admin view should prioritize:
- Total revenue
- Total bookings
- Active bookings
- Cancelled bookings
- Average booking amount
- Occupancy
- Maintenance count

Maintenance controls should have clear confirmation before destructive/state-changing actions.

## 6. History
Display:
- Date/time
- Slot
- Action
- Customer
- Vehicle
- Duration
- Fee

Filters/search should work through backend query parameters where supported.

## 7. Smart Recommendation
Use a compact card:
```text
SMART RECOMMENDATION
Traffic: MODERATE TRAFFIC
Recommended: P4
Reason: P4 is currently available.
```

Label it as a rule-based smart recommendation, not machine learning.

## 8. Responsive behavior
Desktop is the primary college-demo target, but the UI should remain usable on smaller screens.
- Sidebar collapses cleanly.
- KPI cards wrap.
- Parking grid remains readable.
- Booking modal fits small screens.
- Tables can scroll horizontally rather than breaking the layout.

## 9. Visual rules
- Preserve existing polished dashboard styling where it already works.
- Use consistent spacing, border radius, typography, and icon treatment.
- Avoid excessive animations.
- Keep contrast accessible.
- Do not introduce a completely different visual theme during the integration phase.

## 10. Empty/loading/error states
Every API-driven section should have:
- Loading state
- Empty state
- Error state

Example:
“Unable to load parking slots. Check that SmartPark backend is running on port 8080.”

## 11. Demo UX
The first 30 seconds should make the project understandable:
1. Dashboard shows live slots.
2. User clicks an available slot.
3. Booking modal calculates fee.
4. Confirmation changes the slot to BOOKED.
5. Admin can later demonstrate maintenance and revenue.
