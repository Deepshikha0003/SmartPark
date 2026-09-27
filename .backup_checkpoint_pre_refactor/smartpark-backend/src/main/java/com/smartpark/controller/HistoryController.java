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

    public HistoryController(ParkingService parkingService) {
        this.parkingService = parkingService;
    }

    /**
     * GET /api/history?action=BOOKED&slotId=P2&search=rahul
     * All filters are optional and can be combined.
     */
    @GetMapping
    public List<BookingHistory> getHistory(
            @RequestParam(required = false) HistoryAction action,
            @RequestParam(required = false) String slotId,
            @RequestParam(required = false) String search) {
        return parkingService.getHistory(action, slotId, search);
    }
}
