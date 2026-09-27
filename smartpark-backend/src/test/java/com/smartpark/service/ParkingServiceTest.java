package com.smartpark.service;

import com.smartpark.dto.BookingRequest;
import com.smartpark.exception.SlotUnavailableException;
import com.smartpark.model.ParkingSlot;
import com.smartpark.model.SlotStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Verifies the business rules preserved from the original console app:
 * availability, fee calculation, occupancy, and the AI recommendation order.
 */
@SpringBootTest
@ActiveProfiles("test")
class ParkingServiceTest {

    @Autowired
    private ParkingService parkingService;

    @BeforeEach
    void resetAllSlotsToAvailable() {
        for (ParkingSlot slot : parkingService.getAllSlots()) {
            if (slot.getStatus() == SlotStatus.BOOKED) {
                if (slot.getActiveSessionId() != null) {
                    parkingService.endParkingSession(slot.getId(), null);
                } else {
                    parkingService.cancelBooking(slot.getId());
                }
            } else if (slot.getStatus() == SlotStatus.MAINTENANCE) {
                parkingService.unblockSlot(slot.getId());
            }
        }
    }

    private BookingRequest request(String name, String vehicle, int hours) {
        BookingRequest r = new BookingRequest();
        r.setCustomerName(name);
        r.setVehicleNumber(vehicle);
        r.setDurationHours(hours);
        return r;
    }

    @Test
    void bookingASlotCalculatesFeeAsDurationTimesRate() {
        ParkingSlot slot = parkingService.bookSlot("P1", request("Rahul Sharma", "DL-01-AB-1234", 3));
        assertEquals(SlotStatus.BOOKED, slot.getStatus());
        assertEquals(90.0, slot.getFee()); // 3 hours * 30/hour
    }

    @Test
    void cannotBookAnAlreadyBookedSlot() {
        parkingService.bookSlot("P2", request("A", "DL-01-AA-0001", 1));
        assertThrows(SlotUnavailableException.class,
                () -> parkingService.bookSlot("P2", request("B", "DL-01-AA-0002", 1)));
    }

    @Test
    void cancellingReturnsTheSlotToAvailable() {
        parkingService.bookSlot("P3", request("A", "DL-01-AA-0003", 2));
        ParkingSlot cancelled = parkingService.cancelBooking("P3");
        assertEquals(SlotStatus.AVAILABLE, cancelled.getStatus());
        assertNull(cancelled.getCustomerName());
    }

    @Test
    void blockedSlotCannotBeBooked() {
        parkingService.blockSlot("P4");
        assertThrows(SlotUnavailableException.class,
                () -> parkingService.bookSlot("P4", request("A", "DL-01-AA-0004", 1)));
    }

    @Test
    void aiRecommendsFirstAvailableSlotInOrder() {
        parkingService.bookSlot("P1", request("A", "V1", 1));
        parkingService.blockSlot("P2");
        var rec = parkingService.getAiRecommendation();
        assertEquals("P3", rec.getRecommendedSlotId());
    }

    @Test
    void occupancyRateReflectsBookedAndBlockedSlots() {
        parkingService.bookSlot("P1", request("A", "V1", 1)); // 1 booked
        parkingService.blockSlot("P2");                       // 1 blocked
        var stats = parkingService.getDashboardStats();
        assertEquals(25.0, stats.getOccupancyRate(), 0.001); // (1+1)/8 * 100
    }

    @Test
    void durationExceedingMaxHoursThrowsException() {
        assertThrows(IllegalArgumentException.class,
                () -> parkingService.bookSlot("P1", request("A", "V1", 25)));
    }

    @Test
    void cannotBlockAnAlreadyBookedSlot() {
        parkingService.bookSlot("P5", request("Rahul", "DL-01-AB-1234", 2));
        assertThrows(SlotUnavailableException.class,
                () -> parkingService.blockSlot("P5"));
    }

