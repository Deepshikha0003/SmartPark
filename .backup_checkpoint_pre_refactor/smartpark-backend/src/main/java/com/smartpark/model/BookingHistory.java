package com.smartpark.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.LocalDateTime;

/**
 * An immutable audit record written every time a slot is booked, cancelled,
 * blocked, or unblocked. Total revenue is derived from BOOKED rows here
 * rather than stored as a separate mutable counter, so it can never drift
 * out of sync with the actual bookings.
 */
@Entity
@Table(name = "booking_history")
public class BookingHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "slot_id", nullable = false, length = 8)
    private String slotId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20, columnDefinition = "varchar(20)")
    private HistoryAction action;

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

    @Column(name = "timestamp", nullable = false)
    private LocalDateTime timestamp;

    public BookingHistory() {
    }

    public BookingHistory(String slotId, HistoryAction action, String customerName,
                           String vehicleNumber, Integer durationHours, Double fee) {
        this(null, slotId, action, customerName, vehicleNumber, durationHours, fee);
    }

    public BookingHistory(Long userId, String slotId, HistoryAction action, String customerName,
                           String vehicleNumber, Integer durationHours, Double fee) {
        this.userId = userId;
        this.slotId = slotId;
        this.action = action;
        this.customerName = customerName;
        this.vehicleNumber = vehicleNumber;
        this.durationHours = durationHours;
        this.fee = fee;
        this.timestamp = LocalDateTime.now();
    }

    /** The original UI shows an action badge and a status column that mirror each other. */
    public String getStatus() {
        return action == null ? null : action.name();
    }

    // ===================== Getters / Setters =====================

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getSlotId() {
        return slotId;
    }

    public void setSlotId(String slotId) {
        this.slotId = slotId;
    }

    public HistoryAction getAction() {
        return action;
    }

    public void setAction(HistoryAction action) {
        this.action = action;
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

    public LocalDateTime getTimestamp() {
        return timestamp;
    }

    public void setTimestamp(LocalDateTime timestamp) {
        this.timestamp = timestamp;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }
}
