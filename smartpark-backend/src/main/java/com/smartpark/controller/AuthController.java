package com.smartpark.controller;

import com.smartpark.dto.AuthRequest;
import com.smartpark.dto.AuthResponse;
import com.smartpark.dto.RegisterRequest;
import com.smartpark.dto.RegisterResponse;
import com.smartpark.dto.ResendVerificationRequest;
import com.smartpark.dto.UserResponse;
import com.smartpark.exception.UnauthorizedException;
import com.smartpark.model.User;
import com.smartpark.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartpark.dto.GoogleUserInfo;
import com.smartpark.service.GoogleOAuthService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.web.util.HtmlUtils;

import java.net.URI;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final Logger log = LoggerFactory.getLogger(AuthController.class);

    private final AuthService authService;
    private final GoogleOAuthService googleOAuthService;
    private final ObjectMapper objectMapper;

    public AuthController(AuthService authService,
                          GoogleOAuthService googleOAuthService,
                          ObjectMapper objectMapper) {
        this.authService = authService;
        this.googleOAuthService = googleOAuthService;
        this.objectMapper = objectMapper;
    }

    @PostMapping("/register")
    public RegisterResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody AuthRequest request) {
        return authService.login(request);
    }

    @PostMapping("/verify-otp")
    public ResponseEntity<?> verifyOtp(@Valid @RequestBody com.smartpark.dto.VerifyOtpRequest request) {
        try {
            User user = authService.verifyOtp(request.getEmail(), request.getOtp());
            return ResponseEntity.ok(Map.of(
                    "status", 200,
                    "message", "Email verified successfully. You can now log in.",
                    "email", user.getEmail()
            ));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of(
                    "status", 400,
                    "message", ex.getMessage()
            ));
        }
    }

    @GetMapping("/verify")
    public ResponseEntity<?> verifyEmail(@RequestParam(value = "token", required = false) String token,
                                         @RequestHeader(value = "Accept", required = false) String acceptHeader) {
        boolean acceptsHtml = acceptHeader != null && acceptHeader.contains("text/html");
        try {
            User user = authService.verifyEmail(token);
            if (acceptsHtml) {
                String html = buildVerifyHtml(true, "Email Verified Successfully!",
                        "Your account (" + user.getEmail() + ") has been verified. You can now log in to SmartPark.",
                        "/login", "Proceed to Sign In");
                return ResponseEntity.ok().header("Content-Type", "text/html; charset=UTF-8").body(html);
            }
            return ResponseEntity.ok(Map.of(
                    "status", 200,
                    "message", "Email verified successfully. You may now log in.",
                    "email", user.getEmail()
            ));
        } catch (IllegalArgumentException ex) {
            if (acceptsHtml) {
                String html = buildVerifyHtml(false, "Verification Failed",
                        ex.getMessage(),
                        "/login", "Return to Sign In");
                return ResponseEntity.badRequest().header("Content-Type", "text/html; charset=UTF-8").body(html);
            }
            return ResponseEntity.badRequest().body(Map.of(
                    "status", 400,
                    "message", ex.getMessage()
            ));
        }
    }

    @PostMapping("/resend-verification")
    public ResponseEntity<Map<String, String>> resendVerification(@Valid @RequestBody ResendVerificationRequest request) {
        try {
            authService.resendVerification(request.getEmail());
            return ResponseEntity.ok(Map.of(
                    "message", "If the account exists and requires verification, a new verification code has been sent."
            ));
        } catch (IllegalStateException ex) {
            // Cooldown active
            return ResponseEntity.status(429).body(Map.of(
                    "message", ex.getMessage()
            ));
        }
    }

    @PostMapping("/resend-otp")
    public ResponseEntity<Map<String, String>> resendOtp(@Valid @RequestBody ResendVerificationRequest request) {
        return resendVerification(request);
    }

    @GetMapping("/me")
    public UserResponse getProfile(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        String token = extractToken(authHeader);
        User user = authService.resolveUser(token);
        if (user == null) {
            throw new UnauthorizedException("Session invalid or expired. Please log in.");
        }
        return UserResponse.fromUser(user);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        String token = extractToken(authHeader);
        authService.logout(token);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/google/status")
    public ResponseEntity<Map<String, Object>> getGoogleOAuthStatus() {
        return ResponseEntity.ok(Map.of(
                "configured", googleOAuthService.isConfigured(),
                "redirectUri", googleOAuthService.getRedirectUri()
        ));
    }

    @GetMapping("/google/login")
    public ResponseEntity<?> initiateGoogleLogin() {
        if (!googleOAuthService.isConfigured()) {
            String errorHtml = buildVerifyHtml(false, "Google OAuth Not Configured",
                    "Google OAuth credentials (GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET) are not configured on this server.",
                    "/login", "Return to Sign In");
            return ResponseEntity.badRequest().header("Content-Type", "text/html; charset=UTF-8").body(errorHtml);
        }
        String authUrl = googleOAuthService.buildAuthorizationUrl();
        return ResponseEntity.status(HttpStatus.FOUND).location(URI.create(authUrl)).build();
    }

    @GetMapping("/google/callback")
    public ResponseEntity<?> handleGoogleCallback(@RequestParam(value = "code", required = false) String code,
                                                  @RequestParam(value = "state", required = false) String state,
                                                  @RequestParam(value = "error", required = false) String error) {
        if (error != null && !error.isBlank()) {
            String errorHtml = buildVerifyHtml(false, "Google Sign-In Cancelled",
                    "Google authentication was not completed: " + error,
                    "/login", "Return to Sign In");
            return ResponseEntity.badRequest().header("Content-Type", "text/html; charset=UTF-8").body(errorHtml);
        }

        if (code == null || code.isBlank() || state == null || state.isBlank()) {
            String errorHtml = buildVerifyHtml(false, "Authentication Failed",
                    "Missing authorization code or state parameter.",
                    "/login", "Return to Sign In");
            return ResponseEntity.badRequest().header("Content-Type", "text/html; charset=UTF-8").body(errorHtml);
        }

        // Validate and consume anti-CSRF state token
        if (!googleOAuthService.validateAndConsumeState(state)) {
            String errorHtml = buildVerifyHtml(false, "Invalid State",
                    "Invalid or expired OAuth state token. Please initiate Google sign-in again.",
                    "/login", "Return to Sign In");
            return ResponseEntity.badRequest().header("Content-Type", "text/html; charset=UTF-8").body(errorHtml);
        }

        try {
            // Exchange code and fetch verified profile
            GoogleUserInfo userInfo = googleOAuthService.exchangeCodeForUserInfo(code);

            // Provision or authenticate user and issue session
            AuthResponse authResponse = authService.processGoogleUser(userInfo.getEmail(), userInfo.getName());

            // Deliver session bridge HTML
            String bridgeHtml = buildGoogleSuccessBridgeHtml(authResponse.getToken(), authResponse.getUser());
            return ResponseEntity.ok().header("Content-Type", "text/html; charset=UTF-8").body(bridgeHtml);

        } catch (Exception ex) {
            log.error("[SMARTPARK] Google OAuth callback failed: {}", ex.getMessage(), ex);
            String errorHtml = buildVerifyHtml(false, "Sign-In Failed",
                    ex.getMessage() != null ? ex.getMessage() : "An unexpected error occurred during Google authentication.",
                    "/login", "Return to Sign In");
            return ResponseEntity.badRequest().header("Content-Type", "text/html; charset=UTF-8").body(errorHtml);
        }
    }

    String buildGoogleSuccessBridgeHtml(String token, UserResponse user) {
        if (token == null || token.isBlank() || user == null) {
            log.error("[SMARTPARK] Cannot build Google OAuth success bridge: missing token or user (userPresent={})",
                    user != null);
            throw new IllegalStateException("Authentication session could not be created.");
        }
        try {
            String userJson = objectMapper.writeValueAsString(user);
            String safeTokenLiteral = escapeForInlineScript(objectMapper.writeValueAsString(token));
            String safeUserJsonLiteral = escapeForInlineScript(objectMapper.writeValueAsString(userJson));
            return "<!DOCTYPE html>\n" +
                    "<html lang=\"en\">\n" +
                    "<head>\n" +
                    "  <meta charset=\"UTF-8\">\n" +
                    "  <title>Authenticating — SmartPark</title>\n" +
                    "  <style>\n" +
                    "    body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center; background:#0A0F1D; color:#F8FAFC; font-family:'Segoe UI', sans-serif; }\n" +
                    "    .spinner { width:38px; height:38px; border:3px solid rgba(59,130,246,0.2); border-top-color:#3B82F6; border-radius:50%; animation:spin 0.8s linear infinite; margin:0 auto 16px; }\n" +
                    "    @keyframes spin { to { transform:rotate(360deg); } }\n" +
                    "  </style>\n" +
                    "</head>\n" +
                    "<body>\n" +
                    "  <div style=\"text-align:center;\">\n" +
                    "    <div class=\"spinner\"></div>\n" +
                    "    <div style=\"font-size:15px; font-weight:600;\">Signing you in with Google...</div>\n" +
                    "  </div>\n" +
                    "  <script>\n" +
                    "    try {\n" +
                    "      sessionStorage.setItem('sp_cust_token', " + safeTokenLiteral + ");\n" +
                    "      sessionStorage.setItem('sp_cust_user', " + safeUserJsonLiteral + ");\n" +
                    "      window.location.replace('/customer');\n" +
                    "    } catch(e) {\n" +
                    "      window.location.replace('/login?error=' + encodeURIComponent('Unable to store login session in browser storage.'));\n" +
                    "    }\n" +
                    "  </script>\n" +
                    "</body>\n" +
                    "</html>";
        } catch (Exception e) {
            log.error("[SMARTPARK] Failed to serialize Google OAuth success bridge payload for userId={}: {}",
                    user.getId(), e.getMessage(), e);
            throw new IllegalStateException("Unable to complete Google sign-in session handoff.", e);
        }
    }

    private static String escapeForInlineScript(String jsLiteral) {
        if (jsLiteral == null) {
            return "null";
        }
        return jsLiteral
                .replace("<", "\\u003c")
                .replace(">", "\\u003e")
                .replace("&", "\\u0026")
                .replace("\u2028", "\\u2028")
                .replace("\u2029", "\\u2029");
    }

    private String extractToken(String header) {
        if (header != null && header.startsWith("Bearer ")) {
            return header.substring(7).trim();
        }
        return null;
    }

    private String buildVerifyHtml(boolean success, String title, String message, String actionUrl, String actionLabel) {
        String icon = success ? "✅" : "⚠️";
        String safeTitle = HtmlUtils.htmlEscape(title != null ? title : "");
        String safeMessage = HtmlUtils.htmlEscape(message != null ? message : "");
        String safeActionUrl = HtmlUtils.htmlEscape(actionUrl != null ? actionUrl : "/login");
        String safeActionLabel = HtmlUtils.htmlEscape(actionLabel != null ? actionLabel : "Continue");
        return "<!DOCTYPE html>\n" +
                "<html lang=\"en\">\n" +
                "<head>\n" +
                "  <meta charset=\"UTF-8\">\n" +
                "  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n" +
                "  <title>" + safeTitle + " — SmartPark</title>\n" +
                "  <link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n" +
                "  <link href=\"https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Outfit:wght@700;800&display=swap\" rel=\"stylesheet\">\n" +
                "  <style>\n" +
                "    body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center; background:#0A0F1D; color:#F8FAFC; font-family:'Inter', sans-serif; padding:20px; }\n" +
                "    .card { background:#131B2E; border:1px solid #1E293B; border-radius:16px; max-width:440px; width:100%; padding:36px 32px; text-align:center; box-shadow:0 20px 40px rgba(0,0,0,0.5); }\n" +
                "    .icon { font-size:48px; margin-bottom:16px; }\n" +
                "    h1 { font-family:'Outfit', sans-serif; font-size:24px; font-weight:800; margin:0 0 12px; color:#FFFFFF; }\n" +
                "    p { font-size:14.5px; color:#94A3B8; line-height:1.6; margin:0 0 28px; }\n" +
                "    .btn { display:inline-block; background:#2563EB; color:#FFFFFF; font-weight:600; font-size:14.5px; padding:12px 24px; border-radius:8px; text-decoration:none; transition:background 0.2s; }\n" +
                "    .btn:hover { background:#1D4ED8; }\n" +
                "  </style>\n" +
                "</head>\n" +
                "<body>\n" +
                "  <div class=\"card\">\n" +
                "    <div class=\"icon\">" + icon + "</div>\n" +
                "    <h1>" + safeTitle + "</h1>\n" +
                "    <p>" + safeMessage + "</p>\n" +
                "    <a href=\"" + safeActionUrl + "\" class=\"btn\">" + safeActionLabel + "</a>\n" +
                "  </div>\n" +
                "</body>\n" +
                "</html>";
    }
}
