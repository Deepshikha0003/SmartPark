package com.smartpark.controller;

import com.smartpark.dto.BookingRequest;
import com.smartpark.model.ParkingSlot;
import com.smartpark.service.ParkingService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/slots")
public class SlotController {

    private final ParkingService parkingService;

    public SlotController(ParkingService parkingService) {
        this.parkingService = parkingService;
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
    public ParkingSlot bookSlot(@PathVariable String id, @Valid @RequestBody BookingRequest request) {
        return parkingService.bookSlot(id.toUpperCase(), request);
    }

    /** POST /api/slots/{id}/cancel - cancels an active booking on a slot. */
    @PostMapping("/{id}/cancel")
    public ParkingSlot cancelBooking(@PathVariable String id) {
        return parkingService.cancelBooking(id.toUpperCase());
    }
}
