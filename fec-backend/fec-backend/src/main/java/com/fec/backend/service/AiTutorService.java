package com.fec.backend.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fec.backend.model.*;
import com.fec.backend.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.*;
import java.util.regex.Pattern;

@Service
@Slf4j
@RequiredArgsConstructor
public class AiTutorService {

    private static final RestClient LLM_REST_CLIENT = buildLlmRestClient();

    private static RestClient buildLlmRestClient() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(15));
        return RestClient.builder().requestFactory(factory).build();
    }

    private final LearningMaterialRepository materialRepository;
    private final QuizAttemptRepository quizAttemptRepository;
    private final EventTicketRepository ticketRepository;
    private final CertificateRepository certificateRepository;
    private final AiChatMessageRepository chatMessageRepository;
    private final ObjectMapper objectMapper;

    @Value("${ai.gemini.api-key:}")
    private String geminiApiKey;

    @Value("${ai.gemini.model:gemini-3.5-flash-lite}")
    private String geminiModel;

    private volatile List<String> cachedDiscoveredGeminiModels = List.of();
    private volatile long cachedDiscoveredAtMs = 0L;
    private static final long MODEL_DISCOVERY_CACHE_MS = 30L * 60L * 1000L;
    private static final List<String> DEFAULT_GEMINI_FALLBACK_MODELS = List.of(
            "gemini-3.5-flash-lite",
            "gemini-3.8-flash",
            "gemini-2.5-flash-lite"
    );

    @Value("${ai.openai.api-key:}")
    private String openaiApiKey;

    @Value("${ai.openai.model:gpt-4o-mini}")
    private String openaiModel;

    /**
     * 24/7 English Tutor Chat with automatic Knowledge-Gap & Material Deep-Link injection.
     */
    public Map<String, Object> chatWithTutor(User user, String userMessage) {
        List<LearningMaterial> allMaterials = materialRepository.findAllMetadataOrderByCreatedAtDesc();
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
     * Gemini-powered AI Navigation Assistant for guiding users to FEC pages.
     */
    @SuppressWarnings("unchecked")
    public Map<String, Object> navigateWithGemini(
            String userMessage,
            String locale,
            String userRole,
            String currentPath,
            boolean recruitmentOpen
    ) {
        String lang = "en".equalsIgnoreCase(locale) ? "en" : "vi";
        String role = userRole == null ? "GUEST" : userRole.toUpperCase();
        boolean isStaff = "ADMIN".equals(role) || "ORGANIZER".equals(role);
        boolean isClubMember = isStaff || "MEMBER".equals(role);
        boolean isLoggedIn = !"GUEST".equals(role) && !role.isBlank();

        List<Map<String, String>> allowedRoutes = buildAllowedNavigationRoutes(lang, role, isClubMember, isStaff, isLoggedIn, recruitmentOpen);
        Map<String, Map<String, String>> routeLookup = new LinkedHashMap<>();
        for (Map<String, String> r : allowedRoutes) {
            routeLookup.put(r.get("path"), r);
        }

        if (geminiApiKey != null && !geminiApiKey.isBlank()) {
            try {
                String systemPrompt = buildNavigatorSystemPrompt(lang, role, currentPath, isClubMember, recruitmentOpen, allowedRoutes);
                String rawJson = callGeminiJson(systemPrompt, userMessage);
                if (rawJson != null && !rawJson.isBlank()) {
                    String cleaned = stripJsonCodeFences(rawJson);
                    Map<String, Object> parsed = objectMapper.readValue(cleaned, new TypeReference<>() {});

                    String reply = parsed.get("reply") != null ? String.valueOf(parsed.get("reply")).trim() : "";
                    boolean autoNavigate = Boolean.TRUE.equals(parsed.get("autoNavigate"));
                    String targetPath = parsed.get("targetPath") != null ? String.valueOf(parsed.get("targetPath")).trim() : null;
                    if (targetPath == null || !routeLookup.containsKey(targetPath)) {
                        targetPath = null;
                        autoNavigate = false;
                    }

                    List<Map<String, String>> validSuggestions = new ArrayList<>();
                    Set<String> seenPaths = new HashSet<>();
                    if (parsed.get("suggestions") instanceof List<?> rawList) {
                        for (Object item : rawList) {
                            if (item instanceof Map<?, ?> m) {
                                String p = m.get("path") != null ? String.valueOf(m.get("path")).trim() : "";
                                if (routeLookup.containsKey(p) && seenPaths.add(p)) {
                                    Map<String, String> meta = routeLookup.get(p);
                                    Map<String, String> s = new LinkedHashMap<>();
                                    s.put("path", p);
                                    s.put("label", m.get("label") != null && !String.valueOf(m.get("label")).isBlank()
                                            ? String.valueOf(m.get("label")).trim()
                                            : meta.get("label"));
                                    s.put("description", m.get("description") != null && !String.valueOf(m.get("description")).isBlank()
                                            ? String.valueOf(m.get("description")).trim()
                                            : meta.get("description"));
                                    validSuggestions.add(s);
                                }
                            }
                        }
                    }
                    if (targetPath != null && seenPaths.add(targetPath)) {
                        Map<String, String> meta = routeLookup.get(targetPath);
                        validSuggestions.add(0, Map.of(
                                "path", targetPath,
                                "label", meta.get("label"),
                                "description", meta.get("description")
                        ));
                    }

                    if (!reply.isBlank()) {
                        Map<String, Object> out = new LinkedHashMap<>();
                        out.put("reply", reply);
                        out.put("autoNavigate", autoNavigate);
                        out.put("targetPath", targetPath);
                        out.put("suggestions", validSuggestions);
                        out.put("provider", "GEMINI");
                        return out;
                    }
                }
            } catch (Exception ex) {
                log.warn("Gemini navigator call failed, falling back: {}", ex.getMessage());
            }
        }

        return buildNavigatorFallback(userMessage, lang, isClubMember, isStaff, isLoggedIn, recruitmentOpen, routeLookup);
    }

    private List<Map<String, String>> buildAllowedNavigationRoutes(
            String lang,
            String role,
            boolean isClubMember,
            boolean isStaff,
            boolean isLoggedIn,
            boolean recruitmentOpen
    ) {
        boolean vi = "vi".equals(lang);
        List<Map<String, String>> routes = new ArrayList<>();
        routes.add(Map.of("path", "/", "label", vi ? "Trang chủ" : "Home",
                "description", vi ? "Trang giới thiệu tổng quan Câu lạc bộ Tiếng Anh FEC" : "FEC homepage overview & highlights"));
        routes.add(Map.of("path", "/event", "label", vi ? "Sự kiện & Workshop" : "Events & Workshops",
                "description", vi ? "Xem lịch sự kiện, workshop và đăng ký nhận vé QR" : "Browse workshops and register for QR event tickets"));
        routes.add(Map.of("path", "/activity", "label", vi ? "Hoạt động CLB" : "Club Activities",
                "description", vi ? "Lịch sinh hoạt ESC, Debate, Board Game và Speaking Zone" : "Weekly ESC, Debate, Board Game & Speaking Zone schedules"));
        routes.add(Map.of("path", "/material", "label", vi ? "Tài liệu học tập" : "Learning Materials",
                "description", vi ? "Kho tài liệu ngữ pháp, từ vựng học thuật, IELTS, IT English" : "Grammar, Academic Vocabulary, IELTS & IT English resources"));
        routes.add(Map.of("path", "/practice", "label", vi ? "Luyện tập Quiz" : "Quiz Practice",
                "description", vi ? "Làm bài trắc nghiệm & luyện viết chấm điểm tự động" : "Take English quizzes and essay practice tests"));
        routes.add(Map.of("path", "/tutor", "label", vi ? "Gia sư AI 24/7" : "24/7 AI English Tutor",
                "description", vi ? "Hỏi đáp ngữ pháp, luyện nói và chữa bài viết tiếng Anh" : "Chat with AI English Tutor and review IELTS essays"));
        routes.add(Map.of("path", "/verify", "label", vi ? "Tra cứu chứng chỉ" : "Verify Certificate",
                "description", vi ? "Xác thực mã chứng chỉ tham dự sự kiện FEC" : "Verify FEC event participation certificate codes"));
        routes.add(Map.of("path", "/about", "label", vi ? "Về chúng tôi" : "About FEC",
                "description", vi ? "Câu chuyện FEC, giá trị cốt lõi và 4 ban chuyên trách" : "FEC story, core values and 4 club departments"));
        if (isLoggedIn) {
            routes.add(Map.of("path", "/dashboard", "label", vi ? "Tiến độ & Hồ sơ cá nhân" : "My Dashboard & Profile",
                    "description", vi ? "Xem điểm quiz, vé QR sự kiện, chứng chỉ và chỉnh sửa avatar" : "View quiz progress, QR tickets, certificates and profile"));
        } else {
            routes.add(Map.of("path", "/login", "label", vi ? "Đăng nhập" : "Log In",
                    "description", vi ? "Đăng nhập vào tài khoản thành viên hoặc quản trị FEC" : "Log in to your FEC account"));
            routes.add(Map.of("path", "/register", "label", vi ? "Đăng ký tài khoản" : "Sign Up",
                    "description", vi ? "Tạo tài khoản mới để tham gia sự kiện và làm quiz" : "Create a new account to join events and quizzes"));
        }
        if (!isClubMember && recruitmentOpen) {
            routes.add(Map.of("path", "/apply", "label", vi ? "Ứng tuyển thành viên" : "Apply to Join FEC",
                    "description", vi ? "Điền đơn đăng ký trở thành thành viên chính thức của FEC" : "Submit your application to become an FEC member"));
        }
        if (isStaff) {
            routes.add(Map.of("path", "/admin", "label", vi ? "Trang Quản trị (Admin)" : "Admin Console",
                    "description", vi ? "Quản lý thành viên, đơn tuyển quân, sự kiện, check-in QR và chứng chỉ" : "Manage members, recruitment, events, QR check-in & certificates"));
        }
        if ("ADMIN".equals(role)) {
            routes.add(Map.of("path", "/admin/permissions", "label", vi ? "Phân quyền hệ thống" : "Role Permissions",
                    "description", vi ? "Phân quyền vai trò ADMIN, ORGANIZER, MEMBER" : "Manage user roles and system permissions"));
        }
        return routes;
    }

    private String buildNavigatorSystemPrompt(
            String lang,
            String role,
            String currentPath,
            boolean isClubMember,
            boolean recruitmentOpen,
            List<Map<String, String>> allowedRoutes
    ) {
        StringBuilder sb = new StringBuilder();
        sb.append("You are FEC AI Navigation Assistant for FPTU English Club (FEC) website.\n");
        sb.append("Reply concisely and warmly in ").append("en".equals(lang) ? "English" : "Vietnamese").append(".\n");
        sb.append("User context: role=").append(role)
                .append(", isClubMember=").append(isClubMember)
                .append(", recruitmentOpen=").append(recruitmentOpen)
                .append(", currentPath=").append(currentPath).append(".\n");
        sb.append("Allowed pages you may navigate to (ONLY use paths from this exact list):\n");
        for (Map<String, String> r : allowedRoutes) {
            sb.append("- ").append(r.get("path")).append(" | ").append(r.get("label")).append(": ").append(r.get("description")).append("\n");
        }
        sb.append("Rules:\n");
        sb.append("1. If the user clearly wants to go to a specific page (e.g., 'mở trang sự kiện', 'đưa tôi đến tài liệu', 'muốn làm quiz', 'xem chứng chỉ', 'vào admin'), set autoNavigate=true and targetPath to that exact path.\n");
        sb.append("2. If the user asks a general question or wants recommendations, set autoNavigate=false and include 1-3 relevant pages in suggestions.\n");
        sb.append("3. If the user asks for /apply but isClubMember=true, explain politely they are already an official member and suggest /dashboard or /event instead.\n");
        sb.append("4. If the user asks for /admin but role is not ADMIN/ORGANIZER, explain politely that page is restricted to club staff.\n");
        sb.append("Return ONLY valid JSON with this exact shape:\n");
        sb.append("{\"reply\":\"string\",\"autoNavigate\":boolean,\"targetPath\":\"string or null\",\"suggestions\":[{\"path\":\"string\",\"label\":\"string\",\"description\":\"string\"}]}");
        return sb.toString();
    }

    private List<String> buildGeminiCandidateModels() {
        LinkedHashSet<String> models = new LinkedHashSet<>();
        if (geminiModel != null && !geminiModel.isBlank()) {
            models.add(geminiModel.trim());
        }
        models.addAll(DEFAULT_GEMINI_FALLBACK_MODELS);
        return new ArrayList<>(models);
    }

    @SuppressWarnings("unchecked")
    private List<String> discoverAvailableGeminiModels() {
        long now = System.currentTimeMillis();
        if (!cachedDiscoveredGeminiModels.isEmpty() && (now - cachedDiscoveredAtMs) < MODEL_DISCOVERY_CACHE_MS) {
            return cachedDiscoveredGeminiModels;
        }
        if (geminiApiKey == null || geminiApiKey.isBlank()) {
            return List.of();
        }
        try {
            String url = "https://generativelanguage.googleapis.com/v1beta/models?key=" + geminiApiKey;
            Map<String, Object> resp = LLM_REST_CLIENT.get()
                    .uri(url)
                    .retrieve()
                    .body(Map.class);
            if (resp == null || !(resp.get("models") instanceof List<?> rawModels)) {
                return List.of();
            }
            List<String> flashCandidates = new ArrayList<>();
            List<String> otherCandidates = new ArrayList<>();
            for (Object item : rawModels) {
                if (!(item instanceof Map<?, ?> m)) continue;
                Object nameObj = m.get("name");
                Object methodsObj = m.get("supportedGenerationMethods");
                if (nameObj == null || !(methodsObj instanceof List<?> methods)) continue;
                boolean supportsGenerate = methods.stream().anyMatch(x -> "generateContent".equals(String.valueOf(x)));
                if (!supportsGenerate) continue;

                String modelId = String.valueOf(nameObj).replaceFirst("^models/", "").trim();
                String lower = modelId.toLowerCase(Locale.ROOT);
                if (!lower.startsWith("gemini-")) continue;
                if (lower.contains("embedding") || lower.contains("imagen") || lower.contains("veo")
                        || lower.contains("tts") || lower.contains("audio") || lower.contains("robotics")
                        || lower.contains("computer-use")) {
                    continue;
                }
                if (lower.contains("flash")) {
                    flashCandidates.add(modelId);
                } else {
                    otherCandidates.add(modelId);
                }
            }
            flashCandidates.sort(Comparator.reverseOrder());
            otherCandidates.sort(Comparator.reverseOrder());
            List<String> merged = new ArrayList<>(flashCandidates);
            merged.addAll(otherCandidates);
            if (!merged.isEmpty()) {
                cachedDiscoveredGeminiModels = List.copyOf(merged.subList(0, Math.min(merged.size(), 6)));
                cachedDiscoveredAtMs = now;
                log.info("Auto-discovered available Gemini models: {}", cachedDiscoveredGeminiModels);
            }
            return cachedDiscoveredGeminiModels;
        } catch (Exception ex) {
            log.warn("Gemini model auto-discovery failed: {}", ex.getMessage());
            return List.of();
        }
    }

    @SuppressWarnings("unchecked")
    private String extractTextFromGeminiResponse(Map<String, Object> resp) {
        if (resp == null || !(resp.get("candidates") instanceof List<?> candidates) || candidates.isEmpty()) {
            return null;
        }
        Map<String, Object> first = (Map<String, Object>) candidates.get(0);
        if (!(first.get("content") instanceof Map<?, ?> content)) {
            return null;
        }
        if (!(content.get("parts") instanceof List<?> parts) || parts.isEmpty()) {
            return null;
        }
        String fallbackText = null;
        for (Object pObj : parts) {
            if (!(pObj instanceof Map<?, ?> p)) continue;
            Object textObj = p.get("text");
            if (textObj == null) continue;
            String text = String.valueOf(textObj);
            if (text.isBlank()) continue;
            boolean isThought = Boolean.TRUE.equals(p.get("thought"));
            if (!isThought) {
                return text;
            }
            if (fallbackText == null) {
                fallbackText = text;
            }
        }
        return fallbackText;
    }

    @SuppressWarnings("unchecked")
    private String callGeminiJson(String systemPrompt, String userPrompt) {
        List<String> tried = new ArrayList<>();
        List<String> primaryModels = buildGeminiCandidateModels();
        String result = tryGeminiJsonModels(primaryModels, tried, systemPrompt, userPrompt);
        if (result != null) {
            return result;
        }
        List<String> discovered = discoverAvailableGeminiModels().stream()
                .filter(m -> !tried.contains(m))
                .toList();
        if (!discovered.isEmpty()) {
            return tryGeminiJsonModels(discovered, tried, systemPrompt, userPrompt);
        }
        return null;
    }

    @SuppressWarnings("unchecked")
    private String tryGeminiJsonModels(
            List<String> models,
            List<String> tried,
            String systemPrompt,
            String userPrompt
    ) {
        RestClient client = LLM_REST_CLIENT;
        for (String model : models) {
            tried.add(model);
            try {
                String url = "https://generativelanguage.googleapis.com/v1beta/models/"
                        + model + ":generateContent?key=" + geminiApiKey;
                Map<String, Object> body = Map.of(
                        "systemInstruction", Map.of(
                                "parts", List.of(Map.of("text", systemPrompt))
                        ),
                        "contents", List.of(
                                Map.of("role", "user", "parts", List.of(Map.of("text", userPrompt)))
                        ),
                        "generationConfig", Map.of(
                                "temperature", 0.2,
                                "responseMimeType", "application/json"
                        )
                );
                Map<String, Object> resp = client.post()
                        .uri(url)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(body)
                        .retrieve()
                        .body(Map.class);
                String text = extractTextFromGeminiResponse(resp);
                if (text != null && !text.isBlank()) {
                    return text;
                }
            } catch (Exception ex) {
                log.warn("Gemini JSON call failed on model {}: {}", model, ex.getMessage());
            }
        }
        return null;
    }

    private String stripJsonCodeFences(String raw) {
        String s = raw.trim();
        if (s.startsWith("```")) {
            s = s.replaceFirst("^```(?:json)?\\s*", "");
            s = s.replaceFirst("\\s*```$", "");
        }
        return s.trim();
    }

    private Map<String, Object> buildNavigatorFallback(
            String message,
            String lang,
            boolean isClubMember,
            boolean isStaff,
            boolean isLoggedIn,
            boolean recruitmentOpen,
            Map<String, Map<String, String>> routeLookup
    ) {
        boolean vi = "vi".equals(lang);
        String lower = message.toLowerCase();
        String target = null;
        String reply = null;

        if (lower.contains("admin") || lower.contains("quản trị") || lower.contains("điểm danh") || lower.contains("check-in") || lower.contains("duyệt đơn")) {
            if (isStaff && routeLookup.containsKey("/admin")) {
                target = "/admin";
                reply = vi ? "Mình đang đưa bạn tới Trang Quản trị (Admin Console) để quản lý CLB và check-in QR." : "Taking you to the Admin Console now.";
            } else {
                reply = vi ? "Trang Quản trị chỉ dành cho Ban Chủ nhiệm (ADMIN) và Ban Tổ chức (ORGANIZER). Bạn có thể xem Sự kiện hoặc Hồ sơ cá nhân nhé!"
                        : "The Admin Console is restricted to Club Admins and Organizers.";
            }
        } else if (lower.contains("phân quyền") || lower.contains("permission")) {
            if (routeLookup.containsKey("/admin/permissions")) {
                target = "/admin/permissions";
                reply = vi ? "Đang chuyển bạn đến trang Phân quyền hệ thống." : "Navigating to Role Permissions.";
            }
        } else if (lower.contains("ứng tuyển") || lower.contains("tuyển thành viên") || lower.contains("gia nhập") || lower.contains("apply")) {
            if (isClubMember) {
                target = isStaff ? "/admin" : "/dashboard";
                reply = vi ? "Bạn đã là thành viên chính thức của FEC rồi nên không cần nộp đơn ứng tuyển nữa! Mình gợi ý bạn mở Bảng điều khiển cá nhân nhé."
                        : "You are already an official FEC member! Opening your dashboard instead.";
            } else if (recruitmentOpen && routeLookup.containsKey("/apply")) {
                target = "/apply";
                reply = vi ? "Cổng tuyển quân FEC đang mở! Mình đang đưa bạn đến trang Ứng tuyển thành viên." : "Recruitment is open! Taking you to the Apply page.";
            } else {
                target = "/event";
                reply = vi ? "Hiện đợt tuyển thành viên đang tạm đóng. Bạn có thể tham gia các Sự kiện công khai của FEC nhé!"
                        : "Member recruitment is currently closed. You can check out upcoming FEC events!";
            }
        } else if (lower.contains("sự kiện") || lower.contains("workshop") || lower.contains("event") || lower.contains("vé")) {
            target = "/event";
            reply = vi ? "Mình đang đưa bạn tới trang Sự kiện & Workshop của FEC để xem lịch và đăng ký vé QR." : "Taking you to FEC Events & Workshops.";
        } else if (lower.contains("hoạt động") || lower.contains("activity") || lower.contains("esc") || lower.contains("debate") || lower.contains("board game")) {
            target = "/activity";
            reply = vi ? "Đang chuyển đến trang Hoạt động CLB (ESC, Debate, Speaking Zone)." : "Navigating to Club Activities.";
        } else if (lower.contains("tài liệu") || lower.contains("material") || lower.contains("ngữ pháp") || lower.contains("từ vựng") || lower.contains("ielts")) {
            target = "/material";
            reply = vi ? "Mình đang mở Kho Tài liệu học tập FEC cho bạn." : "Opening FEC Learning Materials.";
        } else if (lower.contains("quiz") || lower.contains("luyện tập") || lower.contains("bài test") || lower.contains("practice") || lower.contains("trắc nghiệm")) {
            target = "/practice";
            reply = vi ? "Đang đưa bạn đến trang Luyện tập Quiz & Chấm điểm tự động." : "Taking you to Quiz Practice.";
        } else if (lower.contains("gia sư") || lower.contains("tutor") || lower.contains("chữa bài") || lower.contains("writing") || lower.contains("học tiếng anh")) {
            target = "/tutor";
            reply = vi ? "Mình đang mở trang Gia sư AI 24/7 để hỗ trợ bạn học tiếng Anh và sửa bài viết." : "Opening the 24/7 AI English Tutor.";
        } else if (lower.contains("chứng chỉ") || lower.contains("certificate") || lower.contains("verify") || lower.contains("tra cứu")) {
            target = "/verify";
            reply = vi ? "Đang chuyển đến trang Tra cứu & Xác thực chứng chỉ FEC." : "Navigating to Certificate Verification.";
        } else if (lower.contains("về chúng tôi") || lower.contains("giới thiệu") || lower.contains("about") || lower.contains("4 ban") || lower.contains("ban chuyên")) {
            target = "/about";
            reply = vi ? "Đang mở trang Về FEC — giới thiệu câu chuyện và 4 ban chuyên trách." : "Opening the About FEC page.";
        } else if (lower.contains("tiến độ") || lower.contains("hồ sơ") || lower.contains("dashboard") || lower.contains("avatar") || lower.contains("điểm")) {
            if (isLoggedIn && routeLookup.containsKey("/dashboard")) {
                target = "/dashboard";
                reply = vi ? "Mình đang mở Bảng tiến độ & Hồ sơ cá nhân của bạn." : "Opening your personal Dashboard.";
            } else {
                target = "/login";
                reply = vi ? "Bạn cần đăng nhập để xem tiến độ cá nhân. Mình đang chuyển đến trang Đăng nhập nhé." : "Please log in to view your dashboard.";
            }
        } else if (lower.contains("đăng nhập") || lower.contains("login")) {
            target = isLoggedIn ? "/dashboard" : "/login";
            reply = isLoggedIn
                    ? (vi ? "Bạn đã đăng nhập rồi! Mình đưa bạn về trang Tiến độ cá nhân nhé." : "You are already logged in! Taking you to your dashboard.")
                    : (vi ? "Đang chuyển đến trang Đăng nhập." : "Taking you to Log In.");
        } else if (lower.contains("đăng ký") || lower.contains("register") || lower.contains("sign up")) {
            target = isLoggedIn ? "/dashboard" : "/register";
            reply = isLoggedIn
                    ? (vi ? "Bạn đã có tài khoản và đang đăng nhập rồi!" : "You are already signed in!")
                    : (vi ? "Đang chuyển đến trang Đăng ký tài khoản." : "Taking you to Sign Up.");
        } else if (lower.contains("trang chủ") || lower.contains("home")) {
            target = "/";
            reply = vi ? "Đang đưa bạn về Trang chủ FEC." : "Taking you back to the Home page.";
        }

        List<Map<String, String>> suggestions = new ArrayList<>();
        if (target != null && routeLookup.containsKey(target)) {
            suggestions.add(routeLookup.get(target));
        } else {
            if (reply == null) {
                reply = vi
                        ? "Mình là Trợ lý điều hướng AI của FEC! Bạn muốn đi tới trang nào? Hãy chọn nhanh bên dưới hoặc nhắn cho mình biết nhu cầu của bạn nhé."
                        : "I'm the FEC AI Navigation Assistant! Where would you like to go? Pick a quick destination below or tell me what you need.";
            }
            for (String p : List.of("/event", "/material", "/practice", "/tutor")) {
                if (routeLookup.containsKey(p)) {
                    suggestions.add(routeLookup.get(p));
                }
            }
            if (isStaff && routeLookup.containsKey("/admin")) {
                suggestions.add(0, routeLookup.get("/admin"));
            } else if (isLoggedIn && routeLookup.containsKey("/dashboard")) {
                suggestions.add(0, routeLookup.get("/dashboard"));
            } else if (!isClubMember && recruitmentOpen && routeLookup.containsKey("/apply")) {
                suggestions.add(0, routeLookup.get("/apply"));
            }
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("reply", reply);
        out.put("autoNavigate", target != null);
        out.put("targetPath", target);
        out.put("suggestions", suggestions);
        out.put("provider", "BUILTIN_FALLBACK");
        out.put("fallbackReason", (geminiApiKey != null && !geminiApiKey.isBlank()) ? "API_ERROR" : "MISSING_KEY");
        return out;
    }

    /**
     * AI Writing & Essay Corrector (used both by /api/ai/review-writing and Essay Quiz auto-feedback).
     */
    public Map<String, Object> reviewWriting(String prompt, String essayText) {
        String text = essayText != null ? essayText.trim() : "";
        List<LearningMaterial> allMaterials = materialRepository.findAllMetadataOrderByCreatedAtDesc();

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
        List<LearningMaterial> allMaterials = materialRepository.findAllMetadataOrderByCreatedAtDesc();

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
        // 1. Try Gemini API if GEMINI_API_KEY is provided (with automatic fallback & model discovery)
        if (geminiApiKey != null && !geminiApiKey.isBlank()) {
            List<String> tried = new ArrayList<>();
            String reply = tryGeminiTextModels(buildGeminiCandidateModels(), tried, systemPrompt, userPrompt);
            if (reply != null) {
                return reply;
            }
            List<String> discovered = discoverAvailableGeminiModels().stream()
                    .filter(m -> !tried.contains(m))
                    .toList();
            if (!discovered.isEmpty()) {
                reply = tryGeminiTextModels(discovered, tried, systemPrompt, userPrompt);
                if (reply != null) {
                    return reply;
                }
            }
        }

        // 2. Try OpenAI API if OPENAI_API_KEY is provided
        if (openaiApiKey != null && !openaiApiKey.isBlank()) {
            try {
                RestClient client = LLM_REST_CLIENT;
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

    @SuppressWarnings("unchecked")
    private String tryGeminiTextModels(
            List<String> models,
            List<String> tried,
            String systemPrompt,
            String userPrompt
    ) {
        RestClient client = LLM_REST_CLIENT;
        for (String model : models) {
            tried.add(model);
            try {
                String url = "https://generativelanguage.googleapis.com/v1beta/models/"
                        + model + ":generateContent?key=" + geminiApiKey;
                Map<String, Object> body = Map.of(
                        "systemInstruction", Map.of(
                                "parts", List.of(Map.of("text", systemPrompt))
                        ),
                        "contents", List.of(
                                Map.of("role", "user", "parts", List.of(Map.of("text", userPrompt)))
                        )
                );
                Map<String, Object> resp = client.post()
                        .uri(url)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(body)
                        .retrieve()
                        .body(Map.class);
                String text = extractTextFromGeminiResponse(resp);
                if (text != null && !text.isBlank()) {
                    return text;
                }
            } catch (Exception ex) {
                log.warn("Gemini API call failed on model {}: {}", model, ex.getMessage());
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
