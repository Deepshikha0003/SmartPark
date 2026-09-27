package com.smartpark;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Entry point for the SmartPark backend.
 *
 * This service is a REST API replacement for the original Java console
 * application's business logic (slot booking, cancellation, admin
 * maintenance, revenue, and the rule-based AI recommendation), backed by
 * MySQL via Spring Data JPA.
 */
@SpringBootApplication
public class SmartParkApplication {
    public static void main(String[] args) {
        loadDotEnvIfPresent();
        SpringApplication.run(SmartParkApplication.class, args);
    }

    private static void loadDotEnvIfPresent() {
        java.nio.file.Path[] candidates = new java.nio.file.Path[]{
                java.nio.file.Paths.get(".env"),
                java.nio.file.Paths.get("../.env"),
                java.nio.file.Paths.get(System.getProperty("user.dir", "."), ".env"),
                java.nio.file.Paths.get("C:/Smartpark/.env")
        };

        for (java.nio.file.Path path : candidates) {
            if (path != null && java.nio.file.Files.isRegularFile(path)) {
                try {
                    java.util.List<String> lines = java.nio.file.Files.readAllLines(path, java.nio.charset.StandardCharsets.UTF_8);
                    int count = 0;
                    for (String line : lines) {
                        String trimmed = line.trim();
                        if (trimmed.isEmpty() || trimmed.startsWith("#")) {
                            continue;
                        }
                        int eqIdx = trimmed.indexOf('=');
                        if (eqIdx > 0) {
                            String key = trimmed.substring(0, eqIdx).trim();
                            String val = trimmed.substring(eqIdx + 1).trim();
                            if ((val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("'") && val.endsWith("'"))) {
                                if (val.length() >= 2) {
                                    val = val.substring(1, val.length() - 1);
                                }
                            }
                            // Set raw key
                            if (System.getProperty(key) == null && System.getenv(key) == null) {
                                System.setProperty(key, val);
                            }
                            // Set dashed property variant (e.g. brevo.api-key)
                            String dashedKey = key.toLowerCase().replace('_', '-');
                            if (System.getProperty(dashedKey) == null && System.getenv(dashedKey) == null) {
                                System.setProperty(dashedKey, val);
                            }
                            // Set dotted property variant (e.g. app.email.mode)
                            String dottedKey = key.toLowerCase().replace('_', '.');
                            if (System.getProperty(dottedKey) == null && System.getenv(dottedKey) == null) {
                                System.setProperty(dottedKey, val);
                            }
                            count++;
                        }
                    }
                    System.out.println("[SMARTPARK] Environment configured from .env (" + count + " properties loaded)");
                    break;
                } catch (Exception ignored) {
                }
            }
        }
    }
}
