package com.smartpark.service;

import com.smartpark.exception.UnauthorizedException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Lightweight admin session handling for the academic-demo build.
 *
 * On successful login a random opaque token is issued and held in memory
 * with an expiry. Admin-only endpoints must send it as:
 *   Authorization: Bearer <token>
 *
 * This intentionally mirrors the original console app's single hardcoded
 * admin password, but keeps the check isolated here so it can be swapped
 * for Spring Security + a real user store later without touching controllers.
 */
@Service
public class AdminAuthService {

    private final Map<String, Instant> activeTokens = new ConcurrentHashMap<>();

    @Value("${admin.username}")
    private String adminUsername;

    @Value("${admin.password}")
    private String adminPassword;

    @Value("${admin.token-ttl-minutes:120}")
    private long tokenTtlMinutes;

    public String login(String username, String password) {
        if (username == null || password == null
                || !username.equals(adminUsername) || !password.equals(adminPassword)) {
            throw new UnauthorizedException("Incorrect username or password.");
        }
        String token = UUID.randomUUID().toString();
        activeTokens.put(token, Instant.now().plusSeconds(tokenTtlMinutes * 60));
        return token;
    }

    public long getTokenTtlSeconds() {
        return tokenTtlMinutes * 60;
    }

    public boolean isValid(String token) {
        if (token == null) return false;
        Instant expiry = activeTokens.get(token);
        if (expiry == null) return false;
        if (Instant.now().isAfter(expiry)) {
            activeTokens.remove(token);
            return false;
        }
        return true;
    }

    public void logout(String token) {
        if (token != null) activeTokens.remove(token);
    }
}
