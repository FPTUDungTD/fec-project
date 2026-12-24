package com.fec.backend.service;

import com.fec.backend.exception.ApiException;
import com.fec.backend.model.LearningMaterial;
import com.fec.backend.repository.LearningMaterialRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.*;

@Service
@RequiredArgsConstructor
public class MaterialService {

    private static final long MAX_MATERIAL_BYTES = 10L * 1024 * 1024;
    private static final Set<String> ALLOWED_EXTS = Set.of(
            "pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx",
            "txt", "md", "zip", "mp3", "wav", "png", "jpg", "jpeg", "webp"
    );

    private final LearningMaterialRepository materialRepository;

    @Value("${fec.storage.dir:storage}")
    private String storageDir;

    public List<Map<String, Object>> listMaterials(String category, String department, String search, String topicKey) {
        return materialRepository.findAllMetadataOrderByCreatedAtDesc().stream()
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
        LearningMaterial m = materialRepository.findMetadataById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài liệu học tập."));
        return toMaterialDto(m);
    }

    @Transactional
    public Map<String, Object> recordDownload(Long id) {
        int updated = materialRepository.incrementDownloads(id);
        if (updated == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài liệu.");
        }
        LearningMaterial m = materialRepository.findMetadataById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài liệu."));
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
    public Map<String, Object> createMaterialWithFile(
            String title,
            String description,
            String category,
            String department,
            String format,
            String level,
            String topicKey,
            String tags,
            String contentMarkdown,
            boolean memberOnly,
            MultipartFile file
    ) {
        if (title == null || title.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập tiêu đề tài liệu.");
        }

        String resolvedFormat = (format != null && !format.isBlank()) ? format.trim().toUpperCase(Locale.ROOT) : "PDF";
        String resolvedSize = "1.0 MB";
        String originalFileName = null;
        String resolvedContentType = null;
        String base64Data = null;
        byte[] fileBytes = null;

        if (file != null && !file.isEmpty()) {
            if (file.getSize() > MAX_MATERIAL_BYTES) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Dung lượng file tài liệu không được vượt quá 10MB.");
            }
            originalFileName = sanitizeFileName(file.getOriginalFilename());
            String ext = extractExtension(originalFileName);
            if (!ALLOWED_EXTS.contains(ext)) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Định dạng file không được hỗ trợ. Hỗ trợ: PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, TXT, MD, ZIP, MP3, ảnh."
                );
            }
            try {
                fileBytes = file.getBytes();
            } catch (IOException ex) {
                throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể đọc file tải lên.");
            }
            resolvedFormat = detectFormatFromExt(ext);
            resolvedSize = formatFileSize(fileBytes.length);
            resolvedContentType = resolveContentType(ext, file.getContentType());
            base64Data = Base64.getEncoder().encodeToString(fileBytes);
        }

        LearningMaterial material = LearningMaterial.builder()
                .title(title.trim())
                .description(description != null ? description.trim() : "")
                .category((category != null && !category.isBlank()) ? category.trim().toLowerCase(Locale.ROOT) : "grammar")
                .department((department != null && !department.isBlank()) ? department.trim().toUpperCase(Locale.ROOT) : "ALL")
                .format(resolvedFormat)
                .level((level != null && !level.isBlank()) ? level.trim() : "Mọi trình độ")
                .fileSize(resolvedSize)
                .fileName(originalFileName)
                .fileContentType(resolvedContentType)
                .fileData(base64Data)
                .contentMarkdown(contentMarkdown != null ? contentMarkdown : "")
                .tags(tags != null ? tags.trim() : "")
                .topicKey(topicKey != null ? topicKey.trim() : "")
                .memberOnly(memberOnly)
                .downloads(0)
                .build();

        material = materialRepository.save(material);

        if (fileBytes != null && originalFileName != null) {
            try {
                Path matDir = Paths.get(storageDir, "materials").toAbsolutePath().normalize();
                Files.createDirectories(matDir);
                Files.write(matDir.resolve("mat-" + material.getId() + "-" + originalFileName), fileBytes);
            } catch (IOException ignored) {
                // DB holds authoritative copy for ephemeral filesystems
            }
            String fileUrl = "/api/materials/" + material.getId() + "/file";
            materialRepository.updateFileUrl(material.getId(), fileUrl);
            material.setFileUrl(fileUrl);
        }

        return toMaterialDto(material);
    }

    public record MaterialFilePayload(byte[] bytes, String fileName, String contentType) {}

    @Transactional
    public MaterialFilePayload loadMaterialFile(Long id) {
        LearningMaterial m = materialRepository.findMetadataById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài liệu."));

        String safeName = m.getFileName() != null && !m.getFileName().isBlank()
                ? m.getFileName()
                : "FEC-Material-" + m.getId() + ".pdf";
        String contentType = resolveContentType(extractExtension(safeName), m.getFileContentType());

        Path matDir = Paths.get(storageDir, "materials").toAbsolutePath().normalize();
        Path diskFile = matDir.resolve("mat-" + m.getId() + "-" + safeName);

        byte[] bytes = null;
        if (Files.exists(diskFile)) {
            try {
                bytes = Files.readAllBytes(diskFile);
            } catch (IOException ignored) {
                // Fall back to DB copy
            }
        }
        if (bytes == null) {
            String base64 = materialRepository.findFileDataById(id).orElse(null);
            if (base64 != null && !base64.isBlank()) {
                bytes = Base64.getDecoder().decode(base64);
                try {
                    Files.createDirectories(matDir);
                    Files.write(diskFile, bytes);
                } catch (IOException ignored) {
                    // Best-effort local disk cache
                }
            }
        }

        if (bytes == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Tài liệu này không có file đính kèm.");
        }

        materialRepository.incrementDownloads(id);

        return new MaterialFilePayload(bytes, safeName, contentType);
    }

    @Transactional
    public Map<String, Object> updateMaterial(Long id, LearningMaterial updated) {
        if (updated == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Dữ liệu cập nhật tài liệu không hợp lệ.");
        }
        LearningMaterial existing = materialRepository.findMetadataById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài liệu."));

        String title = updated.getTitle() != null ? updated.getTitle().trim() : existing.getTitle();
        if (title == null || title.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập tiêu đề tài liệu.");
        }
        String description = updated.getDescription() != null ? updated.getDescription().trim() : existing.getDescription();
        String category = (updated.getCategory() != null && !updated.getCategory().isBlank())
                ? updated.getCategory().trim().toLowerCase(Locale.ROOT)
                : existing.getCategory();
        String department = (updated.getDepartment() != null && !updated.getDepartment().isBlank())
                ? updated.getDepartment().trim().toUpperCase(Locale.ROOT)
                : existing.getDepartment();
        String format = (updated.getFormat() != null && !updated.getFormat().isBlank())
                ? updated.getFormat().trim().toUpperCase(Locale.ROOT)
                : existing.getFormat();
        String level = (updated.getLevel() != null && !updated.getLevel().isBlank())
                ? updated.getLevel().trim()
                : existing.getLevel();
        String fileSize = (updated.getFileSize() != null && !updated.getFileSize().isBlank())
                ? updated.getFileSize().trim()
                : existing.getFileSize();
        String fileUrl = updated.getFileUrl() != null ? updated.getFileUrl() : existing.getFileUrl();
        String contentMarkdown = updated.getContentMarkdown() != null ? updated.getContentMarkdown() : existing.getContentMarkdown();
        String tags = updated.getTags() != null ? updated.getTags().trim() : existing.getTags();
        String topicKey = updated.getTopicKey() != null ? updated.getTopicKey().trim() : existing.getTopicKey();

        materialRepository.updateMetadata(
                id,
                title,
                description,
                category,
                department,
                format,
                level,
                fileSize,
                fileUrl,
                contentMarkdown,
                tags,
                topicKey,
                updated.isMemberOnly()
        );
        return getMaterialById(id);
    }

    @Transactional
    public Map<String, Object> updateMaterialWithFile(
            Long id,
            String title,
            String description,
            String category,
            String department,
            String format,
            String level,
            String topicKey,
            String tags,
            String contentMarkdown,
            boolean memberOnly,
            MultipartFile file
    ) {
        LearningMaterial existing = materialRepository.findMetadataById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài liệu."));

        if (title == null || title.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập tiêu đề tài liệu.");
        }

        String resolvedFormat = (format != null && !format.isBlank())
                ? format.trim().toUpperCase(Locale.ROOT)
                : existing.getFormat();
        String resolvedSize = existing.getFileSize();
        String resolvedFileUrl = existing.getFileUrl();

        if (file != null && !file.isEmpty()) {
            if (file.getSize() > MAX_MATERIAL_BYTES) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Dung lượng file tài liệu không được vượt quá 10MB.");
            }
            String originalFileName = sanitizeFileName(file.getOriginalFilename());
            String ext = extractExtension(originalFileName);
            if (!ALLOWED_EXTS.contains(ext)) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Định dạng file không được hỗ trợ. Hỗ trợ: PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, TXT, MD, ZIP, MP3, ảnh."
                );
            }
            byte[] fileBytes;
            try {
                fileBytes = file.getBytes();
            } catch (IOException ex) {
                throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể đọc file tải lên.");
            }
            resolvedFormat = detectFormatFromExt(ext);
            resolvedSize = formatFileSize(fileBytes.length);
            String resolvedContentType = resolveContentType(ext, file.getContentType());
            String base64Data = Base64.getEncoder().encodeToString(fileBytes);
            resolvedFileUrl = "/api/materials/" + id + "/file";

            if (existing.getFileName() != null && !existing.getFileName().equals(originalFileName)) {
                try {
                    Path oldFile = Paths.get(storageDir, "materials")
                            .toAbsolutePath()
                            .normalize()
                            .resolve("mat-" + id + "-" + existing.getFileName());
                    Files.deleteIfExists(oldFile);
                } catch (IOException ignored) {
                    // ignore cleanup
                }
            }
            try {
                Path matDir = Paths.get(storageDir, "materials").toAbsolutePath().normalize();
                Files.createDirectories(matDir);
                Files.write(matDir.resolve("mat-" + id + "-" + originalFileName), fileBytes);
            } catch (IOException ignored) {
                // DB holds authoritative copy
            }

            materialRepository.updateFileAttachment(
                    id,
                    originalFileName,
                    resolvedContentType,
                    base64Data,
                    resolvedSize,
                    resolvedFileUrl,
                    resolvedFormat
            );
        }

        materialRepository.updateMetadata(
                id,
                title.trim(),
                description != null ? description.trim() : "",
                (category != null && !category.isBlank()) ? category.trim().toLowerCase(Locale.ROOT) : existing.getCategory(),
                (department != null && !department.isBlank()) ? department.trim().toUpperCase(Locale.ROOT) : existing.getDepartment(),
                resolvedFormat,
                (level != null && !level.isBlank()) ? level.trim() : existing.getLevel(),
                resolvedSize,
                resolvedFileUrl,
                contentMarkdown != null ? contentMarkdown : "",
                tags != null ? tags.trim() : "",
                topicKey != null ? topicKey.trim() : "",
                memberOnly
        );

        return getMaterialById(id);
    }

    @Transactional
    public void deleteMaterial(Long id) {
        LearningMaterial existing = materialRepository.findMetadataById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài liệu."));
        if (existing.getFileName() != null) {
            try {
                Path diskFile = Paths.get(storageDir, "materials")
                        .toAbsolutePath()
                        .normalize()
                        .resolve("mat-" + existing.getId() + "-" + existing.getFileName());
                Files.deleteIfExists(diskFile);
            } catch (IOException ignored) {
                // ignore cleanup
            }
        }
        materialRepository.deleteById(id);
    }

    private String sanitizeFileName(String raw) {
        String name = (raw == null || raw.isBlank()) ? "document.pdf" : raw.trim();
        name = name.replace("\\", "/");
        int slash = name.lastIndexOf('/');
        if (slash >= 0) name = name.substring(slash + 1);
        name = name.replaceAll("[^a-zA-Z0-9._-]", "_");
        return name.isBlank() ? "document.pdf" : name;
    }

    private String extractExtension(String fileName) {
        int idx = fileName.lastIndexOf('.');
        return idx >= 0 && idx < fileName.length() - 1
                ? fileName.substring(idx + 1).toLowerCase(Locale.ROOT)
                : "";
    }

    private String detectFormatFromExt(String ext) {
        return switch (ext) {
            case "pdf" -> "PDF";
            case "doc", "docx" -> "DOCX";
            case "ppt", "pptx" -> "SLIDE";
            case "mp3", "wav" -> "AUDIO";
            default -> ext.toUpperCase(Locale.ROOT);
        };
    }

    private String formatFileSize(long bytes) {
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024) return String.format(Locale.US, "%.0f KB", bytes / 1024.0);
        return String.format(Locale.US, "%.1f MB", bytes / (1024.0 * 1024.0));
    }

    private String resolveContentType(String ext, String hint) {
        if (hint != null && !hint.isBlank() && !"application/octet-stream".equalsIgnoreCase(hint)) {
            return hint;
        }
        return switch (ext) {
            case "pdf" -> "application/pdf";
            case "doc" -> "application/msword";
            case "docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            case "ppt" -> "application/vnd.ms-powerpoint";
            case "pptx" -> "application/vnd.openxmlformats-officedocument.presentationml.presentation";
            case "xls" -> "application/vnd.ms-excel";
            case "xlsx" -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            case "txt" -> "text/plain;charset=utf-8";
            case "md" -> "text/markdown;charset=utf-8";
            case "zip" -> "application/zip";
            case "mp3" -> "audio/mpeg";
            case "wav" -> "audio/wav";
            case "png" -> "image/png";
            case "jpg", "jpeg" -> "image/jpeg";
            case "webp" -> "image/webp";
            default -> "application/octet-stream";
        };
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
        map.put("fileName", m.getFileName());
        map.put("hasFile", m.getFileUrl() != null && !m.getFileUrl().isBlank());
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
