package com.fec.backend.repository;

import com.fec.backend.model.LearningMaterial;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface LearningMaterialRepository extends JpaRepository<LearningMaterial, Long> {
    List<LearningMaterial> findAllByOrderByCreatedAtDesc();
    List<LearningMaterial> findByTopicKeyIgnoreCase(String topicKey);
    List<LearningMaterial> findByCategoryIgnoreCase(String category);

    @Query("""
            SELECT new com.fec.backend.model.LearningMaterial(
                m.id, m.title, m.description, m.category, m.department,
                m.format, m.level, m.fileSize, m.fileUrl, m.fileName,
                m.fileContentType, m.contentMarkdown, m.tags, m.topicKey,
                m.downloads, m.memberOnly, m.createdAt
            )
            FROM LearningMaterial m
            ORDER BY m.createdAt DESC
            """)
    List<LearningMaterial> findAllMetadataOrderByCreatedAtDesc();

    @Query("""
            SELECT new com.fec.backend.model.LearningMaterial(
                m.id, m.title, m.description, m.category, m.department,
                m.format, m.level, m.fileSize, m.fileUrl, m.fileName,
                m.fileContentType, m.contentMarkdown, m.tags, m.topicKey,
                m.downloads, m.memberOnly, m.createdAt
            )
            FROM LearningMaterial m
            WHERE m.id = :id
            """)
    Optional<LearningMaterial> findMetadataById(@Param("id") Long id);

    @Query("SELECT m.fileData FROM LearningMaterial m WHERE m.id = :id")
    Optional<String> findFileDataById(@Param("id") Long id);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE LearningMaterial m SET m.fileUrl = :fileUrl WHERE m.id = :id")
    int updateFileUrl(@Param("id") Long id, @Param("fileUrl") String fileUrl);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE LearningMaterial m SET m.downloads = m.downloads + 1 WHERE m.id = :id")
    int incrementDownloads(@Param("id") Long id);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE LearningMaterial m
            SET m.title = :title,
                m.description = :description,
                m.category = :category,
                m.department = :department,
                m.format = :format,
                m.level = :level,
                m.fileSize = :fileSize,
                m.fileUrl = :fileUrl,
                m.contentMarkdown = :contentMarkdown,
                m.tags = :tags,
                m.topicKey = :topicKey,
                m.memberOnly = :memberOnly
            WHERE m.id = :id
            """)
    int updateMetadata(
            @Param("id") Long id,
            @Param("title") String title,
            @Param("description") String description,
            @Param("category") String category,
            @Param("department") String department,
            @Param("format") String format,
            @Param("level") String level,
            @Param("fileSize") String fileSize,
            @Param("fileUrl") String fileUrl,
            @Param("contentMarkdown") String contentMarkdown,
            @Param("tags") String tags,
            @Param("topicKey") String topicKey,
            @Param("memberOnly") boolean memberOnly
    );
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("""
            UPDATE LearningMaterial m
            SET m.fileName = :fileName,
                m.fileContentType = :fileContentType,
                m.fileData = :fileData,
                m.fileSize = :fileSize,
                m.fileUrl = :fileUrl,
                m.format = :format
            WHERE m.id = :id
            """)
    int updateFileAttachment(
            @Param("id") Long id,
            @Param("fileName") String fileName,
            @Param("fileContentType") String fileContentType,
            @Param("fileData") String fileData,
            @Param("fileSize") String fileSize,
            @Param("fileUrl") String fileUrl,
            @Param("format") String format
    );
}
