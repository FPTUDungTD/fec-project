package com.fec.backend.model;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "learning_materials")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LearningMaterial {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "title", nullable = false, length = 220)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    // grammar, vocab, ielts, speaking, writing
    @Column(name = "category", nullable = false, length = 50)
    private String category;

    // ALL, ACADEMIC, EXTERNAL, CONTENT, MEDIA
    @Column(name = "department", nullable = false, length = 50)
    private String department;

    // PDF, SLIDE, VIDEO, DOC
    @Column(name = "format", nullable = false, length = 30)
    private String format;

    @Column(name = "level", length = 50)
    private String level;

    @Column(name = "file_size", length = 40)
    private String fileSize;

    @Column(name = "file_url", length = 500)
    private String fileUrl;

    @Column(name = "file_name", length = 255)
    private String fileName;

    @Column(name = "file_content_type", length = 120)
    private String fileContentType;

    @Column(name = "file_data", columnDefinition = "TEXT")
    private String fileData;

    // Rich markdown study guide rendered on /material/{id} for AI Deep-Link review
    @Column(name = "content_markdown", columnDefinition = "TEXT")
    private String contentMarkdown;

    // Comma-separated tags
    @Column(name = "tags", length = 300)
    private String tags;

    // Topic key used by Quiz & AI Tutor Deep-Link engine (e.g., tenses, prepositions, academic_vocab, it_english, ielts_speaking, writing_cohesion)
    @Column(name = "topic_key", length = 80)
    private String topicKey;

    @Column(name = "downloads", nullable = false)
    private int downloads;

    @Column(name = "member_only", nullable = false)
    private boolean memberOnly;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    /**
     * Lightweight constructor used by metadata-only JPQL projections so list/detail/AI queries
     * never pull multi-megabyte Base64 file_data blobs over the database connection.
     */
    public LearningMaterial(
            Long id,
            String title,
            String description,
            String category,
            String department,
            String format,
            String level,
            String fileSize,
            String fileUrl,
            String fileName,
            String fileContentType,
            String contentMarkdown,
            String tags,
            String topicKey,
            int downloads,
            boolean memberOnly,
            LocalDateTime createdAt
    ) {
        this.id = id;
        this.title = title;
        this.description = description;
        this.category = category;
        this.department = department;
        this.format = format;
        this.level = level;
        this.fileSize = fileSize;
        this.fileUrl = fileUrl;
        this.fileName = fileName;
        this.fileContentType = fileContentType;
        this.contentMarkdown = contentMarkdown;
        this.tags = tags;
        this.topicKey = topicKey;
        this.downloads = downloads;
        this.memberOnly = memberOnly;
        this.createdAt = createdAt;
    }

    @PrePersist
    public void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (department == null) department = "ALL";
    }
}
