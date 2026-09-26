package com.smartpark.controller;

import com.smartpark.dto.DashboardStatsResponse;
import com.smartpark.service.ParkingService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final ParkingService parkingService;

    public DashboardController(ParkingService parkingService) {
        this.parkingService = parkingService;
    }

    /** GET /api/dashboard/stats - the 6 dashboard stat cards, computed live. */
    @GetMapping("/stats")
    public DashboardStatsResponse getStats() {
        return parkingService.getDashboardStats();
    }
}
