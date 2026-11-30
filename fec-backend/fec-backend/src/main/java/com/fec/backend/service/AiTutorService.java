package com.fec.backend.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fec.backend.model.*;
import com.fec.backend.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.*;
import java.util.regex.Pattern;

@Service
@Slf4j
@RequiredArgsConstructor
public class AiTutorService {

    private final LearningMaterialRepository materialRepository;
    private final QuizAttemptRepository quizAttemptRepository;
    private final EventTicketRepository ticketRepository;
    private final CertificateRepository certificateRepository;
    private final AiChatMessageRepository chatMessageRepository;
    private final ObjectMapper objectMapper;

    @Value("${ai.gemini.api-key:}")
    private String geminiApiKey;

    @Value("${ai.gemini.model:gemini-2.0-flash}")
    private String geminiModel;

    @Value("${ai.openai.api-key:}")
    private String openaiApiKey;

    @Value("${ai.openai.model:gpt-4o-mini}")
    private String openaiModel;

    /**
     * 24/7 English Tutor Chat with automatic Knowledge-Gap & Material Deep-Link injection.
     */
    public Map<String, Object> chatWithTutor(User user, String userMessage) {
        List<LearningMaterial> allMaterials = materialRepository.findAll();
        List<Map<String, Object>> deepLinks = findRelevantMaterials(userMessage, allMaterials);

        // Save user message
        chatMessageRepository.save(AiChatMessage.builder()
                .userId(user.getUserId())
                .senderRole("USER")
                .content(userMessage)
                .build());

        // Check user's recent weak topics to personalize AI Tutor response
        List<String> userWeakTopics = extractUserWeakTopics(user.getUserId());

        String aiReply = callExternalLlmIfConfigured(
                buildTutorSystemPrompt(allMaterials, userWeakTopics),
                userMessage
        );
        String provider = "BUILTIN_FEC_AI";
        if (aiReply != null) {
            provider = (geminiApiKey != null && !geminiApiKey.isBlank()) ? "GEMINI" : "OPENAI";
        } else {
            aiReply = generateSmartTutorFallback(userMessage, deepLinks, userWeakTopics);
        }

        // Save assistant message
        String deepLinksJson = toJsonSafe(deepLinks);
        AiChatMessage savedReply = chatMessageRepository.save(AiChatMessage.builder()
                .userId(user.getUserId())
                .senderRole("ASSISTANT")
                .content(aiReply)
                .deepLinksJson(deepLinksJson)
                .build());

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("id", savedReply.getId());
        result.put("reply", aiReply);
        result.put("provider", provider);
        result.put("deepLinks", deepLinks);
        result.put("createdAt", savedReply.getCreatedAt());
        return result;
    }

