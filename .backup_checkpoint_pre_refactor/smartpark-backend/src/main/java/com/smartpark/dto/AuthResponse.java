package com.smartpark.dto;

public class AuthResponse {

    private String token;
    private UserResponse user;
    private long expiresInSeconds;

    public AuthResponse() {
    }

    public AuthResponse(String token, UserResponse user, long expiresInSeconds) {
        this.token = token;
        this.user = user;
        this.expiresInSeconds = expiresInSeconds;
    }

    public String getToken() {
        return token;
    }

    public UserResponse getUser() {
        return user;
    }

    public long getExpiresInSeconds() {
        return expiresInSeconds;
    }
}
