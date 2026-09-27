package com.smartpark.controller;

import com.smartpark.dto.AiRecommendationResponse;
import com.smartpark.service.ParkingService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/ai")
public class AiController {

    private final ParkingService parkingService;

    public AiController(ParkingService parkingService) {
        this.parkingService = parkingService;
    }

    /**
     * GET /api/ai/recommendation
     * Rule-based (not machine learning) occupancy, traffic status and next-slot suggestion.
     */
    @GetMapping("/recommendation")
    public AiRecommendationResponse getRecommendation() {
        return parkingService.getAiRecommendation();
    }
}
