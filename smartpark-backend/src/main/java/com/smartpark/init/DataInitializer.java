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
    private final com.smartpark.repository.PricingConfigRepository pricingRepository;
    private final org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

    @Value("${parking.total-slots:8}")
    private int totalSlots;

    @Value("${parking.rate-per-hour:30}")
    private double defaultRatePerHour;

    @Value("${spring.profiles.active:default}")
    private String activeProfile;

    @Value("${admin.username:admin}")
    private String adminUsername;

    @Value("${admin.password:admin123}")
    private String adminPassword;

    public DataInitializer(ParkingSlotRepository slotRepository,
                           UserRepository userRepository,
                           PasswordService passwordService,
                           com.smartpark.repository.PricingConfigRepository pricingRepository,
                           org.springframework.jdbc.core.JdbcTemplate jdbcTemplate) {
        this.slotRepository = slotRepository;
        this.userRepository = userRepository;
        this.passwordService = passwordService;
        this.pricingRepository = pricingRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(String... args) {
        migrateSchema();
        cleanCheckConstraints();
        seedSlots();
        seedUsers();
        seedPricing();
    }

    private void migrateSchema() {
        try {
            jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_otp_hash VARCHAR(128)");
            jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_otp_expiry TIMESTAMP");
            jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS otp_failed_attempts INT DEFAULT 0");
            jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS last_otp_sent_at TIMESTAMP");
        } catch (Exception ignored) {
        }
    }

    private void cleanCheckConstraints() {
        try {
            jdbcTemplate.execute("ALTER TABLE booking_history DROP CONSTRAINT IF EXISTS CONSTRAINT_A");
        } catch (Exception ignored) {
        }
        try {
            List<String> checkConstraints = jdbcTemplate.queryForList(
                    "SELECT CONSTRAINT_NAME FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE UPPER(TABLE_NAME) = 'BOOKING_HISTORY' AND CONSTRAINT_TYPE = 'CHECK'",
                    String.class
            );
            for (String cName : checkConstraints) {
                jdbcTemplate.execute("ALTER TABLE booking_history DROP CONSTRAINT IF EXISTS " + cName);
            }
        } catch (Exception ignored) {
        }
    }

    private void seedPricing() {
        if (!pricingRepository.existsById("DEFAULT")) {
            pricingRepository.save(new com.smartpark.model.PricingConfig(
                    "DEFAULT", defaultRatePerHour, defaultRatePerHour, "PER_STARTED_HOUR", "₹" + (int)defaultRatePerHour + " / started hour"
            ));
        }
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
        boolean isProd = activeProfile != null && (activeProfile.contains("prod") || activeProfile.contains("production"));

        // Admin User Bootstrap
        String adminEmail = (adminUsername != null && adminUsername.contains("@"))
                ? adminUsername.trim()
                : "admin@smartpark.com";

        if (!userRepository.existsByRole(UserRole.ADMIN)) {
            String initialPass = (adminPassword != null && !adminPassword.isBlank()) ? adminPassword : "admin123";
            String hash = passwordService.hashPassword(initialPass);
            User admin = new User("System Administrator", adminEmail, hash, "bcrypt", UserRole.ADMIN);
            admin.setEmailVerified(true);
            userRepository.save(admin);
        }

        // Demo customer is strictly disabled in production
        if (!isProd) {
            if (!userRepository.existsByEmailIgnoreCase("rahul@gmail.com")) {
                String hash = passwordService.hashPassword("customer123");
                User customer = new User("Rahul Verma", "rahul@gmail.com", hash, "bcrypt", UserRole.CUSTOMER);
                customer.setEmailVerified(true);
                userRepository.save(customer);
            } else {
                userRepository.findByEmailIgnoreCase("rahul@gmail.com").ifPresent(customer -> {
                    if (!customer.isEmailVerified()) {
                        customer.setEmailVerified(true);
                        userRepository.save(customer);
                    }
                });
            }
        }
    }
}
