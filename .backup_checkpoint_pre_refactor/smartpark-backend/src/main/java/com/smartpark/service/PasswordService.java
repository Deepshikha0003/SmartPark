package com.smartpark.service;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.HexFormat;

@Service
public class PasswordService {

    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder(10);
    private final SecureRandom random = new SecureRandom();

    public String generateSalt() {
        byte[] salt = new byte[16];
        random.nextBytes(salt);
        return HexFormat.of().formatHex(salt);
    }

    /**
     * Modern password hashing using BCrypt with automatic cryptographically secure salt.
     */
    public String hashPassword(String password) {
        if (password == null) {
            throw new IllegalArgumentException("Password cannot be null");
        }
        return passwordEncoder.encode(password);
    }

    /**
     * Backward-compatible overload for legacy call sites.
     * Generates a modern BCrypt hash.
     */
    public String hashPassword(String password, String salt) {
        return hashPassword(password);
    }

    /**
     * Legacy SHA-256 hash calculation used solely for backward-compatible verification
     * of legacy user accounts seeded prior to the BCrypt upgrade.
     */
    private String computeLegacySha256(String password, String salt) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            if (salt != null && !salt.isBlank()) {
                try {
                    md.update(HexFormat.of().parseHex(salt));
                } catch (IllegalArgumentException e) {
                    md.update(salt.getBytes(StandardCharsets.UTF_8));
                }
            }
            byte[] hashed = md.digest(password.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashed);
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256 algorithm not available", e);
        }
    }

    /**
     * Verifies raw password against the stored hash.
     * Automatically detects whether the stored hash is modern BCrypt ($2a$, $2b$, $2y$)
     * or legacy salted SHA-256, ensuring zero downtime and complete backward compatibility.
     */
    public boolean verifyPassword(String rawPassword, String salt, String expectedHash) {
        if (rawPassword == null || expectedHash == null) {
            return false;
        }

        // Modern BCrypt verification
        if (isBcryptHash(expectedHash)) {
            return passwordEncoder.matches(rawPassword, expectedHash);
        }

        // Legacy SHA-256 verification
        String computed = computeLegacySha256(rawPassword, salt);
        return MessageDigest.isEqual(
                computed.getBytes(StandardCharsets.UTF_8),
                expectedHash.getBytes(StandardCharsets.UTF_8)
        );
    }

    /**
     * Checks if the given hash string matches BCrypt format.
     */
    public boolean isBcryptHash(String hash) {
        if (hash == null) return false;
        return hash.startsWith("$2a$") || hash.startsWith("$2b$") || hash.startsWith("$2y$");
    }
}
