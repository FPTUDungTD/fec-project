package com.fec.backend.controller;

import com.fec.backend.model.LearningMaterial;
import com.fec.backend.service.MaterialService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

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

    @PostMapping("/materials/{id}/download")
    public ResponseEntity<Map<String, Object>> recordDownload(@PathVariable Long id) {
        return ResponseEntity.ok(materialService.recordDownload(id));
    }

    @PostMapping("/admin/materials")
    public ResponseEntity<Map<String, Object>> createMaterial(@RequestBody LearningMaterial material) {
        return ResponseEntity.status(HttpStatus.CREATED).body(materialService.createMaterial(material));
    }

    @PutMapping("/admin/materials/{id}")
    public ResponseEntity<Map<String, Object>> updateMaterial(
            @PathVariable Long id,
            @RequestBody LearningMaterial material
    ) {
        return ResponseEntity.ok(materialService.updateMaterial(id, material));
    }

    @DeleteMapping("/admin/materials/{id}")
    public ResponseEntity<Map<String, String>> deleteMaterial(@PathVariable Long id) {
        materialService.deleteMaterial(id);
        return ResponseEntity.ok(Map.of("message", "Đã xóa tài liệu học tập."));
    }
}
