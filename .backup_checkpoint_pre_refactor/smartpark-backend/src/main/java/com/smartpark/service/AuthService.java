package com.smartpark.service;

import com.smartpark.dto.AuthRequest;
import com.smartpark.dto.AuthResponse;
import com.smartpark.dto.RegisterRequest;
import com.smartpark.dto.UserResponse;
import com.smartpark.exception.UnauthorizedException;
import com.smartpark.model.User;
import com.smartpark.model.UserRole;
import com.smartpark.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordService passwordService;

    @Value("${admin.username:admin}")
    private String adminUsername;

    @Value("${admin.password:admin123}")
    private String adminPassword;

    @Value("${auth.token-ttl-minutes:240}")
    private long tokenTtlMinutes;

    private final Map<String, TokenSession> activeSessions = new ConcurrentHashMap<>();

    public AuthService(UserRepository userRepository, PasswordService passwordService) {
        this.userRepository = userRepository;
        this.passwordService = passwordService;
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

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new IllegalArgumentException("An account with email " + email + " already exists.");
        }

        String salt = "bcrypt";
        String hash = passwordService.hashPassword(request.getPassword());

        User user = new User(
                request.getName().trim(),
                email,
                hash,
                salt,
                UserRole.CUSTOMER
        );
        user = userRepository.save(user);

        return createSession(user);
    }

    @Transactional
    public AuthResponse login(AuthRequest request) {
        String email = request.getEmail().trim().toLowerCase();
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new UnauthorizedException("Invalid email or password."));

        if (!passwordService.verifyPassword(request.getPassword(), user.getPasswordSalt(), user.getPasswordHash())) {
            throw new UnauthorizedException("Invalid email or password.");
        }

        // Progressive rehash: seamlessly upgrade legacy hashes to BCrypt upon successful authentication
        if (!passwordService.isBcryptHash(user.getPasswordHash())) {
            user.setPasswordHash(passwordService.hashPassword(request.getPassword()));
            user.setPasswordSalt("bcrypt");
            userRepository.save(user);
        }

        return createSession(user);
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
            // Find or create admin in DB for consistency
            User admin = userRepository.findByEmailIgnoreCase(adminUsername + "@smartpark.local")
                    .orElseGet(() -> {
                        String hash = passwordService.hashPassword(adminPassword);
                        User u = new User("System Administrator", adminUsername + "@smartpark.local", hash, "bcrypt", UserRole.ADMIN);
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
}
