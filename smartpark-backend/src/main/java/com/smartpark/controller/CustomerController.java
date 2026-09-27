package com.smartpark.controller;

import com.smartpark.dto.BookingRequest;
import com.smartpark.dto.UserResponse;
import com.smartpark.exception.UnauthorizedException;
import com.smartpark.model.BookingHistory;
import com.smartpark.model.ParkingSlot;
import com.smartpark.model.User;
import com.smartpark.service.AuthService;
import com.smartpark.service.ParkingService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/customer")
public class CustomerController {

    private final AuthService authService;
    private final ParkingService parkingService;

    public CustomerController(AuthService authService, ParkingService parkingService) {
        this.authService = authService;
        this.parkingService = parkingService;
    }

    private User requireCustomer(String authHeader) {
        String token = (authHeader != null && authHeader.startsWith("Bearer "))
                ? authHeader.substring(7).trim() : null;
        User user = authService.resolveUser(token);
        if (user == null) {
            throw new UnauthorizedException("Customer authentication required. Please log in.");
        }
        return user;
    }

    @GetMapping("/profile")
    public UserResponse getProfile(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = requireCustomer(authHeader);
        return UserResponse.fromUser(user);
    }

    @GetMapping("/slots")
    public List<ParkingSlot> getSlots(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        requireCustomer(authHeader);
        return parkingService.getAllSlots();
    }

    @GetMapping("/bookings")
    public List<ParkingSlot> getActiveBookings(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = requireCustomer(authHeader);
        return parkingService.getCustomerActiveBookings(user.getId());
    }

    @GetMapping("/history")
    public List<BookingHistory> getCustomerHistory(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = requireCustomer(authHeader);
        return parkingService.getCustomerHistory(user.getId());
    }

    @PostMapping("/slots/{id}/book")
    public ParkingSlot bookSlot(@PathVariable String id,
                                @Valid @RequestBody BookingRequest request,
                                @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = requireCustomer(authHeader);
        // Force the customer's authenticated name if request doesn't override with non-blank
        if (request.getCustomerName() == null || request.getCustomerName().isBlank()) {
            request.setCustomerName(user.getName());
        }
        return parkingService.bookSlot(id.toUpperCase(), request, user.getId());
    }

    @PostMapping({"/slots/{id}/start", "/slots/{id}/checkin"})
    public com.smartpark.model.ParkingSession startParkingSession(@PathVariable String id,
                                                                 @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = requireCustomer(authHeader);
        return parkingService.startParkingSession(id.toUpperCase(), user.getId());
    }

    @PostMapping("/slots/{id}/cancel")
    public ParkingSlot cancelBooking(@PathVariable String id,
                                     @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = requireCustomer(authHeader);
        return parkingService.cancelBooking(id.toUpperCase(), user.getId());
    }

    @PostMapping("/slots/{id}/end")
    public com.smartpark.dto.SessionReceiptResponse endParkingSession(
            @PathVariable String id,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = requireCustomer(authHeader);
        return parkingService.endParkingSession(id.toUpperCase(), user.getId());
    }

    @PostMapping("/slots/{id}/exit")
    public com.smartpark.dto.SessionReceiptResponse exitParkingSession(
            @PathVariable String id,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = requireCustomer(authHeader);
        return parkingService.endParkingSession(id.toUpperCase(), user.getId());
    }

    @GetMapping("/sessions/active")
    public List<com.smartpark.model.ParkingSession> getActiveSessions(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = requireCustomer(authHeader);
        return parkingService.getActiveSessions(user.getId());
    }

    @GetMapping("/pricing")
    public com.smartpark.model.PricingConfig getPricing() {
        return parkingService.getPricingService().getPricing();
    }

    public static class ChangePasswordReq {
        public String currentPassword;
        public String newPassword;
    }

    @PostMapping("/change-password")
    public org.springframework.http.ResponseEntity<java.util.Map<String, String>> changePassword(
            @RequestBody ChangePasswordReq req,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        User user = requireCustomer(authHeader);
        authService.changePassword(user.getId(), req.currentPassword, req.newPassword);
        return org.springframework.http.ResponseEntity.ok(java.util.Map.of("message", "Password changed successfully."));
    }
}
