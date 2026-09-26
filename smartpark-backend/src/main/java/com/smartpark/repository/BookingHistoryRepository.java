package com.smartpark.repository;

import com.smartpark.model.BookingHistory;
import com.smartpark.model.HistoryAction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface BookingHistoryRepository extends JpaRepository<BookingHistory, Long> {

    List<BookingHistory> findAllByOrderByTimestampDesc();

    List<BookingHistory> findByUserIdOrderByTimestampDesc(Long userId);

    long countByAction(HistoryAction action);

    @Query("select coalesce(sum(b.fee), 0) from BookingHistory b where b.action = 'BOOKED'")
    double sumRevenue();
}
