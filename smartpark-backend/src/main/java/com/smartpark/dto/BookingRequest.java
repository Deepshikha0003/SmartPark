package com.smartpark.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public class BookingRequest {

    @NotBlank(message = "Customer name cannot be empty.")
    private String customerName;

    @NotBlank(message = "Vehicle number cannot be empty.")
    private String vehicleNumber;

    @NotNull(message = "Parking duration is required.")
    @Min(value = 1, message = "Parking duration must be greater than 0.")
    @Max(value = 24, message = "Parking duration cannot exceed 24 hours.")
    private Integer durationHours;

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

    public Integer getDurationHours() {
        return durationHours;
    }

    public void setDurationHours(Integer durationHours) {
        this.durationHours = durationHours;
    }
}
