package com.fec.backend.repository;

import com.fec.backend.model.LearningMaterial;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LearningMaterialRepository extends JpaRepository<LearningMaterial, Long> {
    List<LearningMaterial> findAllByOrderByCreatedAtDesc();
    List<LearningMaterial> findByTopicKeyIgnoreCase(String topicKey);
    List<LearningMaterial> findByCategoryIgnoreCase(String category);
}
