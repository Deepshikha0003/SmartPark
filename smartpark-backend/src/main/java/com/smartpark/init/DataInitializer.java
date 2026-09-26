package com.smartpark.init;

import com.smartpark.model.ParkingSlot;
import com.smartpark.repository.ParkingSlotRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * Runs once on application startup. If the parking_slots table is empty
 * (fresh database), it creates P1..P8, all AVAILABLE — matching
 * TOTAL_SLOTS = 8 from the original console application.
 */
@Component
public class DataInitializer implements CommandLineRunner {

    private final ParkingSlotRepository slotRepository;

    @Value("${parking.total-slots:8}")
    private int totalSlots;

    public DataInitializer(ParkingSlotRepository slotRepository) {
        this.slotRepository = slotRepository;
    }

    @Override
    public void run(String... args) {
        if (slotRepository.count() > 0) {
            return; // already seeded
        }
        List<ParkingSlot> slots = new ArrayList<>();
        for (int i = 1; i <= totalSlots; i++) {
            slots.add(new ParkingSlot("P" + i));
        }
        slotRepository.saveAll(slots);
    }
}
