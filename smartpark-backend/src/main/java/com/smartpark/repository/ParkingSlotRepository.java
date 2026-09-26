package com.smartpark.repository;

import com.smartpark.model.ParkingSlot;
import com.smartpark.model.SlotStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ParkingSlotRepository extends JpaRepository<ParkingSlot, String> {

    List<ParkingSlot> findAllByOrderByIdAsc();

    List<ParkingSlot> findByUserId(Long userId);

    long countByStatus(SlotStatus status);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("SELECT s FROM ParkingSlot s WHERE s.id = :id")
    java.util.Optional<ParkingSlot> findByIdForUpdate(@org.springframework.data.repository.query.Param("id") String id);
}
