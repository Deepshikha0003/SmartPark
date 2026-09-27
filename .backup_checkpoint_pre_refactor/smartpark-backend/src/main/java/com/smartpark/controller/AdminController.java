package com.smartpark.controller;

import com.smartpark.dto.AdminLoginRequest;
import com.smartpark.dto.AdminLoginResponse;
import com.smartpark.dto.RevenueDetailResponse;
import com.smartpark.dto.UserResponse;
import com.smartpark.model.BookingHistory;
import com.smartpark.model.HistoryAction;
import com.smartpark.model.ParkingSlot;
import com.smartpark.model.SlotStatus;
import com.smartpark.model.UserRole;
import com.smartpark.repository.UserRepository;
import com.smartpark.service.AdminAuthService;
import com.smartpark.service.ParkingService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminAuthService adminAuthService;
    private final ParkingService parkingService;
    private final UserRepository userRepository;

    public AdminController(AdminAuthService adminAuthService, ParkingService parkingService, UserRepository userRepository) {
        this.adminAuthService = adminAuthService;
        this.parkingService = parkingService;
        this.userRepository = userRepository;
    }

    /** POST /api/admin/login - public. Returns a bearer token on success. */
    @PostMapping("/login")
    public AdminLoginResponse login(@Valid @RequestBody AdminLoginRequest request) {
        String token = adminAuthService.login(request.getUsername(), request.getPassword());
        return new AdminLoginResponse(token, adminAuthService.getTokenTtlSeconds());
    }

    /** POST /api/admin/logout - invalidates the given bearer token. */
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@RequestHeader(value = "Authorization", required = false) String header) {
        String token = (header != null && header.startsWith("Bearer ")) ? header.substring(7) : null;
        adminAuthService.logout(token);
        return ResponseEntity.noContent().build();
    }

    /** GET /api/admin/revenue - protected. Total revenue + booking breakdown. */
    @GetMapping("/revenue")
    public RevenueDetailResponse getRevenue() {
        return parkingService.getRevenueDetail();
    }

    /** GET /api/admin/customers - protected. List of registered customers. */
    @GetMapping("/customers")
    public List<UserResponse> getCustomers() {
        return userRepository.findByRole(UserRole.CUSTOMER).stream()
                .map(UserResponse::fromUser)
                .toList();
    }

    /** GET /api/admin/bookings - protected. List of all active slot bookings. */
    @GetMapping("/bookings")
    public List<ParkingSlot> getActiveBookings() {
        return parkingService.getAllSlots().stream()
                .filter(s -> s.getStatus() == SlotStatus.BOOKED)
                .toList();
    }

    /** GET /api/admin/history - protected. Full audit trail. */
    @GetMapping("/history")
    public List<BookingHistory> getHistory(
            @RequestParam(required = false) HistoryAction action,
            @RequestParam(required = false) String slotId,
            @RequestParam(required = false) String search) {
        return parkingService.getHistory(action, slotId, search);
    }

    /** POST /api/admin/slots/{id}/block - protected. Fails if the slot has an active booking. */
    @PostMapping("/slots/{id}/block")
    public ParkingSlot blockSlot(@PathVariable String id) {
        return parkingService.blockSlot(id.toUpperCase());
    }

    /** POST /api/admin/slots/{id}/unblock - protected. */
    @PostMapping("/slots/{id}/unblock")
    public ParkingSlot unblockSlot(@PathVariable String id) {
        return parkingService.unblockSlot(id.toUpperCase());
    }

    /** POST /api/admin/slots/{id}/cancel - protected. Admin override cancel. */
    @PostMapping("/slots/{id}/cancel")
    public ParkingSlot adminCancelBooking(@PathVariable String id) {
        return parkingService.cancelBooking(id.toUpperCase(), null);
    }

    /** GET /api/admin/pricing - protected. View current pricing configuration. */
    @GetMapping("/pricing")
    public com.smartpark.model.PricingConfig getPricing() {
        return parkingService.getPricingService().getPricing();
    }

    /** POST /api/admin/pricing - protected. Update pricing configuration. */
    @PostMapping("/pricing")
    public com.smartpark.model.PricingConfig updatePricing(@Valid @RequestBody com.smartpark.dto.PricingDto dto) {
        return parkingService.getPricingService().updatePricing(dto);
    }
}
