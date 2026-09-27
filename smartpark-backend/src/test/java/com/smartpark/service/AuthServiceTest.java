package com.smartpark.service;

import com.smartpark.dto.AuthRequest;
import com.smartpark.dto.AuthResponse;
import com.smartpark.dto.BookingRequest;
import com.smartpark.dto.RegisterRequest;
import com.smartpark.dto.RegisterResponse;
import com.smartpark.exception.UnauthorizedException;
import com.smartpark.model.BookingHistory;
import com.smartpark.model.ParkingSlot;
import com.smartpark.model.SlotStatus;
import com.smartpark.model.User;
import com.smartpark.model.UserRole;
import com.smartpark.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class AuthServiceTest {

    @Autowired
    private AuthService authService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ParkingService parkingService;

    @BeforeEach
    void resetSlots() {
        for (ParkingSlot slot : parkingService.getAllSlots()) {
            if (slot.getStatus() == SlotStatus.BOOKED) {
                if (slot.getActiveSessionId() != null) {
                    parkingService.endParkingSession(slot.getId(), null);
                } else {
                    parkingService.cancelBooking(slot.getId());
                }
            } else if (slot.getStatus() == SlotStatus.MAINTENANCE) {
                parkingService.unblockSlot(slot.getId());
            }
        }
    }

    @Test
    void customerRegistrationAndLoginLifecycle() {
        String email = "testuser_" + System.currentTimeMillis() + "@smartpark.edu";
        RegisterRequest registerReq = new RegisterRequest("Test Student", email, "secret123");
        RegisterResponse registerRes = authService.register(registerReq);

        assertTrue(registerRes.isEmailVerificationRequired());
        assertEquals(email, registerRes.getEmail());

        // Unverified user cannot log in
        assertThrows(UnauthorizedException.class, () ->
                authService.login(new AuthRequest(email, "secret123")));

        // Verify user email
        User u = userRepository.findByEmailIgnoreCase(email).orElseThrow();
        u.setEmailVerified(true);
        userRepository.save(u);

        // Login with same credentials
        AuthRequest loginReq = new AuthRequest(email, "secret123");
        AuthResponse loginRes = authService.login(loginReq);
        assertNotNull(loginRes.getToken());

        // Resolve user
        User user = authService.resolveUser(loginRes.getToken());
        assertNotNull(user);
        assertEquals(email, user.getEmail());

        // Invalid password fails
        assertThrows(UnauthorizedException.class, () ->
                authService.login(new AuthRequest(email, "wrongpassword")));
    }

    @Test
    void customerDataIsolationTest() {
        // Create Customer A
        String emailA = "customera_" + System.currentTimeMillis() + "@smartpark.edu";
        authService.register(new RegisterRequest("Customer A", emailA, "pass123"));
        User userRecordA = userRepository.findByEmailIgnoreCase(emailA).orElseThrow();
        userRecordA.setEmailVerified(true);
        userRepository.save(userRecordA);
        AuthResponse userA = authService.login(new AuthRequest(emailA, "pass123"));

        // Create Customer B
        String emailB = "customerb_" + System.currentTimeMillis() + "@smartpark.edu";
        authService.register(new RegisterRequest("Customer B", emailB, "pass123"));
        User userRecordB = userRepository.findByEmailIgnoreCase(emailB).orElseThrow();
        userRecordB.setEmailVerified(true);
        userRepository.save(userRecordB);
        AuthResponse userB = authService.login(new AuthRequest(emailB, "pass123"));

        // Customer A books P1
        BookingRequest reqA = new BookingRequest();
        reqA.setCustomerName("Customer A");
        reqA.setVehicleNumber("KA01AA1111");
        reqA.setDurationHours(2);
        parkingService.bookSlot("P1", reqA, userA.getUser().getId());

        // Customer B books P2
        BookingRequest reqB = new BookingRequest();
        reqB.setCustomerName("Customer B");
        reqB.setVehicleNumber("KA01BB2222");
        reqB.setDurationHours(3);
        parkingService.bookSlot("P2", reqB, userB.getUser().getId());

        // Check active bookings isolation
        List<ParkingSlot> bookingsA = parkingService.getCustomerActiveBookings(userA.getUser().getId());
        List<ParkingSlot> bookingsB = parkingService.getCustomerActiveBookings(userB.getUser().getId());

        assertEquals(1, bookingsA.size());
        assertEquals("P1", bookingsA.get(0).getId());

        assertEquals(1, bookingsB.size());
        assertEquals("P2", bookingsB.get(0).getId());

        // Check history isolation
        List<BookingHistory> historyA = parkingService.getCustomerHistory(userA.getUser().getId());
        List<BookingHistory> historyB = parkingService.getCustomerHistory(userB.getUser().getId());

        assertTrue(historyA.stream().allMatch(h -> "P1".equals(h.getSlotId())));
        assertTrue(historyB.stream().allMatch(h -> "P2".equals(h.getSlotId())));

        // Customer A cannot cancel Customer B's booking
        assertThrows(UnauthorizedException.class, () ->
                parkingService.cancelBooking("P2", userA.getUser().getId()));

        // Customer A can cancel their own booking
        ParkingSlot cancelledA = parkingService.cancelBooking("P1", userA.getUser().getId());
        assertEquals(SlotStatus.AVAILABLE, cancelledA.getStatus());
    }

    @Autowired
    private PasswordService passwordService;

    @Test
    void adminLoginValidatesAdminRole() {
        AuthResponse adminRes = authService.adminLogin("admin", "admin123");
        assertNotNull(adminRes.getToken());
        assertTrue(authService.isAdmin(adminRes.getToken()));

        // Customer token should NOT be admin
        String customerEmail = "cust_" + System.currentTimeMillis() + "@smartpark.edu";
        authService.register(new RegisterRequest("Normal Cust", customerEmail, "pass123"));
        User cust = userRepository.findByEmailIgnoreCase(customerEmail).orElseThrow();
        cust.setEmailVerified(true);
        userRepository.save(cust);
        AuthResponse custRes = authService.login(new AuthRequest(customerEmail, "pass123"));
        assertFalse(authService.isAdmin(custRes.getToken()));
    }

    @Test
    void newRegisteredUserHasBcryptHash() {
        String email = "bcrypt_user_" + System.currentTimeMillis() + "@smartpark.edu";
        authService.register(new RegisterRequest("BCrypt User", email, "securePass123"));

        User user = userRepository.findByEmailIgnoreCase(email).orElseThrow();
        assertTrue(passwordService.isBcryptHash(user.getPasswordHash()),
                "User password hash should be modern BCrypt format ($2a$ / $2b$ / $2y$)");
    }

    @Test
    void legacySha256UserCanLoginAndIsProgressivelyRehashedToBcrypt() {
        String email = "legacy_user_" + System.currentTimeMillis() + "@smartpark.edu";
        String rawPassword = "legacyPassword123";

        // Manually construct a legacy SHA-256 hashed user
        String salt = passwordService.generateSalt();
        java.security.MessageDigest md;
        try {
            md = java.security.MessageDigest.getInstance("SHA-256");
            md.update(java.util.HexFormat.of().parseHex(salt));
            String legacyHash = java.util.HexFormat.of().formatHex(
                    md.digest(rawPassword.getBytes(java.nio.charset.StandardCharsets.UTF_8)));

            User legacyUser = new User("Legacy User", email, legacyHash, salt, com.smartpark.model.UserRole.CUSTOMER);
            legacyUser.setEmailVerified(true);
            userRepository.save(legacyUser);

            // Verify it is indeed legacy format
            assertFalse(passwordService.isBcryptHash(legacyUser.getPasswordHash()));

            // Login with legacy credentials
            AuthResponse res = authService.login(new AuthRequest(email, rawPassword));
            assertNotNull(res.getToken());

            // Check that the user record was progressively updated to BCrypt
            User updatedUser = userRepository.findByEmailIgnoreCase(email).orElseThrow();
            assertTrue(passwordService.isBcryptHash(updatedUser.getPasswordHash()),
                    "Legacy user should be progressively upgraded to modern BCrypt upon login");

            // Subsequent login succeeds with BCrypt
            AuthResponse res2 = authService.login(new AuthRequest(email, rawPassword));
            assertNotNull(res2.getToken());
        } catch (java.security.NoSuchAlgorithmException e) {
            fail("SHA-256 not available: " + e.getMessage());
        }
    }

    @Test
    void googleOAuthNewUserRegistrationAndSessionIssuance() {
        String googleEmail = "google_driver_" + System.currentTimeMillis() + "@gmail.com";
        AuthResponse res = authService.processGoogleUser(googleEmail, "Google Driver");

        assertNotNull(res.getToken());
        assertEquals(googleEmail, res.getUser().getEmail());
        assertEquals("Google Driver", res.getUser().getName());

        User created = userRepository.findByEmailIgnoreCase(googleEmail).orElseThrow();
        assertTrue(created.isEmailVerified(), "Google-authenticated user should have emailVerified=true");
        assertEquals(com.smartpark.model.UserRole.CUSTOMER, created.getRole());
        assertTrue(passwordService.isBcryptHash(created.getPasswordHash()), "Random generated password must be BCrypt hashed");
        assertFalse(authService.isAdmin(res.getToken()), "Google OAuth user must not have admin privileges");
    }

    @Test
    void googleOAuthExistingUserLoginUpgradesVerification() {
        String existingEmail = "unverified_cust_" + System.currentTimeMillis() + "@gmail.com";
        RegisterRequest req = new RegisterRequest("Existing Cust", existingEmail, "myPassword123!");
        authService.register(req);

        User before = userRepository.findByEmailIgnoreCase(existingEmail).orElseThrow();
        assertFalse(before.isEmailVerified());

        // Authenticate via Google OAuth
        AuthResponse res = authService.processGoogleUser(existingEmail, "Existing Cust");
        assertNotNull(res.getToken());

        User after = userRepository.findByEmailIgnoreCase(existingEmail).orElseThrow();
        assertTrue(after.isEmailVerified(), "Existing user should be marked verified upon Google OAuth login");
        assertEquals(com.smartpark.model.UserRole.CUSTOMER, after.getRole());
    }

    @Test
    void googleOAuthRejectsAdministratorAccountsToPreventPrivilegeEscalation() {
        if (!userRepository.existsByEmailIgnoreCase("admin@smartpark.com")) {
            User admin = new User("System Administrator", "admin@smartpark.com", passwordService.hashPassword("admin123"), "bcrypt", UserRole.ADMIN);
            admin.setEmailVerified(true);
            userRepository.save(admin);
        }
        assertThrows(UnauthorizedException.class, () ->
                authService.processGoogleUser("admin@smartpark.com", "Attacker Trying Google Admin"));
    }
}
