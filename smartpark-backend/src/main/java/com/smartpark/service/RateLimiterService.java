package com.smartpark.service;

import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Lightweight, in-memory rate limiter for brute-force and abuse protection on sensitive endpoints.
 * Requires no external paid infrastructure or Redis dependencies.
 */
@Service
public class RateLimiterService {

    private static class RequestWindow {
        int count;
        Instant start;

        RequestWindow(Instant start) {
            this.count = 1;
            this.start = start;
        }
    }

    private final Map<String, RequestWindow> windows = new ConcurrentHashMap<>();

    /**
     * Attempts to acquire an execution permit for the given key (e.g. action + IP / identifier).
     *
     * @param key            unique rate limiting key
     * @param maxRequests    max allowed executions in window
     * @param windowSeconds  window length in seconds
     * @return true if allowed; false if rate limit exceeded
     */
    public synchronized boolean tryAcquire(String key, int maxRequests, long windowSeconds) {
        Instant now = Instant.now();
        RequestWindow window = windows.get(key);

        if (window == null || now.isAfter(window.start.plusSeconds(windowSeconds))) {
            windows.put(key, new RequestWindow(now));
            return true;
        }

        if (window.count < maxRequests) {
            window.count++;
            return true;
        }

        return false;
    }

    /**
     * Purges stale entries older than 10 minutes to bound memory usage.
     */
    public void cleanup() {
        Instant cutoff = Instant.now().minusSeconds(600);
        windows.entrySet().removeIf(entry -> entry.getValue().start.isBefore(cutoff));
    }
}
