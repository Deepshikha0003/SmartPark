package com.smartpark.controller;

import com.smartpark.dto.BookingRequest;
import com.smartpark.model.ParkingSlot;
import com.smartpark.model.User;
import com.smartpark.service.AuthService;
import com.smartpark.service.ParkingService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/slots")
public class SlotController {

    private final ParkingService parkingService;
    private final AuthService authService;

    public SlotController(ParkingService parkingService, AuthService authService) {
        this.parkingService = parkingService;
        this.authService = authService;
    }

    /** GET /api/slots - the live parking map (all 8 slots, current state). */
    @GetMapping
    public List<ParkingSlot> getAllSlots() {
        return parkingService.getAllSlots();
    }

    /** GET /api/slots/{id} - a single slot's details. */
    @GetMapping("/{id}")
    public ParkingSlot getSlot(@PathVariable String id) {
        return parkingService.getSlot(id.toUpperCase());
    }

    /** POST /api/slots/{id}/book - books a slot. Fails if already booked or blocked. */
    @PostMapping("/{id}/book")
    public ParkingSlot bookSlot(@PathVariable String id,
                                @Valid @RequestBody BookingRequest request,
                                @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long userId = null;
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7).trim();
            User user = authService.resolveUser(token);
            if (user != null) {
                userId = user.getId();
                if (request.getCustomerName() == null || request.getCustomerName().isBlank()) {
                    request.setCustomerName(user.getName());
                }
            }
        }
        return parkingService.bookSlot(id.toUpperCase(), request, userId);
    }

    /** POST /api/slots/{id}/start - starts an active parking session for a reserved slot. */
    @PostMapping({"/{id}/start", "/{id}/checkin"})
    public com.smartpark.model.ParkingSession startParkingSession(@PathVariable String id,
                                                                 @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long userId = null;
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7).trim();
            User user = authService.resolveUser(token);
            if (user != null) {
                userId = user.getId();
            }
        }
        return parkingService.startParkingSession(id.toUpperCase(), userId);
    }

    /** POST /api/slots/{id}/cancel - cancels an active booking on a slot with ownership check. */
    @PostMapping("/{id}/cancel")
    public ParkingSlot cancelBooking(@PathVariable String id,
                                     @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long userId = null;
        boolean isAdmin = false;
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7).trim();
            User user = authService.resolveUser(token);
            if (user != null) {
                if (authService.isAdmin(token)) {
                    isAdmin = true;
                } else {
                    userId = user.getId();
                }
            }
        }
        ParkingSlot slot = parkingService.getSlot(id.toUpperCase());
        if (slot.getUserId() != null && !isAdmin && (userId == null || !slot.getUserId().equals(userId))) {
            throw new com.smartpark.exception.UnauthorizedException("Authentication required. You can only cancel your own bookings.");
        }
        return parkingService.cancelBooking(id.toUpperCase(), userId);
    }

    /** POST /api/slots/{id}/end - ends an active parking session with ownership check. */
    @PostMapping("/{id}/end")
    public com.smartpark.dto.SessionReceiptResponse endParkingSession(
            @PathVariable String id,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long userId = null;
        boolean isAdmin = false;
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7).trim();
            User user = authService.resolveUser(token);
            if (user != null) {
                if (authService.isAdmin(token)) {
                    isAdmin = true;
                } else {
                    userId = user.getId();
                }
            }
        }
        ParkingSlot slot = parkingService.getSlot(id.toUpperCase());
        if (slot.getUserId() != null && !isAdmin && (userId == null || !slot.getUserId().equals(userId))) {
            throw new com.smartpark.exception.UnauthorizedException("Authentication required. You can only end your own parking sessions.");
        }
        return parkingService.endParkingSession(id.toUpperCase(), userId);
    }

    /** GET /api/slots/pricing - public pricing configuration. */
    @GetMapping("/pricing")
    public com.smartpark.model.PricingConfig getPricing() {
        return parkingService.getPricingService().getPricing();
    }
}