    public List<Map<String, Object>> getChatHistory(User user) {
        return chatMessageRepository.findTop40ByUserIdOrderByCreatedAtAsc(user.getUserId()).stream()
                .map(msg -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", msg.getId());
                    m.put("role", msg.getSenderRole());
                    m.put("content", msg.getContent());
                    m.put("deepLinks", parseJsonList(msg.getDeepLinksJson()));
                    m.put("createdAt", msg.getCreatedAt());
                    return m;
                }).toList();
    }

    /**
     * AI Writing & Essay Corrector (used both by /api/ai/review-writing and Essay Quiz auto-feedback).
     */
    public Map<String, Object> reviewWriting(String prompt, String essayText) {
        String text = essayText != null ? essayText.trim() : "";
        List<LearningMaterial> allMaterials = materialRepository.findAll();

        // Detect concrete grammar/style issues in text
        List<Map<String, String>> issues = analyzeEnglishWritingIssues(text);
        Set<String> detectedTopics = new LinkedHashSet<>();
        for (Map<String, String> issue : issues) {
            detectedTopics.add(issue.getOrDefault("topicKey", "common_mistakes"));
        }
        if (detectedTopics.isEmpty()) {
            detectedTopics.add("academic_vocab");
            detectedTopics.add("ielts_speaking");
        }

        List<Map<String, Object>> deepLinks = findMaterialsByTopicKeys(detectedTopics, allMaterials);

        // Estimate score/band
        int wordCount = text.isBlank() ? 0 : text.split("\\s+").length;
        double baseBand = wordCount < 25 ? 5.0 : (wordCount < 60 ? 6.0 : (wordCount < 120 ? 6.5 : 7.0));
        double penalty = Math.min(2.0, issues.size() * 0.35);
        double estimatedBand = Math.max(4.0, Math.min(8.5, Math.round((baseBand - penalty) * 2.0) / 2.0));

        String llmFeedback = callExternalLlmIfConfigured(
                "You are an expert IELTS & English Writing Coach for FPTU English Club (FEC). "
                        + "Give concise feedback in Vietnamese + English examples: (1) Strengths, (2) Grammar/Vocabulary mistakes & corrections, "
                        + "(3) Upgraded version, (4) Estimated IELTS Band.",
                "Topic: " + (prompt != null ? prompt : "General English Writing") + "\n\nStudent Essay:\n" + text
        );

        String feedbackSummary;
        if (llmFeedback != null) {
            feedbackSummary = llmFeedback;
        } else {
            StringBuilder sb = new StringBuilder();
            sb.append("### Đánh giá tổng quan bài viết (AI Writing Coach)\n");
            sb.append("- **Số từ:** ").append(wordCount).append(" từ | **Band ước lượng:** **IELTS ").append(estimatedBand).append("**\n");
            if (wordCount < 40) {
                sb.append("- **Độ dài & Triển khai ý:** Bài viết còn hơi ngắn. Bạn nên phát triển thêm 1–2 câu ví dụ cụ thể theo cấu trúc **P.E.E.L** (Point – Explanation – Example – Link).\n");
            } else {
                sb.append("- **Độ dài & Bố cục:** Độ dài ổn định, có ý rõ ràng. Hãy bổ sung thêm các từ nối học thuật (*Furthermore, Consequently, In contrast*) để tăng điểm Coherence & Cohesion.\n");
            }
            if (!issues.isEmpty()) {
                sb.append("\n### Các lỗi cần chỉnh sửa (" + issues.size() + " điểm)\n");
                for (int i = 0; i < issues.size(); i++) {
                    Map<String, String> iss = issues.get(i);
                    sb.append(i + 1).append(". **").append(iss.get("category")).append(":** ")
                            .append(iss.get("detail")).append(" → *Gợi ý sửa:* ").append(iss.get("suggestion")).append("\n");
                }
            } else {
                sb.append("\n### Nhận xét ngữ pháp & từ vựng\n");
                sb.append("- Không phát hiện lỗi ngữ pháp cơ bản rõ ràng! Để đạt Band 7.5+, hãy thay các từ phổ thông (*very good, big, important*) bằng Academic Collocations (*remarkable, substantial, pivotal*).\n");
            }
            feedbackSummary = sb.toString();
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("wordCount", wordCount);
        result.put("estimatedBand", estimatedBand);
        result.put("scorePercent", (int) Math.round((estimatedBand / 9.0) * 100));
        result.put("issues", issues);
        result.put("feedback", feedbackSummary);
        result.put("deepLinks", deepLinks);
        return result;
    }

    /**
     * Gradebook & Multi-topic Progress Dashboard with automatic Knowledge Gap Deep-Links.
     */
    public Map<String, Object> getUserProgressDashboard(User user) {
        List<QuizAttempt> attempts = quizAttemptRepository.findByUserUserIdOrderBySubmittedAtDesc(user.getUserId());
        List<EventTicket> tickets = ticketRepository.findByUserUserIdOrderByCreatedAtDesc(user.getUserId());
        List<Certificate> certificates = certificateRepository.findByUserIdOrderByIssuedAtDesc(user.getUserId());
        List<LearningMaterial> allMaterials = materialRepository.findAll();

        double avgScore = attempts.isEmpty() ? 0.0
                : Math.round(attempts.stream().mapToDouble(QuizAttempt::getScore).average().orElse(0.0) * 10.0) / 10.0;

        // Aggregate mastery per category (grammar, vocab, ielts, speaking, writing)
        Map<String, List<Double>> categoryScores = new LinkedHashMap<>();
        for (String cat : List.of("grammar", "vocab", "ielts", "speaking", "writing")) {
            categoryScores.put(cat, new ArrayList<>());
        }
        Map<String, Integer> weakTopicFrequency = new LinkedHashMap<>();

        List<Map<String, Object>> gradebook = new ArrayList<>();
        for (QuizAttempt att : attempts) {
            String cat = att.getQuiz().getCategory().toLowerCase();
            categoryScores.computeIfAbsent(cat, k -> new ArrayList<>()).add(att.getScore());

            List<Map<String, Object>> weakTopics = parseJsonList(att.getWeakTopicsJson());
            for (Map<String, Object> wt : weakTopics) {
                String tk = String.valueOf(wt.getOrDefault("topicKey", ""));
                if (!tk.isBlank()) {
                    weakTopicFrequency.merge(tk, 1, Integer::sum);
                }
            }

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("attemptId", att.getId());
            row.put("quizId", att.getQuiz().getId());
            row.put("quizTitle", att.getQuiz().getTitle());
            row.put("category", att.getQuiz().getCategory());
            row.put("score", att.getScore());
            row.put("correctCount", att.getCorrectCount());
            row.put("totalQuestions", att.getTotalQuestions());
            row.put("passed", att.getScore() >= att.getQuiz().getPassingScore());
            row.put("timeSpentSeconds", att.getTimeSpentSeconds());
            row.put("submittedAt", att.getSubmittedAt());
            gradebook.add(row);
        }

        List<Map<String, Object>> skillMastery = new ArrayList<>();
        Map<String, String> labels = Map.of(
                "grammar", "Ngữ pháp (Grammar)",
                "vocab", "Từ vựng (Vocabulary)",
                "ielts", "Luyện thi IELTS",
                "speaking", "Giao tiếp (Speaking)",
                "writing", "Viết học thuật (Writing)"
        );
        for (Map.Entry<String, List<Double>> entry : categoryScores.entrySet()) {
            List<Double> scores = entry.getValue();
            double avg = scores.isEmpty() ? 0.0
                    : Math.round(scores.stream().mapToDouble(Double::doubleValue).average().orElse(0.0) * 10.0) / 10.0;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("category", entry.getKey());
            item.put("label", labels.getOrDefault(entry.getKey(), entry.getKey()));
            item.put("attempts", scores.size());
            item.put("averageScore", avg);
            item.put("status", scores.isEmpty() ? "NOT_STARTED" : (avg >= 80 ? "STRONG" : (avg >= 60 ? "IMPROVING" : "NEEDS_REVIEW")));
            skillMastery.add(item);
        }

        // Build Knowledge Gap Deep-Links from weak topics (or starter recommendations if new user)
        List<String> sortedWeakTopics = weakTopicFrequency.entrySet().stream()
                .sorted((a, b) -> b.getValue().compareTo(a.getValue()))
                .map(Map.Entry::getKey)
                .toList();
        List<Map<String, Object>> recommendedDeepLinks = sortedWeakTopics.isEmpty()
                ? findMaterialsByTopicKeys(Set.of("tenses", "academic_vocab", "ielts_speaking"), allMaterials)
                : findMaterialsByTopicKeys(new LinkedHashSet<>(sortedWeakTopics), allMaterials);

        Map<String, Object> dashboard = new LinkedHashMap<>();
        dashboard.put("averageScore", avgScore);
        dashboard.put("totalQuizzesTaken", attempts.size());
        dashboard.put("eventsRegistered", tickets.size());
        dashboard.put("eventsCheckedIn", tickets.stream().filter(t -> "CHECKED_IN".equalsIgnoreCase(t.getStatus())).count());
        dashboard.put("certificatesEarned", certificates.size());
        dashboard.put("skillMastery", skillMastery);
        dashboard.put("weakTopics", sortedWeakTopics);
        dashboard.put("recommendedDeepLinks", recommendedDeepLinks);
        dashboard.put("gradebook", gradebook);
        return dashboard;
    }

    public List<Map<String, Object>> findMaterialsByTopicKeys(Collection<String> topicKeys, List<LearningMaterial> allMaterials) {
        List<Map<String, Object>> links = new ArrayList<>();
        Set<Long> addedIds = new HashSet<>();

        for (String key : topicKeys) {
            for (LearningMaterial m : allMaterials) {
                if (m.getTopicKey() != null && m.getTopicKey().equalsIgnoreCase(key) && addedIds.add(m.getId())) {
                    links.add(toDeepLinkDto(m, "Ôn tập bù đắp chủ đề: " + humanizeTopic(key)));
                }
            }
        }
        return links;
    }

    public List<Map<String, Object>> findRelevantMaterials(String text, List<LearningMaterial> allMaterials) {
        String lower = text == null ? "" : text.toLowerCase();
        Set<String> matchedTopics = new LinkedHashSet<>();

        if (lower.contains("tense") || lower.contains("thì") || lower.contains("past") || lower.contains("perfect") || lower.contains("present") || lower.contains("grammar") || lower.contains("ngữ pháp")) {
            matchedTopics.add("tenses");
        }
        if (lower.contains("lỗi") || lower.contains("mistake") || lower.contains("preposition") || lower.contains("giới từ") || lower.contains("article") || lower.contains("mạo từ") || lower.contains("sửa")) {
            matchedTopics.add("common_mistakes");
        }
        if (lower.contains("vocab") || lower.contains("từ vựng") || lower.contains("academic") || lower.contains("awl") || lower.contains("word")) {
            matchedTopics.add("academic_vocab");
        }
        if (lower.contains("it ") || lower.contains("tech") || lower.contains("software") || lower.contains("phỏng vấn") || lower.contains("interview") || lower.contains("developer")) {
            matchedTopics.add("it_english");
        }
        if (lower.contains("ielts") || lower.contains("speaking") || lower.contains("part 2") || lower.contains("nói") || lower.contains("pronunciation") || lower.contains("phát âm")) {
            matchedTopics.add("ielts_speaking");
        }
        if (lower.contains("debate") || lower.contains("discussion") || lower.contains("esc") || lower.contains("cue card") || lower.contains("thảo luận")) {
            matchedTopics.add("esc_speaking");
        }

        List<Map<String, Object>> result = findMaterialsByTopicKeys(matchedTopics, allMaterials);
        if (result.isEmpty() && !allMaterials.isEmpty()) {
            // Provide top general grammar & vocab link
            allMaterials.stream().limit(2).forEach(m ->
                    result.add(toDeepLinkDto(m, "Tài liệu FEC đề xuất ôn luyện thêm")));
        }
        return result;
    }

    public Map<String, Object> toDeepLinkDto(LearningMaterial m, String reason) {
        Map<String, Object> link = new LinkedHashMap<>();
        link.put("materialId", m.getId());
        link.put("title", m.getTitle());
        link.put("category", m.getCategory());
        link.put("topicKey", m.getTopicKey());
        link.put("reason", reason);
        link.put("url", "/material/" + m.getId());
        return link;
    }

    private List<Map<String, String>> analyzeEnglishWritingIssues(String text) {
        List<Map<String, String>> issues = new ArrayList<>();
        if (text.isBlank()) return issues;

        if (Pattern.compile("\\b(i)\\b").matcher(text).find()) {
            issues.add(Map.of(
                    "category", "Capitalization",
                    "detail", "Đại từ ngôi thứ nhất 'i' viết thường.",
                    "suggestion", "Luôn viết hoa 'I' trong mọi vị trí của câu.",
                    "topicKey", "common_mistakes"
            ));
        }
        if (Pattern.compile("(?i)\\b(discuss about|explain about|married with|depend of|interested on|good in)\\b").matcher(text).find()) {
            issues.add(Map.of(
                    "category", "Preposition / Collocation",
                    "detail", "Phát hiện lỗi giới từ phổ biến của người Việt (ví dụ: 'discuss about', 'depend of', 'interested on').",
                    "suggestion", "Dùng đúng: 'discuss + O' (không có about), 'depend on', 'interested in', 'good at', 'married to'.",
                    "topicKey", "common_mistakes"
            ));
        }
        if (Pattern.compile("(?i)\\b(he go|she go|it have|he don't|she don't|there have|people is)\\b").matcher(text).find()) {
            issues.add(Map.of(
                    "category", "Subject-Verb Agreement",
                    "detail", "Lỗi hòa hợp chủ ngữ – động từ (ví dụ: 'he don't', 'there have', 'people is').",
                    "suggestion", "Dùng 'he/she doesn't', 'there is / there are', 'people are'.",
                    "topicKey", "tenses"
            ));
        }
        if (Pattern.compile("(?i)\\b(yesterday|last week|last year|ago)\\b").matcher(text).find()
                && Pattern.compile("(?i)\\b(i go|i have go|i am go|we go)\\b").matcher(text).find()) {
            issues.add(Map.of(
                    "category", "Verb Tense (Past Simple)",
                    "detail", "Câu có dấu hiệu quá khứ (yesterday/last week/ago) nhưng động từ chưa chia Quá khứ đơn.",
                    "suggestion", "Chia động từ ở Past Simple (V2/ed), ví dụ: 'went', 'studied', 'attended'.",
                    "topicKey", "tenses"
            ));
        }
        if (Pattern.compile("(?i)\\b(very good|very big|very important|a lot of|really nice)\\b").matcher(text).find()) {
            issues.add(Map.of(
                    "category", "Academic Vocabulary Upgrade",
                    "detail", "Sử dụng từ vựng khá phổ thông ('very good', 'very big', 'a lot of').",
                    "suggestion", "Nâng cấp sang Academic Word List: 'exceptional', 'substantial', 'pivotal', 'numerous'.",
                    "topicKey", "academic_vocab"
            ));
        }
        if (!text.matches(".*[.!?]$")) {
            issues.add(Map.of(
                    "category", "Punctuation",
                    "detail", "Câu cuối thiếu dấu kết thúc câu.",
                    "suggestion", "Kết thúc đoạn văn bằng dấu chấm (.) hoặc dấu câu phù hợp.",
                    "topicKey", "common_mistakes"
            ));
        }
        return issues;
    }

    private List<String> extractUserWeakTopics(Long userId) {
        List<QuizAttempt> recent = quizAttemptRepository.findByUserUserIdOrderBySubmittedAtDesc(userId);
        Set<String> topics = new LinkedHashSet<>();
        for (int i = 0; i < Math.min(5, recent.size()); i++) {
            for (Map<String, Object> wt : parseJsonList(recent.get(i).getWeakTopicsJson())) {
                String tk = String.valueOf(wt.getOrDefault("topicKey", ""));
                if (!tk.isBlank()) topics.add(tk);
            }
        }
        return new ArrayList<>(topics);
    }

    private String buildTutorSystemPrompt(List<LearningMaterial> materials, List<String> weakTopics) {
        StringBuilder sb = new StringBuilder();
        sb.append("You are FEC AI English Tutor (24/7 assistant for FPTU English Club). ");
        sb.append("Answer clearly in Vietnamese mixed with English examples. Keep explanations structured, encouraging, and actionable. ");
        if (!weakTopics.isEmpty()) {
            sb.append("Student's current weak topics from quizzes: ").append(String.join(", ", weakTopics)).append(". ");
        }
        sb.append("Available club learning materials you can reference: ");
        for (LearningMaterial m : materials) {
            sb.append("[").append(m.getTitle()).append(" -> /material/").append(m.getId()).append("]; ");
        }
        return sb.toString();
    }

    @SuppressWarnings("unchecked")
    private String callExternalLlmIfConfigured(String systemPrompt, String userPrompt) {
        // 1. Try Gemini API if GEMINI_API_KEY is provided
        if (geminiApiKey != null && !geminiApiKey.isBlank()) {
            try {
                RestClient client = RestClient.create();
                String url = "https://generativelanguage.googleapis.com/v1beta/models/"
                        + geminiModel + ":generateContent?key=" + geminiApiKey;
                Map<String, Object> body = Map.of(
                        "contents", List.of(
                                Map.of("role", "user", "parts", List.of(
                                        Map.of("text", systemPrompt + "\n\n---\n\n" + userPrompt)
                                ))
                        )
                );
                Map<String, Object> resp = client.post()
                        .uri(url)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(body)
                        .retrieve()
                        .body(Map.class);
                if (resp != null && resp.get("candidates") instanceof List<?> candidates && !candidates.isEmpty()) {
                    Map<String, Object> first = (Map<String, Object>) candidates.get(0);
                    Map<String, Object> content = (Map<String, Object>) first.get("content");
                    List<Map<String, Object>> parts = (List<Map<String, Object>>) content.get("parts");
                    if (parts != null && !parts.isEmpty()) {
                        return String.valueOf(parts.get(0).get("text"));
                    }
                }
            } catch (Exception ex) {
                log.warn("Gemini API call failed, falling back: {}", ex.getMessage());
            }
        }

        // 2. Try OpenAI API if OPENAI_API_KEY is provided
        if (openaiApiKey != null && !openaiApiKey.isBlank()) {
            try {
                RestClient client = RestClient.create();
                Map<String, Object> body = Map.of(
                        "model", openaiModel,
                        "messages", List.of(
                                Map.of("role", "system", "content", systemPrompt),
                                Map.of("role", "user", "content", userPrompt)
                        )
                );
                Map<String, Object> resp = client.post()
                        .uri("https://api.openai.com/v1/chat/completions")
                        .header("Authorization", "Bearer " + openaiApiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(body)
                        .retrieve()
                        .body(Map.class);
                if (resp != null && resp.get("choices") instanceof List<?> choices && !choices.isEmpty()) {
                    Map<String, Object> first = (Map<String, Object>) choices.get(0);
                    Map<String, Object> message = (Map<String, Object>) first.get("message");
                    return String.valueOf(message.get("content"));
                }
            } catch (Exception ex) {
                log.warn("OpenAI API call failed, falling back: {}", ex.getMessage());
            }
        }
        return null;
    }

    private String generateSmartTutorFallback(
            String userMessage,
            List<Map<String, Object>> deepLinks,
            List<String> weakTopics
    ) {
        String lower = userMessage.toLowerCase();
        StringBuilder sb = new StringBuilder();

        if (lower.contains("thì") || lower.contains("tense") || lower.contains("present perfect") || lower.contains("past simple")) {
            sb.append("Chào bạn! Về **Các thì trong tiếng Anh (Tenses)**, điểm dễ nhầm nhất là giữa **Past Simple** và **Present Perfect**:\n\n")
                    .append("- **Past Simple (`S + V2/ed`)**: Hành động đã kết thúc hoàn toàn tại mốc thời gian xác định trong quá khứ (*yesterday, in 2024, last week*).\n")
                    .append("  - *Ví dụ:* \"I **joined** FEC's IELTS workshop last Sunday.\"\n")
                    .append("- **Present Perfect (`S + have/has + V3`)**: Hành động bắt đầu trong quá khứ và còn liên hệ đến hiện tại (*since, for, already, yet, ever*).\n")
                    .append("  - *Ví dụ:* \"I **have improved** my speaking skills since joining FEC.\"\n");
        } else if (lower.contains("ielts") || lower.contains("speaking") || lower.contains("part 2")) {
            sb.append("Để chinh phục **IELTS Speaking Band 7.0+**, FEC khuyên bạn áp dụng công thức **P.E.E.L**:\n\n")
                    .append("1. **P - Point**: Trả lời trực diện câu hỏi bằng 1 câu chủ đề rõ ràng.\n")
                    .append("2. **E - Explain**: Giải thích lý do (*The main reason is that...*).\n")
                    .append("3. **E - Example**: Đưa ví dụ thực tế cá nhân hoặc tại FPTU.\n")
                    .append("4. **L - Link**: Tóm lại cảm nhận hoặc liên hệ tương lai.\n\n")
                    .append("Mẹo nhỏ: Thay *\"I think\"* bằng *\"From my perspective\"* hoặc *\"I'm inclined to believe that\"* để tăng điểm Lexical Resource!");
        } else if (lower.contains("it") || lower.contains("phỏng vấn") || lower.contains("interview") || lower.contains("cv")) {
            sb.append("Khi **phỏng vấn kỹ thuật bằng tiếng Anh (Tech Interview)**, hãy dùng khung **STAR** (Situation – Task – Action – Result):\n\n")
                    .append("- *\"In my recent FPTU capstone project, we faced high traffic during event registration (Situation). I was responsible for preventing overbooking (Task). I implemented Pessimistic Locking in PostgreSQL with Spring Boot transactions (Action), which eliminated race conditions completely (Result).\"*\n");
        } else if (lower.contains("sửa") || lower.contains("correct") || lower.contains("check") || lower.contains("viết")) {
            Map<String, Object> review = reviewWriting("Chat correction", userMessage);
            sb.append(review.get("feedback"));
        } else {
            sb.append("Chào bạn! Mình là **FEC AI English Tutor** (hoạt động 24/7).\n\n")
                    .append("Mình đã ghi nhận câu hỏi: *\"").append(userMessage).append("\"*.\n")
                    .append("Bạn có thể hỏi mình bất cứ điều gì về:\n")
                    .append("- Phân biệt ngữ pháp (12 thì, câu điều kiện, giới từ, mệnh đề quan hệ)\n")
                    .append("- Chữa bài viết IELTS Writing / Email / CV tiếng Anh\n")
                    .append("- Gợi ý từ vựng học thuật (AWL) & cấu trúc trả lời IELTS Speaking\n");
        }

        if (!weakTopics.isEmpty()) {
            sb.append("\n\n**Phân tích tiến độ cá nhân:** Dựa trên lịch sử làm bài Quiz gần đây, bạn nên ưu tiên củng cố: **")
                    .append(String.join(", ", weakTopics.stream().map(this::humanizeTopic).toList()))
                    .append("**.");
        }

        if (!deepLinks.isEmpty()) {
            sb.append("\n\nMình đã đính kèm trực tiếp **liên kết tài liệu ôn tập FEC** phù hợp ngay bên dưới để bạn bấm vào học bù ngay!");
        }
        return sb.toString();
    }

    public String humanizeTopic(String topicKey) {
        if (topicKey == null) return "Tiếng Anh tổng quát";
        return switch (topicKey.toLowerCase()) {
            case "tenses" -> "12 Thì Tiếng Anh";
            case "common_mistakes" -> "50 Lỗi Ngữ Pháp & Giới Từ Thường Gặp";
            case "academic_vocab" -> "Từ Vựng Học Thuật (AWL)";
            case "it_english" -> "Tiếng Anh Chuyên Ngành CNTT";
            case "ielts_speaking" -> "IELTS Speaking Band 7.5+";
            case "esc_speaking" -> "Giao Tiếp & Thảo Luận ESC";
            default -> topicKey;
        };
    }

    private String toJsonSafe(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            return "[]";
        }
    }

    private List<Map<String, Object>> parseJsonList(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }
}
