package com.smartpark.dto;

import java.time.LocalDateTime;

public class SessionReceiptResponse {
    private Long sessionId;
    private String sessionRef;
    private String slotId;
    private Long userId;
    private String customerName;
    private String vehicleNumber;
    private LocalDateTime entryTime;
    private LocalDateTime exitTime;
    private Long durationMinutes;
    private String durationFormatted;
    private Double hourlyRate;
    private String billingRule;
    private Double minCharge;
    private Double finalAmount;
    private String status;

    public SessionReceiptResponse() {}

    public SessionReceiptResponse(Long sessionId, String sessionRef, String slotId, Long userId,
                                  String customerName, String vehicleNumber, LocalDateTime entryTime,
                                  LocalDateTime exitTime, Long durationMinutes, String durationFormatted,
                                  Double hourlyRate, String billingRule, Double minCharge,
                                  Double finalAmount, String status) {
        this.sessionId = sessionId;
        this.sessionRef = sessionRef;
        this.slotId = slotId;
        this.userId = userId;
        this.customerName = customerName;
        this.vehicleNumber = vehicleNumber;
        this.entryTime = entryTime;
        this.exitTime = exitTime;
        this.durationMinutes = durationMinutes;
        this.durationFormatted = durationFormatted;
        this.hourlyRate = hourlyRate;
        this.billingRule = billingRule;
        this.minCharge = minCharge;
        this.finalAmount = finalAmount;
        this.status = status;
    }

    public Long getSessionId() {
        return sessionId;
    }

    public void setSessionId(Long sessionId) {
        this.sessionId = sessionId;
    }

    public String getSessionRef() {
        return sessionRef;
    }

    public void setSessionRef(String sessionRef) {
        this.sessionRef = sessionRef;
    }

    public String getSlotId() {
        return slotId;
    }

    public void setSlotId(String slotId) {
        this.slotId = slotId;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public String getCustomerName() {
        return customerName;
    }

    public void setCustomerName(String customerName) {
        this.customerName = customerName;
    }

    public String getVehicleNumber() {
        return vehicleNumber;
    }

    public void setVehicleNumber(String vehicleNumber) {
        this.vehicleNumber = vehicleNumber;
    }

    public LocalDateTime getEntryTime() {
        return entryTime;
    }

    public void setEntryTime(LocalDateTime entryTime) {
        this.entryTime = entryTime;
    }

    public LocalDateTime getExitTime() {
        return exitTime;
    }

    public void setExitTime(LocalDateTime exitTime) {
        this.exitTime = exitTime;
    }

    public Long getDurationMinutes() {
        return durationMinutes;
    }

    public void setDurationMinutes(Long durationMinutes) {
        this.durationMinutes = durationMinutes;
    }

    public String getDurationFormatted() {
        return durationFormatted;
    }

    public void setDurationFormatted(String durationFormatted) {
        this.durationFormatted = durationFormatted;
    }

    public Double getHourlyRate() {
        return hourlyRate;
    }

    public void setHourlyRate(Double hourlyRate) {
        this.hourlyRate = hourlyRate;
    }

    public String getBillingRule() {
        return billingRule;
    }

    public void setBillingRule(String billingRule) {
        this.billingRule = billingRule;
    }

    public Double getMinCharge() {
        return minCharge;
    }

    public void setMinCharge(Double minCharge) {
        this.minCharge = minCharge;
    }

    public Double getFinalAmount() {
        return finalAmount;
    }

    public Double getFinalFee() {
        return finalAmount;
    }

    public void setFinalAmount(Double finalAmount) {
        this.finalAmount = finalAmount;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }
}
