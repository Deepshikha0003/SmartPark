package com.smartpark.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * Public, safe health check endpoints for cloud infrastructure (Railway, Docker, load balancers).
 * Does not expose internal environment, beans, or configuration details.
 */
@RestController
public class HealthCheckController {

    @GetMapping({"/actuator/health", "/api/health"})
    public ResponseEntity<Map<String, String>> health() {
        return ResponseEntity.ok(Map.of(
                "status", "UP"
        ));
    }
}
