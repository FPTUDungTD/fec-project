package com.fec.backend.model;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "activities")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ClubActivity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "slug", length = 80)
    private String slug;

    // regular, academic, social, contest
    @Column(name = "category", nullable = false, length = 40)
    private String category;

    // esc, workshop, debate, bonding, contest, community
    @Column(name = "icon", nullable = false, length = 40)
    private String icon;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Column(name = "tagline", length = 250)
    private String tagline;

    @Column(name = "schedule", nullable = false, length = 200)
    private String schedule;

    @Column(name = "location", nullable = false, length = 200)
    private String location;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    // Newline-separated bullet points
    @Column(name = "highlights", columnDefinition = "TEXT")
    private String highlights;

    @Column(name = "display_order", nullable = false)
    private int displayOrder;

    @Column(name = "active", nullable = false)
    private boolean active;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
        if (category == null || category.isBlank()) category = "regular";
        if (icon == null || icon.isBlank()) icon = "esc";
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
