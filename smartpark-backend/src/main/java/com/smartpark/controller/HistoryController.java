package com.smartpark.controller;

import com.smartpark.model.BookingHistory;
import com.smartpark.model.HistoryAction;
import com.smartpark.service.ParkingService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/history")
public class HistoryController {

    private final ParkingService parkingService;
    private final com.smartpark.service.AuthService authService;

    public HistoryController(ParkingService parkingService, com.smartpark.service.AuthService authService) {
        this.parkingService = parkingService;
        this.authService = authService;
    }

    /**
     * GET /api/history
     * Protected: requires authenticated session. Customers receive only their own history; admins receive full audit trail.
     */
    @GetMapping
    public List<BookingHistory> getHistory(
            @RequestParam(required = false) HistoryAction action,
            @RequestParam(required = false) String slotId,
            @RequestParam(required = false) String search,
            @org.springframework.web.bind.annotation.RequestHeader(value = "Authorization", required = false) String authHeader) {
        String token = (authHeader != null && authHeader.startsWith("Bearer ")) ? authHeader.substring(7).trim() : null;
        com.smartpark.model.User user = authService.resolveUser(token);
        if (user == null) {
            throw new com.smartpark.exception.UnauthorizedException("Authentication required to view parking history.");
        }
        if (authService.isAdmin(token)) {
            return parkingService.getHistory(action, slotId, search);
        }
        return parkingService.getCustomerHistory(user.getId());
    }
}
