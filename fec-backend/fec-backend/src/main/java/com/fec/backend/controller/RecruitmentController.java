package com.fec.backend.controller;

import com.fec.backend.exception.ApiException;
import com.fec.backend.model.ClubApplication;
import com.fec.backend.model.EmailDispatchLog;
import com.fec.backend.model.User;
import com.fec.backend.repository.*;
import com.fec.backend.service.AuthService;
import com.fec.backend.service.RecruitmentService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class RecruitmentController {

    private final RecruitmentService recruitmentService;
    private final AuthService authService;
    private final UserRepository userRepository;
    private final ClubApplicationRepository applicationRepository;
    private final EventRepository eventRepository;
    private final LearningMaterialRepository materialRepository;
    private final QuizRepository quizRepository;
    private final CertificateRepository certificateRepository;

    @GetMapping("/settings/public")
    public ResponseEntity<Map<String, Object>> getPublicSettings() {
        return ResponseEntity.ok(recruitmentService.getPublicSettings());
    }

    @PostMapping(value = "/applications", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ClubApplication> submitApplicationJson(@RequestBody Map<String, String> req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(
                recruitmentService.submitApplication(
                        requireField(req.get("fullName"), "Họ và tên"),
                        requireField(req.get("studentId"), "MSSV"),
                        requireField(req.get("email"), "Email"),
                        requireField(req.get("phone"), "Số điện thoại"),
                        req.getOrDefault("major", "se"),
                        requireField(req.get("department"), "Ban ứng tuyển"),
                        req.getOrDefault("englishLevel", "intermediate"),
                        req.getOrDefault("cvUrl", ""),
                        requireField(req.get("introduction"), "Giới thiệu bản thân"),
                        null
                )
        );
    }

    @PostMapping(value = "/applications", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ClubApplication> submitApplicationMultipart(
            @RequestParam String fullName,
            @RequestParam String studentId,
            @RequestParam String email,
            @RequestParam String phone,
            @RequestParam(defaultValue = "se") String major,
            @RequestParam String department,
            @RequestParam(defaultValue = "intermediate") String englishLevel,
            @RequestParam(required = false, defaultValue = "") String cvUrl,
            @RequestParam String introduction,
            @RequestParam(required = false) MultipartFile cvFile
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(
                recruitmentService.submitApplication(
                        fullName, studentId, email, phone, major, department, englishLevel, cvUrl, introduction, cvFile
                )
        );
    }

    @GetMapping("/public/cv/{fileName}")
    public ResponseEntity<Resource> downloadCv(@PathVariable String fileName) throws Exception {
        Path path = recruitmentService.resolveCvFile(fileName);
        Resource resource = new UrlResource(path.toUri());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + fileName + "\"")
                .body(resource);
    }

    @GetMapping("/public/avatars/{fileName}")
    public ResponseEntity<Resource> serveAvatar(@PathVariable String fileName) throws Exception {
        Path path = authService.resolveAvatarFile(fileName);
        Resource resource = new UrlResource(path.toUri());
        String detected = Files.probeContentType(path);
        MediaType mediaType;
        if (detected != null) {
            mediaType = MediaType.parseMediaType(detected);
        } else {
            String lower = fileName.toLowerCase();
            if (lower.endsWith(".png")) mediaType = MediaType.IMAGE_PNG;
            else if (lower.endsWith(".gif")) mediaType = MediaType.IMAGE_GIF;
            else if (lower.endsWith(".webp")) mediaType = MediaType.parseMediaType("image/webp");
            else if (lower.endsWith(".avif")) mediaType = MediaType.parseMediaType("image/avif");
            else if (lower.endsWith(".bmp")) mediaType = MediaType.parseMediaType("image/bmp");
            else mediaType = MediaType.IMAGE_JPEG;
        }
        return ResponseEntity.ok()
                .contentType(mediaType)
                .cacheControl(CacheControl.maxAge(1, TimeUnit.DAYS).cachePublic())
                .body(resource);
    }

    @PutMapping("/admin/settings/recruitment")
    public ResponseEntity<Map<String, Object>> toggleRecruitment(
            @RequestBody Map<String, Object> req,
            @AuthenticationPrincipal User admin
    ) {
        boolean open = Boolean.TRUE.equals(req.get("recruitmentOpen"))
                || "true".equalsIgnoreCase(String.valueOf(req.get("recruitmentOpen")));
        String title = req.get("recruitmentTitle") != null ? String.valueOf(req.get("recruitmentTitle")) : null;
        String deadline = req.get("recruitmentDeadline") != null ? String.valueOf(req.get("recruitmentDeadline")) : null;
        return ResponseEntity.ok(recruitmentService.updateRecruitmentSettings(open, title, deadline, admin.getEmail()));
    }

    @GetMapping("/admin/overview")
    public ResponseEntity<Map<String, Object>> getAdminOverview() {
        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalUsers", userRepository.count());
        stats.put("pendingApplications", applicationRepository.countByStatus("PENDING"));
        stats.put("totalApplications", applicationRepository.count());
        stats.put("totalEvents", eventRepository.count());
        stats.put("totalMaterials", materialRepository.count());
        stats.put("totalQuizzes", quizRepository.count());
        stats.put("totalCertificates", certificateRepository.count());
        stats.put("recruitmentOpen", recruitmentService.isRecruitmentOpen());
        return ResponseEntity.ok(stats);
    }

    @GetMapping("/admin/applications")
    public ResponseEntity<List<ClubApplication>> getApplications(@RequestParam(required = false) String status) {
        return ResponseEntity.ok(recruitmentService.getAllApplications(status));
    }

    @PostMapping("/admin/applications/{id}/approve")
    public ResponseEntity<Map<String, Object>> approveApplication(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal User admin
    ) {
        String note = body != null ? body.get("reviewNote") : null;
        return ResponseEntity.ok(recruitmentService.approveApplication(id, note, admin));
    }

    @PostMapping("/admin/applications/{id}/reject")
    public ResponseEntity<ClubApplication> rejectApplication(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body,
            @AuthenticationPrincipal User admin
    ) {
        String note = body != null ? body.get("reviewNote") : null;
        return ResponseEntity.ok(recruitmentService.rejectApplication(id, note, admin));
    }

    @GetMapping("/admin/users")
    public ResponseEntity<List<Map<String, Object>>> getAllUsers() {
        return ResponseEntity.ok(recruitmentService.getAllUsers());
    }

    @PutMapping("/admin/users/{id}/role")
    public ResponseEntity<Map<String, Object>> updateUserRole(
            @PathVariable Long id,
            @RequestBody Map<String, String> body
    ) {
        return ResponseEntity.ok(recruitmentService.updateUserRoleAndDepartment(
                id, body.get("role"), body.get("department")
        ));
    }

    @PutMapping("/admin/users/{id}/state")
    public ResponseEntity<Map<String, Object>> updateUserState(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body
    ) {
        boolean state = Boolean.TRUE.equals(body.get("state"))
                || "true".equalsIgnoreCase(String.valueOf(body.get("state")));
        return ResponseEntity.ok(recruitmentService.updateUserState(id, state));
    }

    @GetMapping("/admin/email-logs")
    public ResponseEntity<List<EmailDispatchLog>> getEmailLogs() {
        return ResponseEntity.ok(recruitmentService.getRecentEmailLogs());
    }

    private String requireField(String val, String label) {
        if (val == null || val.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập " + label + ".");
        }
        return val;
    }
}
