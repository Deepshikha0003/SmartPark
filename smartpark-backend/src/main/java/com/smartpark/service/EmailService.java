package com.smartpark.service;

public interface EmailService {

    /**
     * Sends a 6-digit verification OTP email to the given recipient.
     *
     * @param toEmail      Recipient email address
     * @param customerName Customer name
     * @param otp          6-digit numeric OTP
     */
    void sendVerificationOtp(String toEmail, String customerName, String otp);

    /**
     * Legacy verification email delivery method (backward compatibility).
     *
     * @param toEmail         Recipient email address
     * @param verificationUrl The complete one-time verification URL
     */
    default void sendVerificationEmail(String toEmail, String verificationUrl) {
        sendVerificationOtp(toEmail, "Customer", "000000");
    }
}