    @Test
    void historyRecordsBookCancelBlockAndUnblock() {
        parkingService.bookSlot("P6", request("Rahul", "DL-01-AB-1234", 2));
        parkingService.cancelBooking("P6");
        parkingService.blockSlot("P7");
        parkingService.unblockSlot("P7");

        var history = parkingService.getHistory(null, null, null);
        assertTrue(history.stream().anyMatch(h -> h.getSlotId().equals("P6") && h.getAction() == com.smartpark.model.HistoryAction.BOOKED));
        assertTrue(history.stream().anyMatch(h -> h.getSlotId().equals("P6") && h.getAction() == com.smartpark.model.HistoryAction.CANCELLED));
        assertTrue(history.stream().anyMatch(h -> h.getSlotId().equals("P7") && h.getAction() == com.smartpark.model.HistoryAction.BLOCKED));
        assertTrue(history.stream().anyMatch(h -> h.getSlotId().equals("P7") && h.getAction() == com.smartpark.model.HistoryAction.UNBLOCKED));
    }

    @Test
    void reservationDoesNotCreateActiveSessionOrEntryTime() {
        ParkingSlot slot = parkingService.bookSlot("P1", request("Arjun", "DL-01-AB-9999", 2), 101L);
        assertEquals(SlotStatus.BOOKED, slot.getStatus());
        assertNotNull(slot.getBookedAt());
        assertNull(slot.getEntryTime(), "Reservation must NOT set parking entry time");
        assertNull(slot.getActiveSessionId(), "Reservation must NOT create active session ID");

        var activeSessions = parkingService.getActiveSessions(101L);
        assertTrue(activeSessions.isEmpty(), "Customer must have NO active parking sessions upon reservation");
    }

    @Test
    void startParkingCreatesActiveSessionAndSetsEntryTime() {
        parkingService.bookSlot("P2", request("Arjun", "DL-01-AB-9999", 2), 102L);

        var session = parkingService.startParkingSession("P2", 102L);
        assertNotNull(session);
        assertEquals("ACTIVE", session.getStatus());
        assertEquals("P2", session.getSlotId());
        assertNotNull(session.getEntryTime());

        ParkingSlot slot = parkingService.getSlot("P2");
        assertNotNull(slot.getActiveSessionId());
        assertEquals(session.getId(), slot.getActiveSessionId());
        assertEquals(session.getEntryTime().truncatedTo(java.time.temporal.ChronoUnit.SECONDS),
                slot.getEntryTime().truncatedTo(java.time.temporal.ChronoUnit.SECONDS));

        var activeSessions = parkingService.getActiveSessions(102L);
        assertEquals(1, activeSessions.size());
        assertEquals(session.getId(), activeSessions.get(0).getId());
    }

    @Test
    void cannotCancelActiveParkingSession() {
        parkingService.bookSlot("P3", request("Arjun", "DL-01-AB-9999", 2), 103L);
        parkingService.startParkingSession("P3", 103L);

        // Attempting to cancel an ACTIVE session must be rejected
        assertThrows(SlotUnavailableException.class, () ->
                parkingService.cancelBooking("P3", 103L));
    }

    @Test
    void duplicateActiveSessionIsRejected() {
        parkingService.bookSlot("P4", request("Arjun", "DL-01-AB-9999", 2), 104L);
        parkingService.startParkingSession("P4", 104L);

        // Attempting to start parking again on same slot must be rejected
        assertThrows(SlotUnavailableException.class, () ->
                parkingService.startParkingSession("P4", 104L));

        // Customer cannot start another active session while one is running
        parkingService.bookSlot("P5", request("Arjun", "DL-01-AB-9999", 2), 104L);
        assertThrows(SlotUnavailableException.class, () ->
                parkingService.startParkingSession("P5", 104L));
    }

    @Test
    void endParkingSessionCompletesAndCalculatesBill() {
        parkingService.bookSlot("P6", request("Arjun", "DL-01-AB-9999", 2), 105L);
        parkingService.startParkingSession("P6", 105L);

        var receipt = parkingService.endParkingSession("P6", 105L);
        assertNotNull(receipt);
        assertEquals("COMPLETED", receipt.getStatus());
        assertTrue(receipt.getFinalFee() >= 30.0);
        assertEquals("P6", receipt.getSlotId());

        ParkingSlot slot = parkingService.getSlot("P6");
        assertEquals(SlotStatus.AVAILABLE, slot.getStatus());
        assertNull(slot.getActiveSessionId());
        assertNull(slot.getEntryTime());
    }
}
