package com.smartpark.dto;

public class DashboardStatsResponse {

    private int totalSlots;
    private long available;
    private long occupied;
    private long maintenance;
    private double occupancyRate;
    private double totalRevenue;
    private long totalBookings;

    public DashboardStatsResponse(int totalSlots, long available, long occupied, long maintenance,
                                   double occupancyRate, double totalRevenue, long totalBookings) {
        this.totalSlots = totalSlots;
        this.available = available;
        this.occupied = occupied;
        this.maintenance = maintenance;
        this.occupancyRate = occupancyRate;
        this.totalRevenue = totalRevenue;
        this.totalBookings = totalBookings;
    }

    public int getTotalSlots() {
        return totalSlots;
    }

    public long getAvailable() {
        return available;
    }

    public long getOccupied() {
        return occupied;
    }

    public long getMaintenance() {
        return maintenance;
    }

    public double getOccupancyRate() {
        return occupancyRate;
    }

    public double getTotalRevenue() {
        return totalRevenue;
    }

    public long getTotalBookings() {
        return totalBookings;
    }
}
