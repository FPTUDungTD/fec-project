package com.fec.backend.controller;

import com.fec.backend.exception.ApiException;
import com.fec.backend.model.User;
import com.fec.backend.service.AiTutorService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AiTutorController {

    private final AiTutorService aiTutorService;

    @PostMapping("/ai/chat")
    public ResponseEntity<Map<String, Object>> chat(
            @RequestBody Map<String, String> req,
            @AuthenticationPrincipal User user
    ) {
        String message = req.get("message");
        if (message == null || message.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập nội dung câu hỏi cho gia sư AI.");
        }
        return ResponseEntity.ok(aiTutorService.chatWithTutor(user, message.trim()));
    }

    @GetMapping("/ai/history")
    public ResponseEntity<List<Map<String, Object>>> history(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(aiTutorService.getChatHistory(user));
    }

    @PostMapping("/ai/review-writing")
    public ResponseEntity<Map<String, Object>> reviewWriting(@RequestBody Map<String, String> req) {
        String essay = req.get("essay");
        String prompt = req.getOrDefault("prompt", "IELTS Writing Practice");
        if (essay == null || essay.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập đoạn văn hoặc bài viết tiếng Anh để AI sửa lỗi.");
        }
        return ResponseEntity.ok(aiTutorService.reviewWriting(prompt, essay));
    }

    @GetMapping("/dashboard/progress")
    public ResponseEntity<Map<String, Object>> progressDashboard(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(aiTutorService.getUserProgressDashboard(user));
    }

    @PostMapping("/public/ai/navigate")
    public ResponseEntity<Map<String, Object>> navigate(
            @RequestBody Map<String, Object> req,
            @AuthenticationPrincipal User user
    ) {
        String message = req.get("message") != null ? String.valueOf(req.get("message")).trim() : "";
        if (message.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập yêu cầu điều hướng.");
        }
        String locale = req.get("locale") != null ? String.valueOf(req.get("locale")) : "vi";
        String currentPath = req.get("currentPath") != null ? String.valueOf(req.get("currentPath")) : "/";
        boolean recruitmentOpen = req.get("recruitmentOpen") == null
                || Boolean.parseBoolean(String.valueOf(req.get("recruitmentOpen")));
        String effectiveRole = user != null
                ? user.getRole()
                : (req.get("role") != null ? String.valueOf(req.get("role")) : "GUEST");

        return ResponseEntity.ok(
                aiTutorService.navigateWithGemini(message, locale, effectiveRole, currentPath, recruitmentOpen)
        );
    }
}
