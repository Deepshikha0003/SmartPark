package com.smartpark.service;

import com.smartpark.dto.AuthRequest;
import com.smartpark.dto.AuthResponse;
import com.smartpark.dto.RegisterRequest;
import com.smartpark.dto.RegisterResponse;
import com.smartpark.dto.UserResponse;
import com.smartpark.exception.UnauthorizedException;
import com.smartpark.model.User;
import com.smartpark.model.UserRole;
import com.smartpark.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AuthService {

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final long OTP_TTL_MINUTES = 10;
    private static final int MAX_FAILED_OTP_ATTEMPTS = 5;
    private static final long RESEND_COOLDOWN_SECONDS = 60;

    private final UserRepository userRepository;
    private final PasswordService passwordService;
    private final EmailService emailService;

    @Value("${admin.username:admin}")
    private String adminUsername;

    @Value("${admin.password:admin123}")
    private String adminPassword;

    @Value("${auth.token-ttl-minutes:240}")
    private long tokenTtlMinutes;

    @Value("${app.base-url:http://localhost:8080}")
    private String baseUrl;

    private final Map<String, TokenSession> activeSessions = new ConcurrentHashMap<>();

    public AuthService(UserRepository userRepository,
                       PasswordService passwordService,
                       EmailService emailService) {
        this.userRepository = userRepository;
        this.passwordService = passwordService;
        this.emailService = emailService;
    }

    private static class TokenSession {
        final Long userId;
        final String email;
        final UserRole role;
        final Instant expiry;

        TokenSession(Long userId, String email, UserRole role, Instant expiry) {
            this.userId = userId;
            this.email = email;
            this.role = role;
            this.expiry = expiry;
        }
    }

    private String generateSecureOtp() {
        int code = 100000 + SECURE_RANDOM.nextInt(900000);
        return String.valueOf(code);
    }

    private String hashOtp(String rawOtp) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(rawOtp.trim().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256 algorithm not available", e);
        }
    }

    @Transactional
    public RegisterResponse register(RegisterRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new IllegalArgumentException("An account with email " + email + " already exists.");
        }

        String salt = "bcrypt";
        String hash = passwordService.hashPassword(request.getPassword());

        String rawOtp = generateSecureOtp();
        String otpHash = hashOtp(rawOtp);
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime expiry = now.plusMinutes(OTP_TTL_MINUTES);

        User user = new User(
                request.getName().trim(),
                email,
                hash,
                salt,
                UserRole.CUSTOMER
        );
        user.setEmailVerified(false);
        user.setVerificationOtpHash(otpHash);
        user.setVerificationOtpExpiry(expiry);
        user.setOtpFailedAttempts(0);
        user.setLastOtpSentAt(now);
        userRepository.save(user);

        emailService.sendVerificationOtp(email, user.getName(), rawOtp);

        return new RegisterResponse(
                "Registration successful. Verification code sent to your email.",
                email,
                true
        );
    }

    @Transactional
    public AuthResponse login(AuthRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new UnauthorizedException("Invalid email or password."));

        if (!passwordService.verifyPassword(request.getPassword(), user.getPasswordSalt(), user.getPasswordHash())) {
            throw new UnauthorizedException("Invalid email or password.");
        }

        // Email ownership verification required for customer accounts
        if (user.getRole() == UserRole.CUSTOMER && !user.isEmailVerified()) {
            throw new UnauthorizedException("Please verify your email before logging in.");
        }

        // Progressive rehash: seamlessly upgrade legacy hashes to BCrypt upon successful authentication
        if (!passwordService.isBcryptHash(user.getPasswordHash())) {
            user.setPasswordHash(passwordService.hashPassword(request.getPassword()));
            user.setPasswordSalt("bcrypt");
            userRepository.save(user);
        }

        return createSession(user);
    }

    @Transactional(noRollbackFor = {IllegalArgumentException.class})
    public User verifyOtp(String email, String rawOtp) {
        if (email == null || email.isBlank() || rawOtp == null || rawOtp.isBlank()) {
            throw new IllegalArgumentException("Invalid or expired verification code.");
        }

        String normalizedEmail = email.trim().toLowerCase();
        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired verification code."));

        if (user.isEmailVerified()) {
            return user;
        }

        // Brute-force check: maximum 5 failed attempts per verification cycle
        if (user.getOtpFailedAttempts() != null && user.getOtpFailedAttempts() >= MAX_FAILED_OTP_ATTEMPTS) {
            user.setVerificationOtpHash(null);
            user.setVerificationOtpExpiry(null);
            userRepository.save(user);
            throw new IllegalArgumentException("Too many failed attempts. This verification code has been invalidated. Please request a new code.");
        }

        // Missing hash or expiry check
        if (user.getVerificationOtpHash() == null || user.getVerificationOtpExpiry() == null) {
            throw new IllegalArgumentException("Invalid or expired verification code.");
        }

        // Expiry check (10 minutes)
        if (user.getVerificationOtpExpiry().isBefore(LocalDateTime.now())) {
            user.setVerificationOtpHash(null);
            user.setVerificationOtpExpiry(null);
            userRepository.save(user);
            throw new IllegalArgumentException("Invalid or expired verification code.");
        }

        // Constant-time-like comparison via SHA-256 hash
        String providedHash = hashOtp(rawOtp.trim());
        if (!providedHash.equals(user.getVerificationOtpHash())) {
            int currentAttempts = (user.getOtpFailedAttempts() != null ? user.getOtpFailedAttempts() : 0) + 1;
            user.setOtpFailedAttempts(currentAttempts);
            if (currentAttempts >= MAX_FAILED_OTP_ATTEMPTS) {
                user.setVerificationOtpHash(null);
                user.setVerificationOtpExpiry(null);
                userRepository.save(user);
                throw new IllegalArgumentException("Too many failed attempts. This verification code has been invalidated. Please request a new code.");
            }
            userRepository.save(user);
            throw new IllegalArgumentException("Invalid or expired verification code.");
        }

        // Verified successfully: mark verified, clear OTP hash, expiry, and failed counter (single-use)
        user.setEmailVerified(true);
        user.setVerificationOtpHash(null);
        user.setVerificationOtpExpiry(null);
        user.setOtpFailedAttempts(0);
        return userRepository.save(user);
    }

    @Transactional
    public User verifyEmail(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new IllegalArgumentException("Invalid or expired verification code.");
        }
        String tokenHash = hashOtp(rawToken);
        User user = userRepository.findByVerificationOtpHash(tokenHash)
                .orElseThrow(() -> new IllegalArgumentException("Invalid or expired verification code."));

        if (user.getVerificationOtpExpiry() == null || user.getVerificationOtpExpiry().isBefore(LocalDateTime.now())) {
            user.setVerificationOtpHash(null);
            user.setVerificationOtpExpiry(null);
            userRepository.save(user);
            throw new IllegalArgumentException("Invalid or expired verification code.");
        }

        user.setEmailVerified(true);
        user.setVerificationOtpHash(null);
        user.setVerificationOtpExpiry(null);
        user.setOtpFailedAttempts(0);
        return userRepository.save(user);
    }

    @Transactional
    public void resendVerification(String email) {
        if (email == null || email.isBlank()) {
            return;
        }
        String normalizedEmail = email.trim().toLowerCase();
        Optional<User> userOpt = userRepository.findByEmailIgnoreCase(normalizedEmail);
        if (userOpt.isPresent()) {
            User user = userOpt.get();
            if (user.getRole() == UserRole.CUSTOMER && !user.isEmailVerified()) {
                LocalDateTime now = LocalDateTime.now();
                // 60-second cooldown check
                if (user.getLastOtpSentAt() != null && user.getLastOtpSentAt().plusSeconds(RESEND_COOLDOWN_SECONDS).isAfter(now)) {
                    long remaining = java.time.temporal.ChronoUnit.SECONDS.between(now, user.getLastOtpSentAt().plusSeconds(RESEND_COOLDOWN_SECONDS));
                    throw new IllegalStateException("Please wait " + remaining + " seconds before requesting a new code.");
                }

                String newOtp = generateSecureOtp();
                String newHash = hashOtp(newOtp);
                user.setVerificationOtpHash(newHash);
                user.setVerificationOtpExpiry(now.plusMinutes(OTP_TTL_MINUTES));
                user.setOtpFailedAttempts(0);
                user.setLastOtpSentAt(now);
                userRepository.save(user);

                emailService.sendVerificationOtp(user.getEmail(), user.getName(), newOtp);
            }
        }
        // Always return silently without revealing account existence
    }

    @Transactional
    public AuthResponse adminLogin(String username, String password) {
        if (username == null || password == null) {
            throw new UnauthorizedException("Username and password are required.");
        }

        // Check if matching admin user exists in DB first
        Optional<User> adminUserOpt = userRepository.findByEmailIgnoreCase(username.trim().toLowerCase());
        if (adminUserOpt.isPresent() && adminUserOpt.get().getRole() == UserRole.ADMIN) {
            User admin = adminUserOpt.get();
            if (passwordService.verifyPassword(password, admin.getPasswordSalt(), admin.getPasswordHash())) {
                if (!passwordService.isBcryptHash(admin.getPasswordHash())) {
                    admin.setPasswordHash(passwordService.hashPassword(password));
                    admin.setPasswordSalt("bcrypt");
                    userRepository.save(admin);
                }
                return createSession(admin);
            }
        }

        // Check config admin credentials
        if (username.trim().equalsIgnoreCase(adminUsername) && password.equals(adminPassword)) {
            User admin = userRepository.findByEmailIgnoreCase(adminUsername + "@smartpark.local")
                    .orElseGet(() -> {
                        String hash = passwordService.hashPassword(adminPassword);
                        User u = new User("System Administrator", adminUsername + "@smartpark.local", hash, "bcrypt", UserRole.ADMIN);
                        u.setEmailVerified(true);
                        return userRepository.save(u);
                    });
            if (!passwordService.isBcryptHash(admin.getPasswordHash())) {
                admin.setPasswordHash(passwordService.hashPassword(adminPassword));
                admin.setPasswordSalt("bcrypt");
                userRepository.save(admin);
            }
            return createSession(admin);
        }

        throw new UnauthorizedException("Incorrect administrator credentials.");
    }

    @Transactional
    public AuthResponse processGoogleUser(String email, String name) {
        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException("Google account did not provide a valid email.");
        }
        String normalizedEmail = email.trim().toLowerCase();
        Optional<User> existingUserOpt = userRepository.findByEmailIgnoreCase(normalizedEmail);
        User user;

        if (existingUserOpt.isPresent()) {
            user = existingUserOpt.get();
            // Privilege Escalation Prevention: Google OAuth must NEVER grant or authenticate admin privileges
            if (user.getRole() == UserRole.ADMIN) {
                throw new UnauthorizedException("Administrator accounts must sign in with credentials via the Admin Portal.");
            }
            // Upgrade emailVerified to true since Google verified this email address
            if (!user.isEmailVerified()) {
                user.setEmailVerified(true);
                user.setVerificationOtpHash(null);
                user.setVerificationOtpExpiry(null);
                user = userRepository.save(user);
            }
        } else {
            // New customer registration via Google OAuth
            String randomPassword = UUID.randomUUID().toString() + UUID.randomUUID().toString();
            String hash = passwordService.hashPassword(randomPassword);
            String displayName = (name != null && !name.isBlank()) ? name.trim() : normalizedEmail.split("@")[0];

            user = new User(displayName, normalizedEmail, hash, "bcrypt", UserRole.CUSTOMER);
            user.setEmailVerified(true);
            user.setVerificationOtpHash(null);
            user.setVerificationOtpExpiry(null);
            user.setOtpFailedAttempts(0);
            user = userRepository.save(user);
        }

        return createSession(user);
    }

    private AuthResponse createSession(User user) {
        String token = UUID.randomUUID().toString();
        Instant expiry = Instant.now().plusSeconds(tokenTtlMinutes * 60);
        activeSessions.put(token, new TokenSession(user.getId(), user.getEmail(), user.getRole(), expiry));

        return new AuthResponse(token, UserResponse.fromUser(user), tokenTtlMinutes * 60);
    }

    public User resolveUser(String token) {
        if (token == null) return null;
        TokenSession session = activeSessions.get(token);
        if (session == null) return null;
        if (Instant.now().isAfter(session.expiry)) {
            activeSessions.remove(token);
            return null;
        }
        return userRepository.findById(session.userId).orElse(null);
    }

    public boolean isAdmin(String token) {
        if (token == null) return false;
        TokenSession session = activeSessions.get(token);
        if (session == null) return false;
        if (Instant.now().isAfter(session.expiry)) {
            activeSessions.remove(token);
            return false;
        }
        return session.role == UserRole.ADMIN;
    }

    public boolean isCustomer(String token) {
        if (token == null) return false;
        TokenSession session = activeSessions.get(token);
        if (session == null) return false;
        if (Instant.now().isAfter(session.expiry)) {
            activeSessions.remove(token);
            return false;
        }
        return session.role == UserRole.CUSTOMER || session.role == UserRole.ADMIN;
    }

    public void logout(String token) {
        if (token != null) {
            activeSessions.remove(token);
        }
    }

    public long getTokenTtlSeconds() {
        return tokenTtlMinutes * 60;
    }

    @Transactional
    public void changePassword(Long userId, String currentPassword, String newPassword) {
        if (currentPassword == null || newPassword == null || newPassword.length() < 6) {
            throw new IllegalArgumentException("New password must be at least 6 characters.");
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UnauthorizedException("User not found."));

        if (!passwordService.verifyPassword(currentPassword, user.getPasswordSalt(), user.getPasswordHash())) {
            throw new UnauthorizedException("Current password is incorrect.");
        }

        user.setPasswordHash(passwordService.hashPassword(newPassword));
        user.setPasswordSalt("bcrypt");
        userRepository.save(user);
    }

    private String generateSecureToken() {
        byte[] bytes = new byte[32];
        SECURE_RANDOM.nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }

    private String hashToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            return null;
        }
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(rawToken.trim().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256 algorithm not available", e);
        }
    }
}
