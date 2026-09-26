package com.smartpark.init;

import com.smartpark.model.ParkingSlot;
import com.smartpark.model.User;
import com.smartpark.model.UserRole;
import com.smartpark.repository.ParkingSlotRepository;
import com.smartpark.repository.UserRepository;
import com.smartpark.service.PasswordService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

@Component
public class DataInitializer implements CommandLineRunner {

    private final ParkingSlotRepository slotRepository;
    private final UserRepository userRepository;
    private final PasswordService passwordService;

    @Value("${parking.total-slots:8}")
    private int totalSlots;

    public DataInitializer(ParkingSlotRepository slotRepository,
                           UserRepository userRepository,
                           PasswordService passwordService) {
        this.slotRepository = slotRepository;
        this.userRepository = userRepository;
        this.passwordService = passwordService;
    }

    @Override
    public void run(String... args) {
        seedSlots();
        seedUsers();
    }

    private void seedSlots() {
        if (slotRepository.count() > 0) {
            return;
        }
        List<ParkingSlot> slots = new ArrayList<>();
        for (int i = 1; i <= totalSlots; i++) {
            slots.add(new ParkingSlot("P" + i));
        }
        slotRepository.saveAll(slots);
    }

    private void seedUsers() {
        // Seed Admin user
        if (!userRepository.existsByEmailIgnoreCase("admin@smartpark.com")) {
            String salt = passwordService.generateSalt();
            String hash = passwordService.hashPassword("admin123", salt);
            User admin = new User("System Administrator", "admin@smartpark.com", hash, salt, UserRole.ADMIN);
            userRepository.save(admin);
        }

        // Seed Demo Customer user
        if (!userRepository.existsByEmailIgnoreCase("rahul@gmail.com")) {
            String salt = passwordService.generateSalt();
            String hash = passwordService.hashPassword("customer123", salt);
            User customer = new User("Rahul Verma", "rahul@gmail.com", hash, salt, UserRole.CUSTOMER);
            userRepository.save(customer);
        }
    }
}
