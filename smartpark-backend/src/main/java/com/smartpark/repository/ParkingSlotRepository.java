package com.smartpark.repository;

import com.smartpark.model.ParkingSlot;
import com.smartpark.model.SlotStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ParkingSlotRepository extends JpaRepository<ParkingSlot, String> {

    List<ParkingSlot> findAllByOrderByIdAsc();

    long countByStatus(SlotStatus status);
}
