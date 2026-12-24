package com.fec.backend.controller;

import com.fec.backend.model.LearningMaterial;
import com.fec.backend.service.MaterialService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class MaterialController {

    private final MaterialService materialService;

    @GetMapping("/materials")
    public ResponseEntity<List<Map<String, Object>>> listMaterials(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String department,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String topicKey
    ) {
        return ResponseEntity.ok(materialService.listMaterials(category, department, search, topicKey));
    }

    @GetMapping("/materials/{id}")
    public ResponseEntity<Map<String, Object>> getMaterial(@PathVariable Long id) {
        return ResponseEntity.ok(materialService.getMaterialById(id));
    }

    @GetMapping("/materials/{id}/file")
    public ResponseEntity<byte[]> downloadMaterialFile(@PathVariable Long id) {
        MaterialService.MaterialFilePayload payload = materialService.loadMaterialFile(id);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType(payload.contentType()));
        headers.setContentDisposition(
                ContentDisposition.attachment()
                        .filename(payload.fileName(), StandardCharsets.UTF_8)
                        .build()
        );
        return ResponseEntity.ok().headers(headers).body(payload.bytes());
    }

    @PostMapping("/materials/{id}/download")
    public ResponseEntity<Map<String, Object>> recordDownload(@PathVariable Long id) {
        return ResponseEntity.ok(materialService.recordDownload(id));
    }

    @PostMapping("/admin/materials")
    public ResponseEntity<Map<String, Object>> createMaterial(@RequestBody LearningMaterial material) {
        return ResponseEntity.status(HttpStatus.CREATED).body(materialService.createMaterial(material));
    }

    @PostMapping(value = "/admin/materials/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> uploadMaterial(
            @RequestParam("title") String title,
            @RequestParam(value = "description", required = false, defaultValue = "") String description,
            @RequestParam(value = "category", required = false, defaultValue = "grammar") String category,
            @RequestParam(value = "department", required = false, defaultValue = "ALL") String department,
            @RequestParam(value = "format", required = false, defaultValue = "PDF") String format,
            @RequestParam(value = "level", required = false, defaultValue = "Mọi trình độ") String level,
            @RequestParam(value = "topicKey", required = false, defaultValue = "") String topicKey,
            @RequestParam(value = "tags", required = false, defaultValue = "") String tags,
            @RequestParam(value = "contentMarkdown", required = false, defaultValue = "") String contentMarkdown,
            @RequestParam(value = "memberOnly", required = false, defaultValue = "false") boolean memberOnly,
            @RequestParam(value = "file", required = false) MultipartFile file
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(
                materialService.createMaterialWithFile(
                        title, description, category, department, format, level,
                        topicKey, tags, contentMarkdown, memberOnly, file
                )
        );
    }

    @PutMapping("/admin/materials/{id}")
    public ResponseEntity<Map<String, Object>> updateMaterial(
            @PathVariable Long id,
            @RequestBody LearningMaterial material
    ) {
        return ResponseEntity.ok(materialService.updateMaterial(id, material));
    }

    @PutMapping(value = "/admin/materials/{id}/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> updateMaterialWithFile(
            @PathVariable Long id,
            @RequestParam("title") String title,
            @RequestParam(value = "description", required = false, defaultValue = "") String description,
            @RequestParam(value = "category", required = false, defaultValue = "grammar") String category,
            @RequestParam(value = "department", required = false, defaultValue = "ALL") String department,
            @RequestParam(value = "format", required = false, defaultValue = "PDF") String format,
            @RequestParam(value = "level", required = false, defaultValue = "Mọi trình độ") String level,
            @RequestParam(value = "topicKey", required = false, defaultValue = "") String topicKey,
            @RequestParam(value = "tags", required = false, defaultValue = "") String tags,
            @RequestParam(value = "contentMarkdown", required = false, defaultValue = "") String contentMarkdown,
            @RequestParam(value = "memberOnly", required = false, defaultValue = "false") boolean memberOnly,
            @RequestParam(value = "file", required = false) MultipartFile file
    ) {
        return ResponseEntity.ok(
                materialService.updateMaterialWithFile(
                        id, title, description, category, department, format, level,
                        topicKey, tags, contentMarkdown, memberOnly, file
                )
        );
    }

    @DeleteMapping("/admin/materials/{id}")
    public ResponseEntity<Map<String, String>> deleteMaterial(@PathVariable Long id) {
        materialService.deleteMaterial(id);
        return ResponseEntity.ok(Map.of("message", "Đã xóa tài liệu học tập."));
    }
}
