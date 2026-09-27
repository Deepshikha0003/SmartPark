package com.smartpark.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false, unique = true, length = 100)
    private String email;

    @com.fasterxml.jackson.annotation.JsonIgnore
    @Column(name = "password_hash", nullable = false, length = 128)
    private String passwordHash;

    @com.fasterxml.jackson.annotation.JsonIgnore
    @Column(name = "password_salt", nullable = false, length = 64)
    private String passwordSalt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private UserRole role = UserRole.CUSTOMER;

    @Column(name = "email_verified")
    private Boolean emailVerified = false;

    @com.fasterxml.jackson.annotation.JsonIgnore
    @Column(name = "verification_otp_hash", length = 128)
    private String verificationOtpHash;

    @com.fasterxml.jackson.annotation.JsonIgnore
    @Column(name = "verification_otp_expiry")
    private LocalDateTime verificationOtpExpiry;

    @com.fasterxml.jackson.annotation.JsonIgnore
    @Column(name = "otp_failed_attempts")
    private Integer otpFailedAttempts = 0;

    @com.fasterxml.jackson.annotation.JsonIgnore
    @Column(name = "last_otp_sent_at")
    private LocalDateTime lastOtpSentAt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public User() {
    }

    public User(String name, String email, String passwordHash, String passwordSalt, UserRole role) {
        this.name = name;
        this.email = email;
        this.passwordHash = passwordHash;
        this.passwordSalt = passwordSalt;
        this.role = role;
        this.emailVerified = (role == UserRole.ADMIN);
        this.createdAt = LocalDateTime.now();
    }

    // Getters and Setters

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    public String getPasswordSalt() {
        return passwordSalt;
    }

    public void setPasswordSalt(String passwordSalt) {
        this.passwordSalt = passwordSalt;
    }

    public UserRole getRole() {
        return role;
    }

    public void setRole(UserRole role) {
        this.role = role;
    }

    public Boolean getEmailVerified() {
        return emailVerified;
    }

    public boolean isEmailVerified() {
        return Boolean.TRUE.equals(emailVerified);
    }

    public void setEmailVerified(Boolean emailVerified) {
        this.emailVerified = emailVerified;
    }

    public String getVerificationOtpHash() {
        return verificationOtpHash;
    }

    public void setVerificationOtpHash(String verificationOtpHash) {
        this.verificationOtpHash = verificationOtpHash;
    }

    public LocalDateTime getVerificationOtpExpiry() {
        return verificationOtpExpiry;
    }

    public void setVerificationOtpExpiry(LocalDateTime verificationOtpExpiry) {
        this.verificationOtpExpiry = verificationOtpExpiry;
    }

    public Integer getOtpFailedAttempts() {
        return otpFailedAttempts != null ? otpFailedAttempts : 0;
    }

    public void setOtpFailedAttempts(Integer otpFailedAttempts) {
        this.otpFailedAttempts = otpFailedAttempts;
    }

    public LocalDateTime getLastOtpSentAt() {
        return lastOtpSentAt;
    }

    public void setLastOtpSentAt(LocalDateTime lastOtpSentAt) {
        this.lastOtpSentAt = lastOtpSentAt;
    }

    // Compatibility aliases
    public String getVerificationTokenHash() {
        return verificationOtpHash;
    }

    public void setVerificationTokenHash(String verificationTokenHash) {
        this.verificationOtpHash = verificationTokenHash;
    }

    public LocalDateTime getVerificationTokenExpiry() {
        return verificationOtpExpiry;
    }

    public void setVerificationTokenExpiry(LocalDateTime verificationTokenExpiry) {
        this.verificationOtpExpiry = verificationTokenExpiry;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
