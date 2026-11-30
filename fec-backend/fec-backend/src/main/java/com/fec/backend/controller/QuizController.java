package com.fec.backend.controller;

import com.fec.backend.model.Quiz;
import com.fec.backend.model.User;
import com.fec.backend.service.QuizService;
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
public class QuizController {

    private final QuizService quizService;

    @GetMapping("/quizzes")
    public ResponseEntity<List<Map<String, Object>>> listQuizzes(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(quizService.listQuizzes(user));
    }

    @GetMapping("/quizzes/{id}")
    public ResponseEntity<Map<String, Object>> getQuiz(@PathVariable Long id) {
        return ResponseEntity.ok(quizService.getQuizForTaking(id));
    }

    @SuppressWarnings("unchecked")
    @PostMapping("/quizzes/{id}/submit")
    public ResponseEntity<Map<String, Object>> submitQuiz(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal User user
    ) {
        Map<String, String> answers = (Map<String, String>) body.getOrDefault("answers", Map.of());
        int timeSpent = body.get("timeSpentSeconds") instanceof Number n ? n.intValue() : 0;
        return ResponseEntity.ok(quizService.submitQuiz(id, user, answers, timeSpent));
    }

    @GetMapping("/quizzes/attempts/my")
    public ResponseEntity<List<Map<String, Object>>> getMyAttempts(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(quizService.getMyAttempts(user));
    }

    @PostMapping("/admin/quizzes")
    public ResponseEntity<Quiz> createQuiz(@RequestBody Quiz quiz) {
        return ResponseEntity.status(HttpStatus.CREATED).body(quizService.createQuiz(quiz));
    }

    @DeleteMapping("/admin/quizzes/{id}")
    public ResponseEntity<Map<String, String>> deleteQuiz(@PathVariable Long id) {
        quizService.deleteQuiz(id);
        return ResponseEntity.ok(Map.of("message", "Đã xóa đề Quiz."));
    }
}
