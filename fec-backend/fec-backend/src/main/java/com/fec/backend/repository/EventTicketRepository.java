package com.fec.backend.repository;

import com.fec.backend.model.EventTicket;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface EventTicketRepository extends JpaRepository<EventTicket, Long> {
    Optional<EventTicket> findByTicketCode(String ticketCode);
    Optional<EventTicket> findByEventIdAndUserUserId(Long eventId, Long userId);
    boolean existsByEventIdAndUserUserId(Long eventId, Long userId);
    List<EventTicket> findByUserUserIdOrderByCreatedAtDesc(Long userId);
    List<EventTicket> findByEventIdOrderByCreatedAtDesc(Long eventId);
    List<EventTicket> findByEventIdAndStatus(Long eventId, String status);
    long countByEventIdAndStatus(Long eventId, String status);

    @Query("SELECT t.event.id, COUNT(t) FROM EventTicket t WHERE t.status = :status GROUP BY t.event.id")
    List<Object[]> countGroupedByEventIdAndStatus(@Param("status") String status);
}
