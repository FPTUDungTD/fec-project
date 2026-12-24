package com.fec.backend.controller;

import com.fec.backend.service.ActivityService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ActivityController {

    private final ActivityService activityService;

    @GetMapping("/activities")
    public ResponseEntity<List<Map<String, Object>>> listPublicActivities() {
        return ResponseEntity.ok(activityService.listPublicActivities());
    }

    @GetMapping("/admin/activities")
    public ResponseEntity<List<Map<String, Object>>> listAdminActivities() {
        return ResponseEntity.ok(activityService.listAllActivities());
    }

    @PostMapping("/admin/activities")
    public ResponseEntity<Map<String, Object>> createActivity(@RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(activityService.createActivity(body));
    }

    @PutMapping("/admin/activities/{id}")
    public ResponseEntity<Map<String, Object>> updateActivity(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        return ResponseEntity.ok(activityService.updateActivity(id, body));
    }

    @DeleteMapping("/admin/activities/{id}")
    public ResponseEntity<Map<String, String>> deleteActivity(@PathVariable Long id) {
        activityService.deleteActivity(id);
        return ResponseEntity.ok(Map.of("message", "Đã xóa hoạt động thành công."));
    }
}
