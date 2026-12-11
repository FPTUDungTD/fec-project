package com.fec.backend.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "club_applications")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ClubApplication {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @Column(name = "student_id", nullable = false, length = 30)
    private String studentId;

    @Column(name = "email", nullable = false, length = 120)
    private String email;

    @Column(name = "phone", nullable = false, length = 30)
    private String phone;

    @Column(name = "major", length = 50)
    private String major;

    @Column(name = "department", nullable = false, length = 50)
    private String department;

    @Column(name = "english_level", length = 50)
    private String englishLevel;

    @Column(name = "cv_url", length = 500)
    private String cvUrl;

    @Column(name = "cv_file_name", length = 255)
    private String cvFileName;

    @Column(name = "cv_content_type", length = 120)
    private String cvContentType;

    @JsonIgnore
    @Column(name = "cv_file_data", columnDefinition = "TEXT")
    private String cvFileData;

    @Column(name = "introduction", nullable = false, columnDefinition = "TEXT")
    private String introduction;

    // PENDING, APPROVED, REJECTED
    @Column(name = "status", nullable = false, length = 30)
    private String status;

    @Column(name = "review_note", length = 500)
    private String reviewNote;

    @Column(name = "reviewed_by", length = 120)
    private String reviewedBy;

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    /**
     * Lightweight constructor used by metadata-only JPQL projections so admin list queries
     * never pull Base64 CV blobs over the database connection.
     */
    public ClubApplication(
            Long id,
            String fullName,
            String studentId,
            String email,
            String phone,
            String major,
            String department,
            String englishLevel,
            String cvUrl,
            String cvFileName,
            String cvContentType,
            String introduction,
            String status,
            String reviewNote,
            String reviewedBy,
            LocalDateTime reviewedAt,
            LocalDateTime createdAt
    ) {
        this.id = id;
        this.fullName = fullName;
        this.studentId = studentId;
        this.email = email;
        this.phone = phone;
        this.major = major;
        this.department = department;
        this.englishLevel = englishLevel;
        this.cvUrl = cvUrl;
        this.cvFileName = cvFileName;
        this.cvContentType = cvContentType;
        this.introduction = introduction;
        this.status = status;
        this.reviewNote = reviewNote;
        this.reviewedBy = reviewedBy;
        this.reviewedAt = reviewedAt;
        this.createdAt = createdAt;
    }

    @PrePersist
    public void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (status == null) status = "PENDING";
    }
}
