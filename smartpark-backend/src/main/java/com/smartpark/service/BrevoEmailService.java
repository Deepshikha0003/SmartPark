package com.smartpark.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Brevo (Sendinblue) Transactional Email Service implementation.
 * Delivers secure 6-digit OTP verification codes via Brevo API v3.
 * Includes development fallback mode with explicit configuration guards.
 */
@Service
public class BrevoEmailService implements EmailService {

    private static final Logger log = LoggerFactory.getLogger(BrevoEmailService.class);
    private static final String BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";

    @Value("${spring.profiles.active:default}")
    private String activeProfile;

    @Value("${app.email.mode:development}")
    private String emailMode;

    @Value("${brevo.api-key:}")
    private String apiKey;

    @Value("${brevo.sender-email:}")
    private String senderEmail;

    @Value("${brevo.sender-name:SmartPark}")
    private String senderName;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    @PostConstruct
    public void init() {
        if (apiKey == null || apiKey.trim().isEmpty()) {
            log.warn("[SMARTPARK] BREVO EMAIL NOT CONFIGURED");
            if ("production".equalsIgnoreCase(emailMode != null ? emailMode.trim() : "")) {
                throw new IllegalStateException("Production mode requires BREVO_API_KEY to be configured.");
            }
        } else {
            log.info("[SMARTPARK] Brevo transactional email configured (sender: {} <{}>)", senderName, senderEmail);
        }
    }

    @Override
    public void sendVerificationOtp(String toEmail, String customerName, String otp) {
        boolean isProduction = (activeProfile != null && (activeProfile.contains("prod") || activeProfile.contains("production")))
                || "production".equalsIgnoreCase(emailMode != null ? emailMode.trim() : "");
        if (isSyntheticTestEmail(toEmail)) {
            log.info("[SMARTPARK] Synthetic test email detected for automated test: {}", toEmail);
            logDevEmail(toEmail, customerName, otp);
            return;
        }

        if (apiKey != null && !apiKey.trim().isEmpty()) {
            sendViaBrevoApi(toEmail, customerName, otp);
        } else {
            if (isProduction) {
                throw new IllegalStateException("BREVO EMAIL NOT CONFIGURED: Cannot send email in production mode without BREVO_API_KEY.");
            }
            log.warn("[SMARTPARK] BREVO EMAIL NOT CONFIGURED");
            logDevEmail(toEmail, customerName, otp);
        }
    }

    private boolean isSyntheticTestEmail(String email) {
        if (email == null) return false;
        String lower = email.trim().toLowerCase();
        return lower.endsWith("@smartpark.demo") || lower.endsWith(".local") || lower.endsWith("@example.com");
    }

