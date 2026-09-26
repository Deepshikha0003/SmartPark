package com.smartpark.service;

import com.smartpark.dto.AiRecommendationResponse;
import com.smartpark.dto.BookingRequest;
import com.smartpark.dto.DashboardStatsResponse;
import com.smartpark.dto.RevenueDetailResponse;
import com.smartpark.exception.SlotNotFoundException;
import com.smartpark.exception.SlotUnavailableException;
import com.smartpark.model.BookingHistory;
import com.smartpark.model.HistoryAction;
import com.smartpark.model.ParkingSlot;
import com.smartpark.model.SlotStatus;
import com.smartpark.repository.BookingHistoryRepository;
import com.smartpark.repository.ParkingSlotRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

/**
 * Contains every business rule from the original Java console application.
 * Do not change these rules without updating the frontend and README to match.
 */
@Service
public class ParkingService {

    private final ParkingSlotRepository slotRepository;
    private final BookingHistoryRepository historyRepository;

    @Value("${parking.total-slots:8}")
    private int totalSlots;

    @Value("${parking.rate-per-hour:30}")
    private double ratePerHour;

    @Value("${parking.max-duration-hours:24}")
    private int maxDurationHours;

    @Value("${parking.traffic.moderate-threshold:40}")
    private double moderateThreshold;

    @Value("${parking.traffic.peak-threshold:75}")
    private double peakThreshold;

    public ParkingService(ParkingSlotRepository slotRepository, BookingHistoryRepository historyRepository) {
        this.slotRepository = slotRepository;
        this.historyRepository = historyRepository;
    }

    // ===================== SLOTS =====================

    public List<ParkingSlot> getAllSlots() {
        return slotRepository.findAllByOrderByIdAsc();
    }

    public ParkingSlot getSlot(String slotId) {
        return slotRepository.findById(slotId)
                .orElseThrow(() -> new SlotNotFoundException(slotId));
    }

    public ParkingSlot getSlotForUpdate(String slotId) {
        return slotRepository.findByIdForUpdate(slotId)
                .orElseThrow(() -> new SlotNotFoundException(slotId));
    }

    @Transactional
    public ParkingSlot bookSlot(String slotId, BookingRequest request) {
        return bookSlot(slotId, request, null);
    }

    @Transactional
    public ParkingSlot bookSlot(String slotId, BookingRequest request, Long userId) {
        ParkingSlot slot = getSlotForUpdate(slotId);

        if (slot.getStatus() == SlotStatus.MAINTENANCE) {
            throw new SlotUnavailableException("Slot " + slotId + " is currently under maintenance.");
        }
        if (slot.getStatus() == SlotStatus.BOOKED) {
            throw new SlotUnavailableException("Slot " + slotId + " is already booked.");
        }
        if (request.getDurationHours() == null || request.getDurationHours() <= 0) {
            throw new IllegalArgumentException("Parking duration must be greater than 0.");
        }
        if (request.getDurationHours() > maxDurationHours) {
            throw new IllegalArgumentException("Parking duration cannot exceed " + maxDurationHours + " hours.");
        }

        double fee = request.getDurationHours() * ratePerHour;

        slot.setStatus(SlotStatus.BOOKED);
        slot.setUserId(userId);
        String custName = (request.getCustomerName() != null && !request.getCustomerName().isBlank())
                ? request.getCustomerName().trim() : "Customer";
        slot.setCustomerName(custName);
        slot.setVehicleNumber(request.getVehicleNumber().trim());
        slot.setDurationHours(request.getDurationHours());
        slot.setFee(fee);
        slot.setBookedAt(java.time.LocalDateTime.now());
        slotRepository.save(slot);

        historyRepository.save(new BookingHistory(
                userId, slot.getId(), HistoryAction.BOOKED, slot.getCustomerName(),
                slot.getVehicleNumber(), slot.getDurationHours(), fee));

        return slot;
    }

    @Transactional
    public ParkingSlot cancelBooking(String slotId) {
        return cancelBooking(slotId, null);
    }

    @Transactional
    public ParkingSlot cancelBooking(String slotId, Long requestingUserId) {
        ParkingSlot slot = getSlotForUpdate(slotId);

        if (slot.getStatus() != SlotStatus.BOOKED) {
            throw new SlotUnavailableException("Slot " + slotId + " does not have an active booking.");
        }

        if (requestingUserId != null && slot.getUserId() != null && !slot.getUserId().equals(requestingUserId)) {
            throw new com.smartpark.exception.UnauthorizedException("You can only cancel your own bookings.");
        }

        historyRepository.save(new BookingHistory(
                slot.getUserId(), slot.getId(), HistoryAction.CANCELLED, slot.getCustomerName(),
                slot.getVehicleNumber(), slot.getDurationHours(), slot.getFee()));

        slot.setStatus(SlotStatus.AVAILABLE);
        slot.clearBookingDetails();
        slotRepository.save(slot);

        return slot;
    }

    public List<ParkingSlot> getCustomerActiveBookings(Long userId) {
        if (userId == null) return List.of();
        return slotRepository.findByUserId(userId);
    }

