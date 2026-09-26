package com.smartpark.controller;

import com.smartpark.dto.AdminLoginRequest;
import com.smartpark.dto.AdminLoginResponse;
import com.smartpark.dto.RevenueDetailResponse;
import com.smartpark.model.ParkingSlot;
import com.smartpark.service.AdminAuthService;
import com.smartpark.service.ParkingService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminAuthService adminAuthService;
    private final ParkingService parkingService;

    public AdminController(AdminAuthService adminAuthService, ParkingService parkingService) {
        this.adminAuthService = adminAuthService;
        this.parkingService = parkingService;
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
}
