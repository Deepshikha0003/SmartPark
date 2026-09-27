package com.smartpark.repository;

import com.smartpark.model.ParkingSession;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ParkingSessionRepository extends JpaRepository<ParkingSession, Long> {
    Optional<ParkingSession> findTopBySlotIdAndStatusOrderByEntryTimeDesc(String slotId, String status);
    List<ParkingSession> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<ParkingSession> findByUserIdAndStatus(Long userId, String status);
    long countByUserIdAndStatus(Long userId, String status);
}
