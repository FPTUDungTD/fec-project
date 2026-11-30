package com.fec.backend.service;

import com.fec.backend.exception.ApiException;
import com.fec.backend.model.LearningMaterial;
import com.fec.backend.repository.LearningMaterialRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
public class MaterialService {

    private final LearningMaterialRepository materialRepository;

    public List<Map<String, Object>> listMaterials(String category, String department, String search, String topicKey) {
        return materialRepository.findAllByOrderByCreatedAtDesc().stream()
                .filter(m -> category == null || category.isBlank() || "all".equalsIgnoreCase(category)
                        || m.getCategory().equalsIgnoreCase(category))
                .filter(m -> department == null || department.isBlank() || "ALL".equalsIgnoreCase(department)
                        || m.getDepartment().equalsIgnoreCase(department) || "ALL".equalsIgnoreCase(m.getDepartment()))
                .filter(m -> topicKey == null || topicKey.isBlank()
                        || (m.getTopicKey() != null && m.getTopicKey().equalsIgnoreCase(topicKey)))
                .filter(m -> {
                    if (search == null || search.isBlank()) return true;
                    String q = search.toLowerCase();
                    return (m.getTitle() != null && m.getTitle().toLowerCase().contains(q))
                            || (m.getDescription() != null && m.getDescription().toLowerCase().contains(q))
                            || (m.getTags() != null && m.getTags().toLowerCase().contains(q));
                })
                .map(this::toMaterialDto)
                .toList();
    }

    public Map<String, Object> getMaterialById(Long id) {
        LearningMaterial m = materialRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài liệu học tập."));
        return toMaterialDto(m);
    }

    @Transactional
    public Map<String, Object> recordDownload(Long id) {
        LearningMaterial m = materialRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài liệu."));
        m.setDownloads(m.getDownloads() + 1);
        m = materialRepository.save(m);
        return toMaterialDto(m);
    }

    @Transactional
    public Map<String, Object> createMaterial(LearningMaterial material) {
        material.setId(null);
        if (material.getDepartment() == null || material.getDepartment().isBlank()) material.setDepartment("ALL");
        if (material.getFormat() == null || material.getFormat().isBlank()) material.setFormat("PDF");
        return toMaterialDto(materialRepository.save(material));
    }

    @Transactional
    public Map<String, Object> updateMaterial(Long id, LearningMaterial updated) {
        LearningMaterial existing = materialRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài liệu."));
        existing.setTitle(updated.getTitle());
        existing.setDescription(updated.getDescription());
        existing.setCategory(updated.getCategory());
        existing.setDepartment(updated.getDepartment() != null ? updated.getDepartment() : existing.getDepartment());
        existing.setFormat(updated.getFormat() != null ? updated.getFormat() : existing.getFormat());
        existing.setLevel(updated.getLevel());
        existing.setFileSize(updated.getFileSize());
        existing.setFileUrl(updated.getFileUrl());
        existing.setContentMarkdown(updated.getContentMarkdown());
        existing.setTags(updated.getTags());
        existing.setTopicKey(updated.getTopicKey());
        existing.setMemberOnly(updated.isMemberOnly());
        return toMaterialDto(materialRepository.save(existing));
    }

    @Transactional
    public void deleteMaterial(Long id) {
        if (!materialRepository.existsById(id)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài liệu.");
        }
        materialRepository.deleteById(id);
    }

    public Map<String, Object> toMaterialDto(LearningMaterial m) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", m.getId());
        map.put("title", m.getTitle());
        map.put("description", m.getDescription());
        map.put("category", m.getCategory());
        map.put("department", m.getDepartment());
        map.put("format", m.getFormat());
        map.put("level", m.getLevel());
        map.put("size", m.getFileSize());
        map.put("fileUrl", m.getFileUrl());
        map.put("contentMarkdown", m.getContentMarkdown());
        map.put("topicKey", m.getTopicKey());
        map.put("downloads", m.getDownloads());
        map.put("memberOnly", m.isMemberOnly());
        List<String> tagList = (m.getTags() == null || m.getTags().isBlank())
                ? List.of()
                : Arrays.stream(m.getTags().split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
        map.put("tags", tagList);
        map.put("deepLink", "/material/" + m.getId());
        map.put("createdAt", m.getCreatedAt());
        return map;
    }
}
