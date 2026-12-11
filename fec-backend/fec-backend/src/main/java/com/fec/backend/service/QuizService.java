package com.fec.backend.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fec.backend.exception.ApiException;
import com.fec.backend.model.*;
import com.fec.backend.repository.LearningMaterialRepository;
import com.fec.backend.repository.QuizAttemptRepository;
import com.fec.backend.repository.QuizRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
public class QuizService {

    private final QuizRepository quizRepository;
    private final QuizAttemptRepository attemptRepository;
    private final LearningMaterialRepository materialRepository;
    private final AiTutorService aiTutorService;
    private final ObjectMapper objectMapper;

    public List<Map<String, Object>> listQuizzes(User user) {
        List<Quiz> quizzes = quizRepository.findAllByOrderByCreatedAtDesc();
        Map<Long, QuizAttempt> bestByQuiz = new HashMap<>();
        if (user != null) {
            for (QuizAttempt att : attemptRepository.findByUserUserIdOrderBySubmittedAtDesc(user.getUserId())) {
                bestByQuiz.merge(att.getQuiz().getId(), att, (a, b) -> a.getScore() >= b.getScore() ? a : b);
            }
        }
        return quizzes.stream().map(q -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", q.getId());
            m.put("title", q.getTitle());
            m.put("description", q.getDescription());
            m.put("category", q.getCategory());
            m.put("level", q.getLevel());
            m.put("durationMinutes", q.getDurationMinutes());
            m.put("passingScore", q.getPassingScore());
            m.put("quizType", q.getQuizType());
            m.put("questionCount", q.getQuestions().size());
            QuizAttempt best = bestByQuiz.get(q.getId());
            m.put("bestScore", best != null ? best.getScore() : null);
            return m;
        }).toList();
    }

    public Map<String, Object> getQuizForTaking(Long quizId) {
        Quiz quiz = quizRepository.findById(quizId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy đề Quiz."));
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", quiz.getId());
        dto.put("title", quiz.getTitle());
        dto.put("description", quiz.getDescription());
        dto.put("category", quiz.getCategory());
        dto.put("level", quiz.getLevel());
        dto.put("durationMinutes", quiz.getDurationMinutes());
        dto.put("passingScore", quiz.getPassingScore());
        dto.put("quizType", quiz.getQuizType());

        List<Map<String, Object>> questions = quiz.getQuestions().stream().map(q -> {
            Map<String, Object> qm = new LinkedHashMap<>();
            qm.put("id", q.getId());
            qm.put("questionType", q.getQuestionType());
            qm.put("prompt", q.getPrompt());
            qm.put("optionA", q.getOptionA());
            qm.put("optionB", q.getOptionB());
            qm.put("optionC", q.getOptionC());
            qm.put("optionD", q.getOptionD());
            qm.put("topicKey", q.getTopicKey());
            qm.put("orderIndex", q.getOrderIndex());
            // Do NOT expose correctOption while taking the test
            return qm;
        }).toList();
        dto.put("questions", questions);
        return dto;
    }

    /**
     * Auto-grades MCQ answers, runs AI feedback on Essay questions,
     * identifies knowledge gaps by topicKey, and returns deep-links to FEC learning materials.
     */
    @Transactional
    public Map<String, Object> submitQuiz(
            Long quizId,
            User user,
            Map<String, String> answers,
            int timeSpentSeconds
    ) {
        Quiz quiz = quizRepository.findById(quizId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy đề Quiz."));
        List<LearningMaterial> allMaterials = materialRepository.findAllMetadataOrderByCreatedAtDesc();

        int total = quiz.getQuestions().size();
        double earnedPoints = 0.0;
        int correctCount = 0;

        List<Map<String, Object>> breakdown = new ArrayList<>();
        Map<String, Integer> wrongByTopic = new LinkedHashMap<>();
        StringBuilder combinedAiFeedback = new StringBuilder();

        for (QuizQuestion q : quiz.getQuestions()) {
            String userAns = answers != null ? answers.getOrDefault(String.valueOf(q.getId()), "").trim() : "";
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("questionId", q.getId());
            item.put("questionType", q.getQuestionType());
            item.put("prompt", q.getPrompt());
            item.put("userAnswer", userAns);
            item.put("topicKey", q.getTopicKey());

            if ("ESSAY".equalsIgnoreCase(q.getQuestionType())) {
                Map<String, Object> aiReview = aiTutorService.reviewWriting(q.getPrompt(), userAns);
                int essayScorePct = (int) aiReview.get("scorePercent");
                boolean isGood = essayScorePct >= 65 && userAns.split("\\s+").length >= 15;
                earnedPoints += (essayScorePct / 100.0);
                if (isGood) {
                    correctCount++;
                } else if (q.getTopicKey() != null) {
                    wrongByTopic.merge(q.getTopicKey(), 1, Integer::sum);
                }
                item.put("isCorrect", isGood);
                item.put("essayScorePercent", essayScorePct);
                item.put("estimatedBand", aiReview.get("estimatedBand"));
                item.put("aiFeedback", aiReview.get("feedback"));
                item.put("issues", aiReview.get("issues"));
                item.put("explanation", q.getExplanation());

                combinedAiFeedback.append("**Câu tự luận #").append(q.getOrderIndex()).append(":**\n")
                        .append(aiReview.get("feedback")).append("\n\n");
            } else {
                boolean isCorrect = q.getCorrectOption() != null && q.getCorrectOption().equalsIgnoreCase(userAns);
                if (isCorrect) {
                    earnedPoints += 1.0;
                    correctCount++;
                } else if (q.getTopicKey() != null && !q.getTopicKey().isBlank()) {
                    wrongByTopic.merge(q.getTopicKey(), 1, Integer::sum);
                }
                item.put("isCorrect", isCorrect);
                item.put("correctOption", q.getCorrectOption());
                item.put("explanation", q.getExplanation());

                if (!isCorrect) {
                    List<Map<String, Object>> qLinks = resolveMaterialForQuestion(q, allMaterials);
                    item.put("recommendedMaterial", qLinks.isEmpty() ? null : qLinks.get(0));
                }
            }
            breakdown.add(item);
        }

        double score = total == 0 ? 0.0 : Math.round((earnedPoints / total) * 1000.0) / 10.0;
        boolean passed = score >= quiz.getPassingScore();

        // Build weak topics summary & smart deep-links
        List<Map<String, Object>> weakTopics = new ArrayList<>();
        for (Map.Entry<String, Integer> entry : wrongByTopic.entrySet()) {
            Map<String, Object> wt = new LinkedHashMap<>();
            wt.put("topicKey", entry.getKey());
            wt.put("topicLabel", aiTutorService.humanizeTopic(entry.getKey()));
            wt.put("wrongCount", entry.getValue());
            weakTopics.add(wt);
        }
        List<Map<String, Object>> deepLinks = aiTutorService.findMaterialsByTopicKeys(wrongByTopic.keySet(), allMaterials);

        if (combinedAiFeedback.isEmpty()) {
            if (wrongByTopic.isEmpty()) {
                combinedAiFeedback.append("Xuất sắc! Bạn đã trả lời chính xác toàn bộ câu hỏi trong bài kiểm tra này.");
            } else {
                combinedAiFeedback.append("AI đã phân tích các câu làm sai của bạn và phát hiện lỗ hổng kiến thức ở các chủ đề: ")
                        .append(String.join(", ", wrongByTopic.keySet().stream().map(aiTutorService::humanizeTopic).toList()))
                        .append(". Hãy bấm vào các tài liệu điều hướng thông minh bên dưới để ôn tập ngay!");
            }
        }

        QuizAttempt attempt = QuizAttempt.builder()
                .quiz(quiz)
                .user(user)
                .score(score)
                .correctCount(correctCount)
                .totalQuestions(total)
                .timeSpentSeconds(Math.max(0, timeSpentSeconds))
                .answersJson(toJsonSafe(answers))
                .weakTopicsJson(toJsonSafe(weakTopics))
                .aiFeedback(combinedAiFeedback.toString())
                .build();
        attempt = attemptRepository.save(attempt);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("attemptId", attempt.getId());
        res.put("quizId", quiz.getId());
        res.put("quizTitle", quiz.getTitle());
        res.put("score", score);
        res.put("passingScore", quiz.getPassingScore());
        res.put("passed", passed);
        res.put("correctCount", correctCount);
        res.put("totalQuestions", total);
        res.put("timeSpentSeconds", attempt.getTimeSpentSeconds());
        res.put("aiFeedback", attempt.getAiFeedback());
        res.put("weakTopics", weakTopics);
        res.put("deepLinks", deepLinks);
        res.put("breakdown", breakdown);
        res.put("submittedAt", attempt.getSubmittedAt());
        return res;
    }

    public List<Map<String, Object>> getMyAttempts(User user) {
        return attemptRepository.findByUserUserIdOrderBySubmittedAtDesc(user.getUserId()).stream()
                .map(att -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("attemptId", att.getId());
                    m.put("quizId", att.getQuiz().getId());
                    m.put("quizTitle", att.getQuiz().getTitle());
                    m.put("category", att.getQuiz().getCategory());
                    m.put("score", att.getScore());
                    m.put("correctCount", att.getCorrectCount());
                    m.put("totalQuestions", att.getTotalQuestions());
                    m.put("passed", att.getScore() >= att.getQuiz().getPassingScore());
                    m.put("timeSpentSeconds", att.getTimeSpentSeconds());
                    m.put("submittedAt", att.getSubmittedAt());
                    return m;
                }).toList();
    }

    @Transactional
    public Quiz createQuiz(Quiz quiz) {
        quiz.setId(null);
        if (quiz.getDurationMinutes() <= 0) quiz.setDurationMinutes(15);
        if (quiz.getPassingScore() <= 0) quiz.setPassingScore(60);
        if (quiz.getQuestions() != null) {
            int idx = 1;
            for (QuizQuestion q : quiz.getQuestions()) {
                q.setId(null);
                q.setQuiz(quiz);
                if (q.getOrderIndex() <= 0) q.setOrderIndex(idx);
                if (q.getQuestionType() == null || q.getQuestionType().isBlank()) q.setQuestionType("MCQ");
                idx++;
            }
        }
        return quizRepository.save(quiz);
    }

    @Transactional
    public void deleteQuiz(Long quizId) {
        if (!quizRepository.existsById(quizId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy đề Quiz.");
        }
        quizRepository.deleteById(quizId);
    }

    private List<Map<String, Object>> resolveMaterialForQuestion(QuizQuestion q, List<LearningMaterial> allMaterials) {
        if (q.getRecommendedMaterialId() != null) {
            return allMaterials.stream()
                    .filter(m -> m.getId().equals(q.getRecommendedMaterialId()))
                    .map(m -> aiTutorService.toDeepLinkDto(m, "Tài liệu ôn lại câu hỏi vừa làm sai"))
                    .toList();
        }
        if (q.getTopicKey() != null && !q.getTopicKey().isBlank()) {
            return aiTutorService.findMaterialsByTopicKeys(List.of(q.getTopicKey()), allMaterials);
        }
        return List.of();
    }

    private String toJsonSafe(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            return "{}";
        }
    }
}
