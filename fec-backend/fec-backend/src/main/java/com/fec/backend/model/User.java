package com.fec.backend.model;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long userId;

    @Column(name = "full_name", length = 120)
    private String fullName;

    @Column(name = "username", nullable = false, unique = true, length = 50)
    private String username;

    @Column(name = "email", nullable = false, unique = true, length = 120)
    private String email;

    @Column(name = "password", nullable = false, length = 255)
    private String password;

    @Column(name = "student_id", length = 30)
    private String studentId;

    @Column(name = "phone", length = 30)
    private String phone;

    @Column(name = "department", length = 50)
    private String department;

    @Column(name = "avatar_url", length = 500)
    private String avatarUrl;

    @Column(name = "avatar_data", columnDefinition = "TEXT")
    private String avatarData;

    @Column(name = "avatar_content_type", length = 80)
    private String avatarContentType;

    // Roles: ADMIN, ORGANIZER, MEMBER, GUEST, PENDING
    @Column(name = "role", nullable = false, length = 50)
    private String role;

    @Column(name = "state", nullable = false)
    private boolean state;

    @Column(name = "activation_token", length = 120)
    private String activationToken;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    /**
     * Lightweight constructor used by auth & listing JPQL queries so requests
     * never pull multi-megabyte Base64 avatar_data blobs from PostgreSQL.
     */
    public User(
            Long userId,
            String fullName,
            String username,
            String email,
            String password,
            String studentId,
            String phone,
            String department,
            String avatarUrl,
            String role,
            boolean state,
            String activationToken,
            LocalDateTime createdAt
    ) {
        this.userId = userId;
        this.fullName = fullName;
        this.username = username;
        this.email = email;
        this.password = password;
        this.studentId = studentId;
        this.phone = phone;
        this.department = department;
        this.avatarUrl = avatarUrl;
        this.role = role;
        this.state = state;
        this.activationToken = activationToken;
        this.createdAt = createdAt;
    }

    @PrePersist
    public void prePersist() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}
