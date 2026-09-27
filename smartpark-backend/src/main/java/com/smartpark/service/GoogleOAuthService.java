package com.smartpark.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartpark.dto.GoogleUserInfo;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Service managing Google OAuth 2.0 Authorization Code flow.
 * Handles state CSRF protection, Google authorization redirection,
 * code exchange, and user identity profile verification.
 */
@Service
public class GoogleOAuthService {

    private static final Logger log = LoggerFactory.getLogger(GoogleOAuthService.class);

    private static final String GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
    private static final String GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
    private static final String GOOGLE_USERINFO_ENDPOINT = "https://www.googleapis.com/oauth2/v3/userinfo";
    private static final int STATE_TTL_MINUTES = 10;

    @Value("${google.client-id:}")
    private String clientId;

    @Value("${google.client-secret:}")
    private String clientSecret;

    @Value("${google.redirect-uri:http://localhost:8080/api/auth/google/callback}")
    private String redirectUri;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    private final SecureRandom secureRandom = new SecureRandom();
    private final Map<String, Instant> activeStates = new ConcurrentHashMap<>();

    @PostConstruct
    public void init() {
        if (redirectUri != null && redirectUri.contains(":5000")) {
            log.warn("[SMARTPARK] Legacy port 5000 detected in redirect URI; normalizing to 8080");
            redirectUri = redirectUri.replace(":5000", ":8080");
        }
        if (isConfigured()) {
            log.info("[SMARTPARK] Google OAuth 2.0 configured (redirect URI: {})", redirectUri);
        } else {
            log.info("[SMARTPARK] Google OAuth 2.0 credentials not configured");
        }
    }

    public boolean isConfigured() {
        return clientId != null && !clientId.trim().isEmpty() &&
               clientSecret != null && !clientSecret.trim().isEmpty();
    }

    public String getRedirectUri() {
        return redirectUri;
    }

    /**
     * Generates a cryptographically random anti-CSRF state token and builds
     * the Google OAuth 2.0 authorization URL.
     */
    public String buildAuthorizationUrl() {
        if (!isConfigured()) {
            throw new IllegalStateException("Google OAuth 2.0 is not configured on this server.");
        }

        cleanExpiredStates();

        byte[] randomBytes = new byte[24];
        secureRandom.nextBytes(randomBytes);
        String state = HexFormat.of().formatHex(randomBytes);

        activeStates.put(state, Instant.now().plus(Duration.ofMinutes(STATE_TTL_MINUTES)));

        String encodedClientId = URLEncoder.encode(clientId.trim(), StandardCharsets.UTF_8);
        String encodedRedirectUri = URLEncoder.encode(redirectUri.trim(), StandardCharsets.UTF_8);
        String encodedScope = URLEncoder.encode("openid email profile", StandardCharsets.UTF_8);

        return GOOGLE_AUTH_ENDPOINT +
                "?client_id=" + encodedClientId +
                "&redirect_uri=" + encodedRedirectUri +
                "&response_type=code" +
                "&scope=" + encodedScope +
                "&state=" + state +
                "&prompt=select_account";
    }

    /**
     * Validates and invalidates the OAuth state token to protect against CSRF attacks.
     */
    public boolean validateAndConsumeState(String state) {
        if (state == null || state.isBlank()) {
            return false;
        }
        cleanExpiredStates();
        Instant expiry = activeStates.remove(state.trim());
        return expiry != null && expiry.isAfter(Instant.now());
    }

    /**
     * Securely exchanges the authorization code with Google for tokens and
     * retrieves the verified Google identity.
     */
    public GoogleUserInfo exchangeCodeForUserInfo(String code) {
        if (!isConfigured()) {
            throw new IllegalStateException("Google OAuth 2.0 is not configured on this server.");
        }
        if (code == null || code.isBlank()) {
            throw new IllegalArgumentException("Authorization code cannot be empty.");
        }

        try {
            // Step 1: Exchange code for access token via POST
            String formBody = "code=" + URLEncoder.encode(code.trim(), StandardCharsets.UTF_8) +
                    "&client_id=" + URLEncoder.encode(clientId.trim(), StandardCharsets.UTF_8) +
                    "&client_secret=" + URLEncoder.encode(clientSecret.trim(), StandardCharsets.UTF_8) +
                    "&redirect_uri=" + URLEncoder.encode(redirectUri.trim(), StandardCharsets.UTF_8) +
                    "&grant_type=authorization_code";

            HttpRequest tokenRequest = HttpRequest.newBuilder()
                    .uri(URI.create(GOOGLE_TOKEN_ENDPOINT))
                    .timeout(Duration.ofSeconds(15))
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .header("Accept", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(formBody))
                    .build();

            HttpResponse<String> tokenResponse = httpClient.send(tokenRequest, HttpResponse.BodyHandlers.ofString());

            if (tokenResponse.statusCode() < 200 || tokenResponse.statusCode() >= 300) {
                log.error("[SMARTPARK] Google token exchange failed with HTTP status {}", tokenResponse.statusCode());
                throw new RuntimeException("Google token exchange failed with status: " + tokenResponse.statusCode());
            }

            JsonNode tokenJson = objectMapper.readTree(tokenResponse.body());
            JsonNode accessTokenNode = tokenJson.get("access_token");
            if (accessTokenNode == null || accessTokenNode.asText().isBlank()) {
                throw new RuntimeException("Access token not found in Google response.");
            }
            String accessToken = accessTokenNode.asText();

            // Step 2: Retrieve verified identity from Google UserInfo endpoint
            HttpRequest userinfoRequest = HttpRequest.newBuilder()
                    .uri(URI.create(GOOGLE_USERINFO_ENDPOINT))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Bearer " + accessToken)
                    .header("Accept", "application/json")
                    .GET()
                    .build();

            HttpResponse<String> userinfoResponse = httpClient.send(userinfoRequest, HttpResponse.BodyHandlers.ofString());

            if (userinfoResponse.statusCode() < 200 || userinfoResponse.statusCode() >= 300) {
                log.error("[SMARTPARK] Google userinfo fetch failed with HTTP status {}", userinfoResponse.statusCode());
                throw new RuntimeException("Failed to fetch Google profile. Status: " + userinfoResponse.statusCode());
            }

            GoogleUserInfo userInfo = objectMapper.readValue(userinfoResponse.body(), GoogleUserInfo.class);

            if (userInfo.getEmail() == null || userInfo.getEmail().isBlank()) {
                throw new IllegalStateException("Google account did not return a valid email address.");
            }

            if (!userInfo.isEmailVerified()) {
                log.warn("[SMARTPARK] Rejected Google login for {}: email is not verified with Google.", userInfo.getEmail());
                throw new IllegalStateException("Google email address is not verified by Google.");
            }

            log.info("[SMARTPARK] Google OAuth verified identity successfully for {}", userInfo.getEmail());
            return userInfo;

        } catch (Exception e) {
            log.error("[SMARTPARK] Error during Google OAuth verification: {}", e.getMessage());
            throw new RuntimeException("Google authentication failed: " + e.getMessage(), e);
        }
    }

    private void cleanExpiredStates() {
        Instant now = Instant.now();
        activeStates.entrySet().removeIf(entry -> entry.getValue().isBefore(now));
    }
}