    private void sendViaBrevoApi(String toEmail, String customerName, String otp) {
        try {
            Map<String, Object> payload = new HashMap<>();

            Map<String, String> sender = new HashMap<>();
            sender.put("name", senderName != null && !senderName.isBlank() ? senderName : "SmartPark");
            sender.put("email", senderEmail != null && !senderEmail.isBlank() ? senderEmail : "noreply@smartpark.com");
            payload.put("sender", sender);

            Map<String, String> recipient = new HashMap<>();
            recipient.put("email", toEmail);
            recipient.put("name", (customerName != null && !customerName.isBlank()) ? customerName : toEmail);
            payload.put("to", List.of(recipient));

            payload.put("subject", "SmartPark Email Verification OTP");
            payload.put("htmlContent", buildOtpHtmlContent(customerName, otp));
            payload.put("textContent", "Hello" + (customerName != null && !customerName.isBlank() ? " " + customerName : "") + ",\n\nYour SmartPark email verification OTP is: " + otp + "\n\nThis OTP is valid for 10 minutes. Do not share this OTP with anyone.\n\nSmartPark Platform");

            String jsonPayload = objectMapper.writeValueAsString(payload);

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(BREVO_API_URL))
                    .timeout(Duration.ofSeconds(15))
                    .header("api-key", apiKey.trim())
                    .header("Content-Type", "application/json")
                    .header("accept", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(jsonPayload))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                log.info("[SMARTPARK] Verification OTP email successfully delivered via Brevo to {} (status: {})", toEmail, response.statusCode());
            } else {
                log.error("[SMARTPARK] Brevo email delivery failed for {} with status {}: {}", toEmail, response.statusCode(), response.body());
                if ("production".equalsIgnoreCase(emailMode != null ? emailMode.trim() : "")) {
                    throw new RuntimeException("Failed to send verification email via Brevo. Provider returned HTTP " + response.statusCode());
                }
            }
        } catch (Exception e) {
            log.error("[SMARTPARK] Exception while sending email via Brevo to {}: {}", toEmail, e.getMessage());
            if ("production".equalsIgnoreCase(emailMode != null ? emailMode.trim() : "")) {
                throw new RuntimeException("Failed to send verification email via Brevo.", e);
            }
        }
    }

    private void logDevEmail(String toEmail, String customerName, String otp) {
        String displayName = (customerName != null && !customerName.isBlank()) ? customerName : "Customer";
        String devOutput = "\n" +
                "==========================================================\n" +
                "[SMARTPARK DEV EMAIL] (DEVELOPMENT LOG ONLY - NO EXTERNAL SMTP)\n" +
                "To: " + toEmail + "\n" +
                "Recipient: " + displayName + "\n" +
                "Subject: SmartPark Email Verification OTP\n" +
                "OTP: " + otp + "\n" +
                "Expires in: 10 minutes\n" +
                "==========================================================\n";
        log.info("Development verification OTP generated for: {}", toEmail);
        System.out.println(devOutput);
    }

    private String buildOtpHtmlContent(String customerName, String otp) {
        String greeting = (customerName != null && !customerName.isBlank())
                ? "Hello " + customerName + ","
                : "Hello,";

        return "<!DOCTYPE html>\n" +
                "<html lang=\"en\">\n" +
                "<head>\n" +
                "  <meta charset=\"UTF-8\">\n" +
                "  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n" +
                "  <title>SmartPark Email Verification OTP</title>\n" +
                "  <style>\n" +
                "    body { margin:0; padding:0; background-color:#0A0F1D; font-family:'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color:#F8FAFC; }\n" +
                "    .container { max-width:520px; margin:40px auto; background-color:#131B2E; border:1px solid #1E293B; border-radius:14px; overflow:hidden; box-shadow:0 12px 32px rgba(0,0,0,0.4); }\n" +
                "    .header { background:#1E293B; padding:28px; text-align:center; border-bottom:1px solid #334155; }\n" +
                "    .brand { font-size:24px; font-weight:800; color:#3B82F6; letter-spacing:1px; margin:0; }\n" +
                "    .content { padding:32px 28px; }\n" +
                "    h2 { font-size:20px; font-weight:700; color:#FFFFFF; margin-top:0; margin-bottom:16px; }\n" +
                "    p { font-size:14.5px; line-height:1.6; color:#94A3B8; margin:0 0 16px 0; }\n" +
                "    .otp-card { background:#0A0F1D; border:2px dashed #3B82F6; border-radius:10px; padding:20px; text-align:center; margin:28px 0; }\n" +
                "    .otp-code { font-family:'Courier New', Courier, monospace; font-size:36px; font-weight:800; letter-spacing:8px; color:#60A5FA; margin:0; }\n" +
                "    .notice { font-size:13px; color:#64748B; line-height:1.5; border-top:1px solid #1E293B; padding-top:20px; margin-top:24px; }\n" +
                "    .footer { background:#0A0F1D; padding:20px; text-align:center; font-size:12px; color:#475569; }\n" +
                "  </style>\n" +
                "</head>\n" +
                "<body>\n" +
                "  <div class=\"container\">\n" +
                "    <div class=\"header\">\n" +
                "      <div class=\"brand\">SMARTPARK</div>\n" +
                "    </div>\n" +
                "    <div class=\"content\">\n" +
                "      <h2>Verify your email address</h2>\n" +
                "      <p>" + greeting + "</p>\n" +
                "      <p>Use the following OTP to verify your SmartPark account:</p>\n" +
                "      <div class=\"otp-card\">\n" +
                "        <div class=\"otp-code\">" + otp + "</div>\n" +
                "      </div>\n" +
                "      <p><strong>This OTP expires in 10 minutes.</strong></p>\n" +
                "      <p>Do not share this OTP with anyone.</p>\n" +
                "      <div class=\"notice\">\n" +
                "        <p>If you did not create this account, you can ignore this email.</p>\n" +
                "      </div>\n" +
                "    </div>\n" +
                "    <div class=\"footer\">\n" +
                "      &copy; 2026 SmartPark Platform. All rights reserved.\n" +
                "    </div>\n" +
                "  </div>\n" +
                "</body>\n" +
                "</html>";
    }
}
