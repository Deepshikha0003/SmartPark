package com.smartpark.dto;

public class RevenueDetailResponse {

    private double totalRevenue;
    private long totalBookings;
    private long cancelledBookings;
    private long activeBookings;
    private double averageBookingAmount;

    public RevenueDetailResponse(double totalRevenue, long totalBookings, long cancelledBookings,
                                  long activeBookings, double averageBookingAmount) {
        this.totalRevenue = totalRevenue;
        this.totalBookings = totalBookings;
        this.cancelledBookings = cancelledBookings;
        this.activeBookings = activeBookings;
        this.averageBookingAmount = averageBookingAmount;
    }

    public double getTotalRevenue() {
        return totalRevenue;
    }

    public long getTotalBookings() {
        return totalBookings;
    }

    public long getCancelledBookings() {
        return cancelledBookings;
    }

    public long getActiveBookings() {
        return activeBookings;
    }

    public double getAverageBookingAmount() {
        return averageBookingAmount;
    }
}
