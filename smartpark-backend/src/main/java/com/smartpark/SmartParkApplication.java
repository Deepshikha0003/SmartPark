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
        SpringApplication.run(SmartParkApplication.class, args);
    }
}
