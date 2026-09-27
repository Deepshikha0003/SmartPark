package com.smartpark.dto;

public class RegisterResponse {

    private String message;
    private String email;
    private boolean emailVerificationRequired;

    public RegisterResponse() {
    }

    public RegisterResponse(String message, String email, boolean emailVerificationRequired) {
        this.message = message;
        this.email = email;
        this.emailVerificationRequired = emailVerificationRequired;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public boolean isEmailVerificationRequired() {
        return emailVerificationRequired;
    }

    public void setEmailVerificationRequired(boolean emailVerificationRequired) {
        this.emailVerificationRequired = emailVerificationRequired;
    }
}
