package com.smartpark.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public class BookingRequest {

    @jakarta.validation.constraints.Size(max = 100, message = "Customer name cannot exceed 100 characters.")
    private String customerName;

    @NotBlank(message = "Vehicle number cannot be empty.")
    @jakarta.validation.constraints.Size(min = 2, max = 20, message = "Vehicle number must be between 2 and 20 characters.")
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
