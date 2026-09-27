package com.smartpark.config;

import jakarta.servlet.Filter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.io.IOException;

/**
 * Filter adding comprehensive production security headers across all web requests.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class SecurityHeadersFilter implements Filter {

    @Override
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        if (response instanceof HttpServletResponse httpRes) {
            HttpServletRequest httpReq = (HttpServletRequest) request;

            // Prevent MIME type sniffing
            httpRes.setHeader("X-Content-Type-Options", "nosniff");

            // Clickjacking protection (legacy X-Frame-Options + modern CSP frame-ancestors)
            httpRes.setHeader("X-Frame-Options", "DENY");

            // Referrer policy
            httpRes.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");

            // Permissions policy
            httpRes.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

            // Content-Security-Policy tailored for SmartPark single-page app and Google OAuth
            httpRes.setHeader("Content-Security-Policy",
                    "default-src 'self'; " +
                    "font-src 'self' https://fonts.gstatic.com data:; " +
                    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
                    "script-src 'self' 'unsafe-inline' https://accounts.google.com; " +
                    "img-src 'self' data: https:; " +
                    "connect-src 'self' https://api.brevo.com https://accounts.google.com https://oauth2.googleapis.com; " +
                    "frame-ancestors 'none';"
            );

            // Strict-Transport-Security if served over HTTPS or behind reverse proxy
            String proto = httpReq.getHeader("X-Forwarded-Proto");
            if (httpReq.isSecure() || "https".equalsIgnoreCase(proto)) {
                httpRes.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
            }
        }
        chain.doFilter(request, response);
    }
}