    public List<BookingHistory> getCustomerHistory(Long userId) {
        if (userId == null) return List.of();
        return historyRepository.findByUserIdOrderByTimestampDesc(userId);
    }

    @Transactional
    public ParkingSlot blockSlot(String slotId) {
        ParkingSlot slot = getSlotForUpdate(slotId);
        if (slot.getStatus() == SlotStatus.BOOKED) {
            throw new SlotUnavailableException(
                    "Slot " + slotId + " has an active booking. Cancel it before blocking.");
        }
        slot.setStatus(SlotStatus.MAINTENANCE);
        slotRepository.save(slot);
        historyRepository.save(new BookingHistory(slot.getId(), HistoryAction.BLOCKED, null, null, null, null));
        return slot;
    }

    @Transactional
    public ParkingSlot unblockSlot(String slotId) {
        ParkingSlot slot = getSlotForUpdate(slotId);
        if (slot.getStatus() != SlotStatus.MAINTENANCE) {
            throw new SlotUnavailableException("Slot " + slotId + " is not currently blocked.");
        }
        slot.setStatus(SlotStatus.AVAILABLE);
        slotRepository.save(slot);
        historyRepository.save(new BookingHistory(slot.getId(), HistoryAction.UNBLOCKED, null, null, null, null));
        return slot;
    }

    // ===================== DASHBOARD / STATS =====================

    public DashboardStatsResponse getDashboardStats() {
        long available = slotRepository.countByStatus(SlotStatus.AVAILABLE);
        long occupied = slotRepository.countByStatus(SlotStatus.BOOKED);
        long maintenance = slotRepository.countByStatus(SlotStatus.MAINTENANCE);
        double occupancyRate = computeOccupancyRate(occupied, maintenance);
        double revenue = historyRepository.sumRevenue();
        long totalBookings = historyRepository.countByAction(HistoryAction.BOOKED);

        return new DashboardStatsResponse(totalSlots, available, occupied, maintenance,
                occupancyRate, revenue, totalBookings);
    }

    public RevenueDetailResponse getRevenueDetail() {
        double revenue = historyRepository.sumRevenue();
        long totalBookings = historyRepository.countByAction(HistoryAction.BOOKED);
        long cancelled = historyRepository.countByAction(HistoryAction.CANCELLED);
        long active = slotRepository.countByStatus(SlotStatus.BOOKED);
        double avg = totalBookings > 0 ? revenue / totalBookings : 0.0;

        return new RevenueDetailResponse(revenue, totalBookings, cancelled, active, avg);
    }

    private double computeOccupancyRate(long occupied, long maintenance) {
        if (totalSlots == 0) return 0.0;
        return ((double) (occupied + maintenance) / totalSlots) * 100.0;
    }

    // ===================== SMART AI ASSISTANT =====================

    public AiRecommendationResponse getAiRecommendation() {
        long occupied = slotRepository.countByStatus(SlotStatus.BOOKED);
        long maintenance = slotRepository.countByStatus(SlotStatus.MAINTENANCE);
        double occupancyRate = computeOccupancyRate(occupied, maintenance);

        String trafficLevel;
        String trafficMessage;
        if (occupancyRate >= peakThreshold) {
            trafficLevel = "PEAK RUSH";
            trafficMessage = "Parking is filling quickly. Consider booking a slot now.";
        } else if (occupancyRate >= moderateThreshold) {
            trafficLevel = "MODERATE TRAFFIC";
            trafficMessage = "Parking availability is currently moderate.";
        } else {
            trafficLevel = "LOW TRAFFIC";
            trafficMessage = "Plenty of convenient parking spaces are currently available.";
        }

        Optional<ParkingSlot> recommended = slotRepository.findAllByOrderByIdAsc().stream()
                .filter(ParkingSlot::isAvailable)
                .findFirst();

        String recommendedId = recommended.map(ParkingSlot::getId).orElse(null);
        String reason = recommended.isPresent()
                ? "Closest available slot based on current parking order."
                : "No slots are currently available for recommendation.";

        return new AiRecommendationResponse(occupancyRate, trafficLevel, trafficMessage, recommendedId, reason);
    }

    // ===================== HISTORY =====================

    public List<BookingHistory> getHistory(HistoryAction action, String slotId, String search) {
        List<BookingHistory> all = historyRepository.findAllByOrderByTimestampDesc();

        return all.stream()
                .filter(h -> action == null || h.getAction() == action)
                .filter(h -> slotId == null || slotId.isBlank() || h.getSlotId().equalsIgnoreCase(slotId))
                .filter(h -> {
                    if (search == null || search.isBlank()) return true;
                    String q = search.toLowerCase();
                    return (h.getCustomerName() != null && h.getCustomerName().toLowerCase().contains(q))
                            || (h.getVehicleNumber() != null && h.getVehicleNumber().toLowerCase().contains(q))
                            || h.getSlotId().toLowerCase().contains(q);
                })
                .toList();
    }
}
