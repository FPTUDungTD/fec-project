package com.fec.backend.model;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "certificate_jobs")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CertificateJob {
    @Id
    @Column(name = "job_id", length = 64)
    private String jobId;

    @Column(name = "event_id", nullable = false)
    private Long eventId;

    // QUEUED, PROCESSING, COMPLETED, FAILED
    @Column(name = "status", nullable = false, length = 30)
    private String status;

    @Column(name = "total_count", nullable = false)
    private int totalCount;

    @Column(name = "processed_count", nullable = false)
    private int processedCount;

    @Column(name = "error_message", length = 500)
    private String errorMessage;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    @PrePersist
    public void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (status == null) status = "QUEUED";
    }
}
