package com.fec.backend.repository;

import com.fec.backend.model.ClubActivity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ClubActivityRepository extends JpaRepository<ClubActivity, Long> {
    List<ClubActivity> findAllByOrderByDisplayOrderAscIdAsc();
    List<ClubActivity> findByActiveTrueOrderByDisplayOrderAscIdAsc();
}
