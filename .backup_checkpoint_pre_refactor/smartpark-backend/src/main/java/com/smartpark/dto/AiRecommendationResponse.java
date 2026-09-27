package com.smartpark.dto;

public class AiRecommendationResponse {

    private double occupancyRate;
    private String trafficLevel;   // LOW TRAFFIC | MODERATE TRAFFIC | PEAK RUSH
    private String trafficMessage;
    private String recommendedSlotId; // null if no slot is available
    private String reason;

    public AiRecommendationResponse(double occupancyRate, String trafficLevel, String trafficMessage,
                                     String recommendedSlotId, String reason) {
        this.occupancyRate = occupancyRate;
        this.trafficLevel = trafficLevel;
        this.trafficMessage = trafficMessage;
        this.recommendedSlotId = recommendedSlotId;
        this.reason = reason;
    }

    public double getOccupancyRate() {
        return occupancyRate;
    }

    public String getTrafficLevel() {
        return trafficLevel;
    }

    public String getTrafficMessage() {
        return trafficMessage;
    }

    public String getRecommendedSlotId() {
        return recommendedSlotId;
    }

    public String getReason() {
        return reason;
    }
}
