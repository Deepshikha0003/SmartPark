package com.smartpark.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public class PricingDto {

    @NotNull(message = "Hourly rate is required")
    @DecimalMin(value = "1.0", message = "Hourly rate must be at least ₹1")
    private Double hourlyRate;

    @NotNull(message = "Minimum charge is required")
    @DecimalMin(value = "0.0", message = "Minimum charge cannot be negative")
    private Double minCharge;

    @NotBlank(message = "Billing rule is required")
    private String billingRule; // "PER_STARTED_HOUR" or "PER_MINUTE"

    private String description;

    public PricingDto() {}

    public PricingDto(Double hourlyRate, Double minCharge, String billingRule, String description) {
        this.hourlyRate = hourlyRate;
        this.minCharge = minCharge;
        this.billingRule = billingRule;
        this.description = description;
    }

    public Double getHourlyRate() {
        return hourlyRate;
    }

    public void setHourlyRate(Double hourlyRate) {
        this.hourlyRate = hourlyRate;
    }

    public Double getMinCharge() {
        return minCharge;
    }

    public void setMinCharge(Double minCharge) {
        this.minCharge = minCharge;
    }

    public String getBillingRule() {
        return billingRule;
    }

    public void setBillingRule(String billingRule) {
        this.billingRule = billingRule;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }
}
