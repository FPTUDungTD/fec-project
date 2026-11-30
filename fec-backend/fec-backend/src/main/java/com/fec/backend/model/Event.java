package com.fec.backend.model;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "events")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Event {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Column(name = "category", nullable = false, length = 60)
    private String category; // Workshop, Festival, Talkshow, Competition

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "speaker", length = 200)
    private String speaker;

    @Column(name = "event_date", nullable = false)
    private LocalDate eventDate;

    @Column(name = "time_range", nullable = false, length = 60)
    private String timeRange;

    @Column(name = "location", nullable = false, length = 200)
    private String location;

    @Column(name = "max_capacity", nullable = false)
    private int maxCapacity;

    @Column(name = "registered_count", nullable = false)
    private int registeredCount;

    // UPCOMING, CLOSED, PAST
    @Column(name = "status", nullable = false, length = 30)
    private String status;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (status == null) status = "UPCOMING";
    }
}
