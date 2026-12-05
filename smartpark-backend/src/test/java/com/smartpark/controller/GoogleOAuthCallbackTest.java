package com.smartpark.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.smartpark.dto.GoogleUserInfo;
import com.smartpark.dto.UserResponse;
import com.smartpark.model.UserRole;
import com.smartpark.service.GoogleOAuthService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Regression tests for Google OAuth callback and success bridge HTML serialization.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class GoogleOAuthCallbackTest {

    @TestConfiguration
    static class StubGoogleOAuthConfig {
        @Bean
        @Primary
        GoogleOAuthService stubGoogleOAuthService() {
            return new GoogleOAuthService() {
                @Override
                public boolean validateAndConsumeState(String state) {
                    if ("valid-state-token".equals(state)) {
                        return true;
                    }
                    return super.validateAndConsumeState(state);
                }

                @Override
                public GoogleUserInfo exchangeCodeForUserInfo(String code) {
                    if ("valid-auth-code".equals(code)) {
                        return new GoogleUserInfo(
                                "sub-999",
                                "oauth_regression@gmail.com",
                                true,
                                "OAuth </script> Tester & Co",
                                null
                        );
                    }
                    return super.exchangeCodeForUserInfo(code);
                }
            };
        }
    }

    @Autowired
    private AuthController authController;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private MockMvc mockMvc;

    @Test
    void successBridgeSerializesLocalDateTimeCreatedAtAndEscapesHtmlSensitiveChars() throws Exception {
        UserResponse userWithCreatedAt = new UserResponse(
                42L,
                "Driver </script><script>alert(1)</script> & Co",
                "driver@gmail.com",
                UserRole.CUSTOMER,
                LocalDateTime.of(2026, 12, 5, 18, 10, 0)
        );

        String html = authController.buildGoogleSuccessBridgeHtml("test-session-token-123", userWithCreatedAt);

        assertTrue(html.contains("sessionStorage.setItem('sp_cust_token'"),
                "Success bridge must store sp_cust_token in sessionStorage");
        assertTrue(html.contains("sessionStorage.setItem('sp_cust_user'"),
                "Success bridge must store sp_cust_user in sessionStorage");
        assertTrue(html.contains("window.location.replace('/customer')"),
                "Success bridge must redirect to /customer");
        assertFalse(html.contains("window.location.replace('/login');"),
                "Success bridge must not fall back to /login");

        // Verify script-tag injection characters are escaped inside the embedded JS literal
        assertTrue(html.contains("\\u003c/script\\u003e"),
                "HTML-sensitive '<' and '>' must be unicode-escaped inside inline script");
        assertTrue(html.contains("\\u0026"),
                "'&' must be unicode-escaped inside inline script");
        assertFalse(html.contains("<script>alert(1)</script>"),
                "Unescaped script tags must never appear inside the bridge HTML");
        assertTrue(html.contains("2026-12-05T18:10:00"),
                "LocalDateTime createdAt must serialize via Spring's JavaTimeModule");

        // Verify the embedded sp_cust_user literal unescapes back to valid JSON with createdAt
        Matcher userMatcher = Pattern.compile("sessionStorage\\.setItem\\('sp_cust_user',\\s*(\".*\")\\);")
                .matcher(html);
        assertTrue(userMatcher.find(), "Embedded sp_cust_user JS string literal must be present");
        String jsLiteralUnescaped = userMatcher.group(1)
                .replace("\\u003c", "<")
                .replace("\\u003e", ">")
                .replace("\\u0026", "&");
        String rawUserJson = objectMapper.readValue(jsLiteralUnescaped, String.class);
        JsonNode parsedUser = objectMapper.readTree(rawUserJson);
        assertEquals(42L, parsedUser.get("id").asLong());
        assertEquals("Driver </script><script>alert(1)</script> & Co", parsedUser.get("name").asText());
        assertEquals("2026-12-05T18:10:00", parsedUser.get("createdAt").asText());
    }

    @Test
    void successBridgeThrowsInsteadOfSilentlyRedirectingWhenSessionMissing() {
        UserResponse user = new UserResponse(
                1L,
                "Valid User",
                "valid@gmail.com",
                UserRole.CUSTOMER,
                LocalDateTime.now()
        );

        assertThrows(IllegalStateException.class,
                () -> authController.buildGoogleSuccessBridgeHtml("  ", user));
        assertThrows(IllegalStateException.class,
                () -> authController.buildGoogleSuccessBridgeHtml("token", null));
    }

    @Test
    void googleCallbackCreatesSessionRendersBridgeAndRedirectsToCustomerDashboard() throws Exception {
        String responseHtml = mockMvc.perform(get("/api/auth/google/callback")
                        .param("code", "valid-auth-code")
                        .param("state", "valid-state-token"))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("text/html"))
                .andReturn()
                .getResponse()
                .getContentAsString();

        assertTrue(responseHtml.contains("sessionStorage.setItem('sp_cust_token'"));
        assertTrue(responseHtml.contains("sessionStorage.setItem('sp_cust_user'"));
        assertTrue(responseHtml.contains("window.location.replace('/customer')"));
        assertFalse(responseHtml.contains("window.location.replace('/login');"));
        assertTrue(responseHtml.contains("\\u003c/script\\u003e"));

        // Extract issued bearer token from bridge script and verify /api/auth/me accepts it
        Matcher matcher = Pattern.compile("sessionStorage\\.setItem\\('sp_cust_token',\\s*\"([^\"]+)\"\\)")
                .matcher(responseHtml);
        assertTrue(matcher.find(), "Issued session token should be embedded in bridge HTML");
        String issuedToken = matcher.group(1);

        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + issuedToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("oauth_regression@gmail.com"))
                .andExpect(jsonPath("$.role").value("CUSTOMER"))
                .andExpect(jsonPath("$.createdAt").isNotEmpty());
    }
}
