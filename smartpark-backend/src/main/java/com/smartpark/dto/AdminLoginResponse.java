package com.smartpark.dto;

public class AdminLoginResponse {

    private String token;
    private long expiresInSeconds;

    public AdminLoginResponse(String token, long expiresInSeconds) {
        this.token = token;
        this.expiresInSeconds = expiresInSeconds;
    }

    public String getToken() {
        return token;
    }

    public long getExpiresInSeconds() {
        return expiresInSeconds;
    }
}
