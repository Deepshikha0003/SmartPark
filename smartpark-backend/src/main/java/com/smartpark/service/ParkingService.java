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

import java.time.LocalDateTime;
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
    private final PricingService pricingService;
    private final com.smartpark.repository.ParkingSessionRepository sessionRepository;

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

    public ParkingService(ParkingSlotRepository slotRepository,
                          BookingHistoryRepository historyRepository,
                          PricingService pricingService,
                          com.smartpark.repository.ParkingSessionRepository sessionRepository) {
        this.slotRepository = slotRepository;
        this.historyRepository = historyRepository;
        this.pricingService = pricingService;
        this.sessionRepository = sessionRepository;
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

        com.smartpark.model.PricingConfig pricing = pricingService.getPricing();
        double currentRate = pricing.getHourlyRate();

        int durHours = (request.getDurationHours() != null && request.getDurationHours() > 0)
                ? request.getDurationHours() : 1;

        if (durHours > maxDurationHours) {
            throw new IllegalArgumentException("Parking duration cannot exceed " + maxDurationHours + " hours.");
        }

        double fee = durHours * currentRate;
        LocalDateTime now = LocalDateTime.now();

        slot.setStatus(SlotStatus.BOOKED);
        slot.setUserId(userId);
        String custName = (request.getCustomerName() != null && !request.getCustomerName().isBlank())
                ? request.getCustomerName().trim() : "Customer";
        slot.setCustomerName(custName);
        slot.setVehicleNumber(request.getVehicleNumber().trim());
        slot.setDurationHours(durHours);
        slot.setFee(fee);
        slot.setBookedAt(now);
        slot.setEntryTime(null);
        slot.setActiveSessionId(null);
        slotRepository.save(slot);

        historyRepository.save(new BookingHistory(
                userId, slot.getId(), HistoryAction.BOOKED, slot.getCustomerName(),
                slot.getVehicleNumber(), slot.getDurationHours(), fee));

        return slot;
    }

    /**
     * Starts an active parking session when the customer physically arrives / checks in.
     * Generates the server-side entry timestamp and initiates the live billing session.
     */
    @Transactional
    public com.smartpark.model.ParkingSession startParkingSession(String slotId, Long requestingUserId) {
        ParkingSlot slot = getSlotForUpdate(slotId);

        if (slot.getStatus() == SlotStatus.MAINTENANCE) {
            throw new SlotUnavailableException("Slot " + slotId + " is currently under maintenance.");
        }
        if (slot.getStatus() == SlotStatus.AVAILABLE) {
            throw new SlotUnavailableException("Slot " + slotId + " does not have an active reservation to start.");
        }
        if (slot.getActiveSessionId() != null) {
            throw new SlotUnavailableException("Slot " + slotId + " already has an active parking session.");
        }

        if (requestingUserId != null && slot.getUserId() != null && !slot.getUserId().equals(requestingUserId)) {
            throw new com.smartpark.exception.UnauthorizedException("You can only start parking for your own reservation.");
        }

        // Prevent customer from having multiple active parking sessions
        if (requestingUserId != null) {
            List<com.smartpark.model.ParkingSession> userActive = sessionRepository.findByUserIdAndStatus(requestingUserId, "ACTIVE");
            if (!userActive.isEmpty()) {
                throw new SlotUnavailableException("Customer already has an active parking session in Bay " + userActive.get(0).getSlotId() + ". End your current session before starting a new one.");
            }
        }

        // Prevent slot from having duplicate active sessions
        Optional<com.smartpark.model.ParkingSession> existingSlotActive = sessionRepository.findTopBySlotIdAndStatusOrderByEntryTimeDesc(slot.getId(), "ACTIVE");
        if (existingSlotActive.isPresent()) {
            throw new SlotUnavailableException("Slot " + slotId + " already has an active parking session.");
        }

        LocalDateTime now = LocalDateTime.now();
        com.smartpark.model.PricingConfig pricing = pricingService.getPricing();

        String sessionRef = "SES-" + slot.getId() + "-" + (System.currentTimeMillis() % 100000);
        com.smartpark.model.ParkingSession session = new com.smartpark.model.ParkingSession(
                sessionRef, slot.getId(), slot.getUserId(), slot.getCustomerName(),
                slot.getVehicleNumber(), now, pricing.getHourlyRate(),
                pricing.getMinCharge(), pricing.getBillingRule()
        );
        session = sessionRepository.save(session);

        slot.setActiveSessionId(session.getId());
        slot.setEntryTime(now);
        slotRepository.save(slot);

        return session;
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

        // Business rule: Cannot cancel an active parking session (customer must end session and checkout).
        // If an admin (requestingUserId == null) force cancels, clean up session.
        if (slot.getActiveSessionId() != null || sessionRepository.findTopBySlotIdAndStatusOrderByEntryTimeDesc(slot.getId(), "ACTIVE").isPresent()) {
            if (requestingUserId != null) {
                throw new SlotUnavailableException("Cannot cancel an active parking session. Please end parking and checkout.");
            }
            if (slot.getActiveSessionId() != null) {
                sessionRepository.findById(slot.getActiveSessionId()).ifPresent(s -> {
                    s.setStatus("CANCELLED");
                    s.setExitTime(LocalDateTime.now());
                    sessionRepository.save(s);
                });
            }
        }

        historyRepository.save(new BookingHistory(
                slot.getUserId(), slot.getId(), HistoryAction.CANCELLED, slot.getCustomerName(),
                slot.getVehicleNumber(), slot.getDurationHours(), slot.getFee()));

        slot.setStatus(SlotStatus.AVAILABLE);
        slot.clearBookingDetails();
        slotRepository.save(slot);

        return slot;
    }

    /**
     * Ends an active parking session, records exit time, computes actual duration,
     * calculates the final charge based on the active pricing configuration, and frees the slot.
     */
    @Transactional
    public com.smartpark.dto.SessionReceiptResponse endParkingSession(String slotId, Long requestingUserId) {
        ParkingSlot slot = getSlotForUpdate(slotId);

        if (slot.getStatus() != SlotStatus.BOOKED) {
            throw new SlotUnavailableException("Slot " + slotId + " does not have an active parking session.");
        }

        com.smartpark.model.ParkingSession session = null;
        if (slot.getActiveSessionId() != null) {
            session = sessionRepository.findById(slot.getActiveSessionId()).orElse(null);
        }
        if (session == null) {
            session = sessionRepository.findTopBySlotIdAndStatusOrderByEntryTimeDesc(slot.getId(), "ACTIVE").orElse(null);
        }

        if (session == null || !"ACTIVE".equalsIgnoreCase(session.getStatus())) {
            throw new SlotUnavailableException("Slot " + slotId + " does not have an active parking session to end.");
        }

        if (requestingUserId != null && session.getUserId() != null && !session.getUserId().equals(requestingUserId)) {
            throw new com.smartpark.exception.UnauthorizedException("You can only end your own parking session.");
        }

        LocalDateTime exitTime = LocalDateTime.now();
        com.smartpark.model.PricingConfig pricing = pricingService.getPricing();

        LocalDateTime entryTime = session.getEntryTime() != null ? session.getEntryTime() : (slot.getEntryTime() != null ? slot.getEntryTime() : exitTime.minusMinutes(1));

        PricingService.CalculatedBill bill = pricingService.calculateBill(entryTime, exitTime, pricing);

        session.setExitTime(exitTime);
        session.setDurationMinutes(bill.getDurationMinutes());
        session.setFinalAmount(bill.getFinalFee());
        session.setStatus("COMPLETED");
        sessionRepository.save(session);

        historyRepository.save(new BookingHistory(
                session.getUserId(), slot.getId(), HistoryAction.COMPLETED, session.getCustomerName(),
                session.getVehicleNumber(), bill.getHoursCharged(), bill.getFinalFee()));

        slot.setStatus(SlotStatus.AVAILABLE);
        slot.clearBookingDetails();
        slotRepository.save(slot);

        return new com.smartpark.dto.SessionReceiptResponse(
                session.getId(),
                session.getSessionRef(),
                slot.getId(),
                session.getUserId(),
                session.getCustomerName(),
                session.getVehicleNumber(),
                entryTime,
                exitTime,
                bill.getDurationMinutes(),
                bill.getDurationFormatted(),
                bill.getHourlyRate(),
                bill.getBillingRule(),
                bill.getMinCharge(),
                bill.getFinalFee(),
                "COMPLETED"
        );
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

    public List<com.smartpark.model.ParkingSession> getActiveSessions(Long userId) {
        if (userId == null) return List.of();
        List<com.smartpark.model.ParkingSession> sessions = sessionRepository.findByUserIdAndStatus(userId, "ACTIVE");
        com.smartpark.model.PricingConfig pricing = pricingService.getPricing();
        java.time.LocalDateTime now = java.time.LocalDateTime.now();
        for (com.smartpark.model.ParkingSession s : sessions) {
            PricingService.CalculatedBill bill = pricingService.calculateBill(s.getEntryTime(), now, pricing);
            s.setDurationMinutes(bill.getDurationMinutes());
            s.setFinalAmount(bill.getFinalFee());
        }
        return sessions;
    }

    public PricingService getPricingService() {
        return pricingService;
    }
}
