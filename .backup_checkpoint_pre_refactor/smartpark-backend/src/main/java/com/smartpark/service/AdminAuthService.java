package com.smartpark.service;

import org.springframework.stereotype.Service;

@Service
public class AdminAuthService {

    private final AuthService authService;

    public AdminAuthService(AuthService authService) {
        this.authService = authService;
    }

    public String login(String username, String password) {
        return authService.adminLogin(username, password).getToken();
    }

    public long getTokenTtlSeconds() {
        return authService.getTokenTtlSeconds();
    }

    public boolean isValid(String token) {
        return authService.isAdmin(token);
    }

    public void logout(String token) {
        authService.logout(token);
    }
}
