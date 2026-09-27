package com.smartpark.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

@Entity
@Table(name = "pricing_config")
public class PricingConfig {

    @Id
    @Column(nullable = false, length = 32)
    private String id = "DEFAULT";

    @Column(name = "hourly_rate", nullable = false)
    private Double hourlyRate = 30.0;

    @Column(name = "min_charge", nullable = false)
    private Double minCharge = 30.0;

    @Column(name = "billing_rule", nullable = false, length = 64)
    private String billingRule = "PER_STARTED_HOUR"; // PER_STARTED_HOUR, PER_MINUTE

    @Column(name = "description", length = 255)
    private String description = "₹30 / started hour";

    @Column(name = "updated_at")
    private LocalDateTime updatedAt = LocalDateTime.now();

    public PricingConfig() {}

    public PricingConfig(String id, Double hourlyRate, Double minCharge, String billingRule, String description) {
        this.id = id;
        this.hourlyRate = hourlyRate;
        this.minCharge = minCharge;
        this.billingRule = billingRule;
        this.description = description;
        this.updatedAt = LocalDateTime.now();
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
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

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}
