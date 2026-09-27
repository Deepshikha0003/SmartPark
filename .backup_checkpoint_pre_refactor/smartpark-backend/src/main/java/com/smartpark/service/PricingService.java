package com.smartpark.service;

import com.smartpark.dto.PricingDto;
import com.smartpark.model.PricingConfig;
import com.smartpark.repository.PricingConfigRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;

@Service
public class PricingService {

    private final PricingConfigRepository pricingRepository;

    @Value("${parking.rate-per-hour:30}")
    private double defaultRatePerHour;

    public PricingService(PricingConfigRepository pricingRepository) {
        this.pricingRepository = pricingRepository;
    }

    public PricingConfig getPricing() {
        return pricingRepository.findById("DEFAULT")
                .orElseGet(() -> new PricingConfig("DEFAULT", defaultRatePerHour, defaultRatePerHour, "PER_STARTED_HOUR", "₹" + (int)defaultRatePerHour + " / started hour"));
    }

    @Transactional
    public PricingConfig updatePricing(PricingDto dto) {
        PricingConfig config = pricingRepository.findById("DEFAULT")
                .orElse(new PricingConfig("DEFAULT", dto.getHourlyRate(), dto.getMinCharge(), dto.getBillingRule(), dto.getDescription()));

        config.setHourlyRate(dto.getHourlyRate());
        config.setMinCharge(dto.getMinCharge());
        config.setBillingRule(dto.getBillingRule());

        String desc = dto.getDescription();
        if (desc == null || desc.isBlank()) {
            if ("PER_MINUTE".equalsIgnoreCase(dto.getBillingRule())) {
                desc = "₹" + dto.getHourlyRate() + " / hour (exact per-minute billing)";
            } else {
                desc = "₹" + dto.getHourlyRate() + " / started hour";
            }
        }
        config.setDescription(desc);
        config.setUpdatedAt(LocalDateTime.now());

        return pricingRepository.save(config);
    }

    /**
     * Calculates actual duration and final fee based on the active pricing configuration.
     */
    public CalculatedBill calculateBill(LocalDateTime entryTime, LocalDateTime exitTime, PricingConfig config) {
        if (entryTime == null) {
            entryTime = LocalDateTime.now().minusMinutes(1);
        }
        if (exitTime == null) {
            exitTime = LocalDateTime.now();
        }

        long seconds = Duration.between(entryTime, exitTime).getSeconds();
        long minutes = Math.max(1, (seconds + 59) / 60); // Minimum 1 minute for any parking session

        double rate = config.getHourlyRate();
        double minCharge = config.getMinCharge();
        String rule = config.getBillingRule();

        double finalFee;
        int hoursCharged = Math.max(1, (int) Math.ceil(minutes / 60.0));

        if ("PER_MINUTE".equalsIgnoreCase(rule)) {
            double minuteRate = rate / 60.0;
            finalFee = Math.max(minCharge, Math.round(minutes * minuteRate * 100.0) / 100.0);
        } else {
            // Default: PER_STARTED_HOUR
            finalFee = Math.max(minCharge, hoursCharged * rate);
        }

        long h = minutes / 60;
        long m = minutes % 60;
        String formattedDuration;
        if (h > 0) {
            formattedDuration = h + "h " + m + "m";
        } else {
            formattedDuration = m + "m";
        }

        return new CalculatedBill(minutes, hoursCharged, formattedDuration, finalFee, rate, rule, minCharge);
    }

    public static class CalculatedBill {
        private final long durationMinutes;
        private final int hoursCharged;
        private final String durationFormatted;
        private final double finalFee;
        private final double hourlyRate;
        private final String billingRule;
        private final double minCharge;

        public CalculatedBill(long durationMinutes, int hoursCharged, String durationFormatted, double finalFee, double hourlyRate, String billingRule, double minCharge) {
            this.durationMinutes = durationMinutes;
            this.hoursCharged = hoursCharged;
            this.durationFormatted = durationFormatted;
            this.finalFee = finalFee;
            this.hourlyRate = hourlyRate;
            this.billingRule = billingRule;
            this.minCharge = minCharge;
        }

        public long getDurationMinutes() { return durationMinutes; }
        public int getHoursCharged() { return hoursCharged; }
        public String getDurationFormatted() { return durationFormatted; }
        public double getFinalFee() { return finalFee; }
        public double getHourlyRate() { return hourlyRate; }
        public String getBillingRule() { return billingRule; }
        public double getMinCharge() { return minCharge; }
    }
}
