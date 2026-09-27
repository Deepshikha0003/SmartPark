package com.smartpark.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

/**
 * Represents a single parking slot (P1..P8).
 *
 * Business rule preserved from the original console app:
 *   isAvailable == (status == AVAILABLE)
 *   fee = durationHours * RATE_PER_HOUR
 */
@Entity
@Table(name = "parking_slots")
public class ParkingSlot {

    @Id
    @Column(length = 8, nullable = false, updatable = false)
    private String id; // "P1".."P8"

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private SlotStatus status = SlotStatus.AVAILABLE;

    @Column(name = "user_id")
    private Long userId;

    @Column(name = "customer_name")
    private String customerName;

    @Column(name = "vehicle_number")
    private String vehicleNumber;

    @Column(name = "duration_hours")
    private Integer durationHours;

    @Column(name = "fee")
    private Double fee;

    @Column(name = "booked_at")
    private LocalDateTime bookedAt;

    @Column(name = "entry_time")
    private LocalDateTime entryTime;

    @Column(name = "active_session_id")
    private Long activeSessionId;

    public ParkingSlot() {
    }

    public ParkingSlot(String id) {
        this.id = id;
        this.status = SlotStatus.AVAILABLE;
    }

    public boolean isAvailable() {
        return this.status == SlotStatus.AVAILABLE;
    }

    /** Clears booking details when a slot is cancelled or reset to available. */
    public void clearBookingDetails() {
        this.userId = null;
        this.customerName = null;
        this.vehicleNumber = null;
        this.durationHours = null;
        this.fee = null;
        this.bookedAt = null;
        this.entryTime = null;
        this.activeSessionId = null;
    }

    // ===================== Getters / Setters =====================

    public Long getActiveSessionId() {
        return activeSessionId;
    }

    public void setActiveSessionId(Long activeSessionId) {
        this.activeSessionId = activeSessionId;
    }

    public LocalDateTime getEntryTime() {
        return entryTime != null ? entryTime : bookedAt;
    }

    public void setEntryTime(LocalDateTime entryTime) {
        this.entryTime = entryTime;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public SlotStatus getStatus() {
        return status;
    }

    public void setStatus(SlotStatus status) {
        this.status = status;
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

    public Integer getDurationHours() {
        return durationHours;
    }

    public void setDurationHours(Integer durationHours) {
        this.durationHours = durationHours;
    }

    public Double getFee() {
        return fee;
    }

    public void setFee(Double fee) {
        this.fee = fee;
    }

    public LocalDateTime getBookedAt() {
        return bookedAt;
    }

    public void setBookedAt(LocalDateTime bookedAt) {
        this.bookedAt = bookedAt;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }
}
