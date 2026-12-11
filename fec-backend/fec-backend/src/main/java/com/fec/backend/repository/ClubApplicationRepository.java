package com.fec.backend.repository;

import com.fec.backend.model.ClubApplication;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ClubApplicationRepository extends JpaRepository<ClubApplication, Long> {
    List<ClubApplication> findAllByOrderByCreatedAtDesc();
    List<ClubApplication> findByStatusOrderByCreatedAtDesc(String status);
    long countByStatus(String status);

    @Query("""
            SELECT new com.fec.backend.model.ClubApplication(
                a.id, a.fullName, a.studentId, a.email, a.phone,
                a.major, a.department, a.englishLevel, a.cvUrl, a.cvFileName,
                a.cvContentType, a.introduction, a.status, a.reviewNote,
                a.reviewedBy, a.reviewedAt, a.createdAt
            )
            FROM ClubApplication a
            ORDER BY a.createdAt DESC
            """)
    List<ClubApplication> findAllMetadataOrderByCreatedAtDesc();

    @Query("""
            SELECT new com.fec.backend.model.ClubApplication(
                a.id, a.fullName, a.studentId, a.email, a.phone,
                a.major, a.department, a.englishLevel, a.cvUrl, a.cvFileName,
                a.cvContentType, a.introduction, a.status, a.reviewNote,
                a.reviewedBy, a.reviewedAt, a.createdAt
            )
            FROM ClubApplication a
            WHERE UPPER(a.status) = UPPER(:status)
            ORDER BY a.createdAt DESC
            """)
    List<ClubApplication> findMetadataByStatusOrderByCreatedAtDesc(@Param("status") String status);

    @Query("SELECT a.cvFileData FROM ClubApplication a WHERE a.cvFileName = :fileName")
    Optional<String> findCvFileDataByFileName(@Param("fileName") String fileName);

    @Query("SELECT a.cvContentType FROM ClubApplication a WHERE a.cvFileName = :fileName")
    Optional<String> findCvContentTypeByFileName(@Param("fileName") String fileName);
}
