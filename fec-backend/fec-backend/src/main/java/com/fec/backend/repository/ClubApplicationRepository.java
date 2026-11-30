package com.fec.backend.repository;

import com.fec.backend.model.ClubApplication;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ClubApplicationRepository extends JpaRepository<ClubApplication, Long> {
    List<ClubApplication> findAllByOrderByCreatedAtDesc();
    List<ClubApplication> findByStatusOrderByCreatedAtDesc(String status);
    long countByStatus(String status);
}
