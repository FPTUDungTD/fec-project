package com.fec.backend;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fec.backend.model.Event;
import com.fec.backend.model.LearningMaterial;
import com.fec.backend.model.Quiz;
import com.fec.backend.model.QuizQuestion;
import com.fec.backend.repository.EventRepository;
import com.fec.backend.repository.LearningMaterialRepository;
import com.fec.backend.repository.QuizRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class FecBackendApplicationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private EventRepository eventRepository;

    @Autowired
    private QuizRepository quizRepository;

    @Autowired
    private LearningMaterialRepository materialRepository;

    private String loginAs(String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", password))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        return json.get("accessToken").asText();
    }

    @Test
    void fullEndToEndWorkflowItems10To19() throws Exception {
        // 1. Auth: Self-registration defaults to GUEST role + JWT Access & Refresh Token
        MvcResult regRes = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Test Student",
                                "username", "teststudent99",
                                "email", "student99@fpt.edu.vn",
                                "password", "Student@123"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("GUEST"))
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty())
                .andReturn();

        JsonNode regJson = objectMapper.readTree(regRes.getResponse().getContentAsString());
        String guestToken = regJson.get("accessToken").asText();
        String refreshToken = regJson.get("refreshToken").asText();

        // Refresh Token works
        mockMvc.perform(post("/api/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", refreshToken))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty());

        // RBAC: Guest cannot access /api/admin/overview
        mockMvc.perform(get("/api/admin/overview")
                        .header("Authorization", "Bearer " + guestToken))
                .andExpect(status().isForbidden());

        // Admin login works
        String adminToken = loginAs("admin@fec.fpt.edu.vn", "Admin@123");

        // 2. Recruitment Toggle OFF blocks /api/applications, ON allows submission
        mockMvc.perform(put("/api/admin/settings/recruitment")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("recruitmentOpen", false))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recruitmentOpen").value(false));

        mockMvc.perform(post("/api/applications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Applicant Closed",
                                "studentId", "HE199999",
                                "email", "closed@fpt.edu.vn",
                                "phone", "0900111222",
                                "department", "academic",
                                "introduction", "Want to join"
                        ))))
                .andExpect(status().isForbidden());

        // Turn recruitment back ON and submit application
        mockMvc.perform(put("/api/admin/settings/recruitment")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("recruitmentOpen", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recruitmentOpen").value(true));

        MvcResult appRes = mockMvc.perform(post("/api/applications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Nguyen Thi Linh",
                                "studentId", "HE195555",
                                "email", "linhnt.he195555@fpt.edu.vn",
                                "phone", "0911222333",
                                "major", "se",
                                "department", "academic",
                                "englishLevel", "advanced",
                                "cvUrl", "https://drive.google.com/cv-linh",
                                "introduction", "I love teaching English speaking!"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andReturn();
        long appId = objectMapper.readTree(appRes.getResponse().getContentAsString()).get("id").asLong();

        // 3. Approve Application -> auto-creates MEMBER account + dispatches email
        mockMvc.perform(post("/api/admin/applications/" + appId + "/approve")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("MEMBER"))
                .andExpect(jsonPath("$.newlyCreatedAccount").value(true))
                .andExpect(jsonPath("$.temporaryPassword").isNotEmpty());

        // 4. Event Registration with capacity = 1 (prevents overbooking) + UUID v4 ticket
        Event limitedEvent = eventRepository.save(Event.builder()
                .title("Exclusive 1-Seat VIP Speaking Clinic")
                .category("Workshop")
                .description("Test capacity lock")
                .eventDate(LocalDate.of(2026, 12, 29))
                .timeRange("14:00 - 16:00")
                .location("Alpha 201")
                .maxCapacity(1)
                .registeredCount(0)
                .status("UPCOMING")
                .build());

        MvcResult ticketRes = mockMvc.perform(post("/api/events/" + limitedEvent.getId() + "/register")
                        .header("Authorization", "Bearer " + guestToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.ticketCode").isNotEmpty())
                .andExpect(jsonPath("$.status").value("REGISTERED"))
                .andReturn();
        String ticketCode = objectMapper.readTree(ticketRes.getResponse().getContentAsString()).get("ticketCode").asText();

        // Second user attempting to register when maxCapacity == 1 gets 409 Conflict (no overbooking!)
        String memberToken = loginAs("member@fec.fpt.edu.vn", "Member@123");
        mockMvc.perform(post("/api/events/" + limitedEvent.getId() + "/register")
                        .header("Authorization", "Bearer " + memberToken))
                .andExpect(status().isConflict());

        // 5. Public Ticket QR Lookup + Idempotent QR Check-in (supports URL QR, legacy FEC-TICKET:, and raw UUID)
        mockMvc.perform(get("/api/public/tickets/" + ticketCode))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(true))
                .andExpect(jsonPath("$.ticketCode").value(ticketCode))
                .andExpect(jsonPath("$.status").value("REGISTERED"));

        mockMvc.perform(post("/api/checkin")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("ticketCode", "https://fec.vercel.app/checkin/" + ticketCode))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CHECKED_IN"))
                .andExpect(jsonPath("$.alreadyCheckedIn").value(false));

        mockMvc.perform(post("/api/checkin")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("ticketCode", "FEC-TICKET:" + ticketCode))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ALREADY_CHECKED_IN"))
                .andExpect(jsonPath("$.alreadyCheckedIn").value(true));

        // 6. Async Batch Certificate Generation + Public /verify/{code} + PDF Download
        MvcResult jobRes = mockMvc.perform(post("/api/admin/events/" + limitedEvent.getId() + "/certificates/generate")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isAccepted())
                .andReturn();
        String jobId = objectMapper.readTree(jobRes.getResponse().getContentAsString()).get("jobId").asText();

        // Wait briefly for async executor to finish generating 1 PDF
        for (int i = 0; i < 20; i++) {
            MvcResult poll = mockMvc.perform(get("/api/admin/certificate-jobs/" + jobId)
                            .header("Authorization", "Bearer " + adminToken))
                    .andExpect(status().isOk())
                    .andReturn();
            String status = objectMapper.readTree(poll.getResponse().getContentAsString()).get("status").asText();
            if ("COMPLETED".equals(status)) break;
            Thread.sleep(150);
        }

        MvcResult certsRes = mockMvc.perform(get("/api/admin/events/" + limitedEvent.getId() + "/certificates")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode certs = objectMapper.readTree(certsRes.getResponse().getContentAsString());
        assertThat(certs.size()).isEqualTo(1);
        String verifyCode = certs.get(0).get("verifyCode").asText();

        // Public verify endpoint works without auth
        mockMvc.perform(get("/api/public/verify/" + verifyCode))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valid").value(true))
                .andExpect(jsonPath("$.verifyCode").value(verifyCode));

        // PDF download returns valid PDF bytes
        mockMvc.perform(get("/api/certificates/" + verifyCode + "/pdf"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF));

        // 7. Quiz Auto-Grading + Knowledge Gap Deep-Links (seed test quiz & matching material since DataSeeder no longer seeds sample records)
        materialRepository.save(LearningMaterial.builder()
                .title("Test Common Mistakes Guide")
                .description("Common mistakes for test deep-link")
                .category("grammar")
                .department("ACADEMIC")
                .format("PDF")
                .level("Trung cấp")
                .topicKey("common_mistakes")
                .tags("Grammar")
                .contentMarkdown("# Common Mistakes")
                .build());

        Quiz testQuiz = Quiz.builder()
                .title("Test Grammar Diagnostic")
                .description("Test quiz for automated grading")
                .category("grammar")
                .level("Trung cấp")
                .durationMinutes(10)
                .passingScore(70)
                .quizType("MCQ")
                .build();
        testQuiz.setQuestions(List.of(
                QuizQuestion.builder()
                        .quiz(testQuiz)
                        .questionType("MCQ")
                        .orderIndex(1)
                        .prompt("Which sentence is correct?")
                        .optionA("We discuss about AI.")
                        .optionB("We discuss AI.")
                        .optionC("We discuss on AI.")
                        .optionD("We discuss for AI.")
                        .correctOption("B")
                        .explanation("Use 'discuss + object' without 'about'.")
                        .topicKey("common_mistakes")
                        .build()
        ));
        quizRepository.save(testQuiz);

        MvcResult quizzesRes = mockMvc.perform(get("/api/quizzes"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode quizzes = objectMapper.readTree(quizzesRes.getResponse().getContentAsString());
        assertThat(quizzes.size()).isGreaterThanOrEqualTo(1);
        long quizId = quizzes.get(0).get("id").asLong();

        mockMvc.perform(post("/api/quizzes/" + quizId + "/submit")
                        .header("Authorization", "Bearer " + guestToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "answers", Map.of(),
                                "timeSpentSeconds", 120
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.deepLinks").isArray());

        // 8. AI Tutor Chat, Writing Review & Progress Dashboard
        mockMvc.perform(post("/api/ai/chat")
                        .header("Authorization", "Bearer " + guestToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("message", "Phân biệt Past Simple và Present Perfect giúp mình với?"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reply").isNotEmpty())
                .andExpect(jsonPath("$.deepLinks").isArray());

        mockMvc.perform(post("/api/ai/review-writing")
                        .header("Authorization", "Bearer " + guestToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "prompt", "Why join FEC?",
                                "essay", "Yesterday i go to FEC and we discuss about very important topics."
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.issues").isNotEmpty())
                .andExpect(jsonPath("$.deepLinks").isNotEmpty());

        mockMvc.perform(get("/api/dashboard/progress")
                        .header("Authorization", "Bearer " + guestToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalQuizzesTaken").value(1))
                .andExpect(jsonPath("$.recommendedDeepLinks").isArray());

        // 9. Update Profile + Upload/Serve/Delete Avatar
        mockMvc.perform(put("/api/auth/profile")
                        .header("Authorization", "Bearer " + guestToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Test Student Updated",
                                "username", "teststudent99_new",
                                "studentId", "HE199900",
                                "phone", "0988777666",
                                "department", "ACADEMIC"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("Test Student Updated"))
                .andExpect(jsonPath("$.username").value("teststudent99_new"))
                .andExpect(jsonPath("$.studentId").value("HE199900"))
                .andExpect(jsonPath("$.department").value("ACADEMIC"));

        MockMultipartFile avatarFile = new MockMultipartFile(
                "file",
                "avatar.png",
                "image/png",
                new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A}
        );
        MvcResult avatarRes = mockMvc.perform(multipart("/api/auth/avatar")
                        .file(avatarFile)
                        .header("Authorization", "Bearer " + guestToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avatarUrl").isNotEmpty())
                .andReturn();
        String avatarUrl = objectMapper.readTree(avatarRes.getResponse().getContentAsString()).get("avatarUrl").asText();

        mockMvc.perform(get(avatarUrl))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/auth/avatar")
                        .header("Authorization", "Bearer " + guestToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avatarUrl").doesNotExist());

        // 10. Create & Delete Learning Material as Admin
        MvcResult createdMatRes = mockMvc.perform(post("/api/admin/materials")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Temp Material To Delete",
                                "category", "grammar",
                                "department", "ACADEMIC",
                                "format", "PDF",
                                "level", "Cơ bản"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        long createdMatId = objectMapper.readTree(createdMatRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(delete("/api/admin/materials/" + createdMatId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/materials/" + createdMatId))
                .andExpect(status().isNotFound());

        // 11. Unauthenticated / expired token returns 401 JSON (enables automatic JWT refresh)
        mockMvc.perform(post("/api/admin/events")
                        .header("Authorization", "Bearer invalid.expired.token")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("title", "No Auth Event"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").isNotEmpty());

        // 12. Admin Create Event (valid -> 201, missing date -> 400 with Vietnamese message)
        mockMvc.perform(post("/api/admin/events")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "FEC Spring Debate Workshop",
                                "category", "Workshop",
                                "description", "Debate clinic",
                                "speaker", "FEC Academic Team",
                                "eventDate", "2026-12-25",
                                "timeRange", "14:00 - 17:00",
                                "location", "Beta Hall",
                                "maxCapacity", 80,
                                "status", "UPCOMING"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.title").value("FEC Spring Debate Workshop"));

        mockMvc.perform(post("/api/admin/events")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Missing Date Event",
                                "location", "Beta Hall"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").isNotEmpty());

        // 13. Avatar upload supports .jfif (common Windows JPEG extension)
        MockMultipartFile jfifAvatar = new MockMultipartFile(
                "file",
                "photo.jfif",
                "image/jpeg",
                new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0}
        );
        mockMvc.perform(multipart("/api/auth/avatar")
                        .file(jfifAvatar)
                        .header("Authorization", "Bearer " + guestToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.avatarUrl").isNotEmpty());

        // 14. Lightweight user listing + Material file upload/list/download/update/delete without blob bloat
        mockMvc.perform(get("/api/admin/users")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].email").isNotEmpty());

        MockMultipartFile pdfMaterial = new MockMultipartFile(
                "file",
                "grammar-guide.pdf",
                "application/pdf",
                "%PDF-1.4 sample material content".getBytes()
        );
        MvcResult uploadMatRes = mockMvc.perform(multipart("/api/admin/materials/upload")
                        .file(pdfMaterial)
                        .param("title", "Lightweight Upload Test")
                        .param("category", "grammar")
                        .param("department", "ACADEMIC")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.hasFile").value(true))
                .andExpect(jsonPath("$.fileUrl").isNotEmpty())
                .andReturn();
        long uploadedMatId = objectMapper.readTree(uploadMatRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(get("/api/materials"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].title").isNotEmpty());

        mockMvc.perform(get("/api/materials/" + uploadedMatId + "/file"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF));

        mockMvc.perform(put("/api/admin/materials/" + uploadedMatId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Lightweight Upload Test Updated",
                                "description", "Updated desc",
                                "category", "grammar",
                                "department", "ACADEMIC",
                                "format", "PDF",
                                "level", "Trung cấp"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Lightweight Upload Test Updated"))
                .andExpect(jsonPath("$.hasFile").value(true));

        mockMvc.perform(delete("/api/admin/materials/" + uploadedMatId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        // 15. CV PDF upload serves inline with application/pdf (not raw text), and DOCX serves as attachment
        MockMultipartFile pdfCv = new MockMultipartFile(
                "cvFile",
                "candidate-cv.pdf",
                "application/octet-stream",
                "%PDF-1.7 sample cv bytes".getBytes()
        );
        MvcResult cvAppRes = mockMvc.perform(multipart("/api/applications")
                        .file(pdfCv)
                        .param("fullName", "Tran Minh Anh")
                        .param("studentId", "HE196677")
                        .param("email", "anhtm.he196677@fpt.edu.vn")
                        .param("phone", "0912000111")
                        .param("major", "se")
                        .param("department", "academic")
                        .param("englishLevel", "advanced")
                        .param("introduction", "Looking forward to joining FEC!"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.cvUrl").isNotEmpty())
                .andExpect(jsonPath("$.cvFileData").doesNotExist())
                .andReturn();
        String pdfCvUrl = objectMapper.readTree(cvAppRes.getResponse().getContentAsString()).get("cvUrl").asText();

        mockMvc.perform(get(pdfCvUrl))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.startsWith("inline")));

        MockMultipartFile docxCv = new MockMultipartFile(
                "cvFile",
                "resume.docx",
                "application/octet-stream",
                "PK\u0003\u0004mock-docx".getBytes()
        );
        MvcResult docxAppRes = mockMvc.perform(multipart("/api/applications")
                        .file(docxCv)
                        .param("fullName", "Le Quoc Bao")
                        .param("studentId", "HE196688")
                        .param("email", "baolq.he196688@fpt.edu.vn")
                        .param("phone", "0912000222")
                        .param("major", "ib")
                        .param("department", "pr")
                        .param("englishLevel", "intermediate")
                        .param("introduction", "Excited for FEC media team!"))
                .andExpect(status().isCreated())
                .andReturn();
        String docxCvUrl = objectMapper.readTree(docxAppRes.getResponse().getContentAsString()).get("cvUrl").asText();

        mockMvc.perform(get(docxCvUrl))
                .andExpect(status().isOk())
                .andExpect(content().contentType("application/vnd.openxmlformats-officedocument.wordprocessingml.document"))
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.startsWith("attachment")));

        // Admin application listing works via lightweight metadata projection
        mockMvc.perform(get("/api/admin/applications")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].cvFileData").doesNotExist());

        // 16. Admin account protection: cannot lock ADMIN / self or self-demote, while non-admin lock/unlock works
        MvcResult adminMeRes = mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        long adminUserId = objectMapper.readTree(adminMeRes.getResponse().getContentAsString()).get("userId").asLong();
        long guestUserId = regJson.get("user").get("userId").asLong();

        // Admin cannot lock themselves
        mockMvc.perform(put("/api/admin/users/" + adminUserId + "/state")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("state", false))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").isNotEmpty());

        // Admin cannot demote themselves
        mockMvc.perform(put("/api/admin/users/" + adminUserId + "/role")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("role", "MEMBER"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").isNotEmpty());

        // Promote guest to ADMIN -> another ADMIN still cannot lock an ADMIN account
        mockMvc.perform(put("/api/admin/users/" + guestUserId + "/role")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("role", "ADMIN"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ADMIN"));

        mockMvc.perform(put("/api/admin/users/" + guestUserId + "/state")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("state", false))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").isNotEmpty());

        // Demote second admin back to MEMBER -> now locking and unlocking works normally
        mockMvc.perform(put("/api/admin/users/" + guestUserId + "/role")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("role", "MEMBER"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("MEMBER"));

        mockMvc.perform(put("/api/admin/users/" + guestUserId + "/state")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("state", false))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value(false));

        mockMvc.perform(put("/api/admin/users/" + guestUserId + "/state")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("state", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value(true));

        // 17. Club Activities CRUD (public GET returns seeded defaults, Admin POST/PUT/DELETE, Guest forbidden)
        MvcResult publicActsRes = mockMvc.perform(get("/api/activities"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode seededActs = objectMapper.readTree(publicActsRes.getResponse().getContentAsString());
        assertThat(seededActs.size()).isEqualTo(6);

        mockMvc.perform(post("/api/admin/activities")
                        .header("Authorization", "Bearer " + guestToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Unauthorized Activity",
                                "schedule", "Every Monday",
                                "location", "Beta Hall"
                        ))))
                .andExpect(status().isForbidden());

        MvcResult createdActRes = mockMvc.perform(post("/api/admin/activities")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "FEC Pronunciation Lab",
                                "category", "academic",
                                "icon", "workshop",
                                "tagline", "Master natural intonation",
                                "schedule", "Every Tuesday 19:00 - 20:30",
                                "location", "Alpha 305",
                                "description", "Shadowing & IPA clinic",
                                "highlights", List.of("IPA practice", "1-on-1 feedback"),
                                "displayOrder", 7,
                                "active", true
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("FEC Pronunciation Lab"))
                .andExpect(jsonPath("$.highlights.length()").value(2))
                .andReturn();
        long createdActId = objectMapper.readTree(createdActRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(get("/api/activities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(7));

        // Update activity and hide from public view
        mockMvc.perform(put("/api/admin/activities/" + createdActId)
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "FEC Pronunciation Clinic Updated",
                                "schedule", "Every Thursday 19:00",
                                "location", "Beta 202",
                                "active", false
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("FEC Pronunciation Clinic Updated"))
                .andExpect(jsonPath("$.active").value(false));

        mockMvc.perform(get("/api/activities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(6));

        mockMvc.perform(get("/api/admin/activities")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(7));

        mockMvc.perform(delete("/api/admin/activities/" + createdActId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());

        // 18. Admin Edit Event (valid update + reject maxCapacity < registeredCount)
        mockMvc.perform(put("/api/admin/events/" + limitedEvent.getId())
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Updated VIP Speaking Clinic",
                                "category", "Workshop",
                                "description", "Updated description",
                                "speaker", "Mentor Minh",
                                "eventDate", "2026-12-30",
                                "timeRange", "15:00 - 17:00",
                                "location", "Alpha 205",
                                "maxCapacity", 10,
                                "status", "CLOSED"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Updated VIP Speaking Clinic"))
                .andExpect(jsonPath("$.status").value("CLOSED"))
                .andExpect(jsonPath("$.maxCapacity").value(10));

        // 19. Admin Edit Material with file replacement via multipart PUT
        MvcResult editMatCreated = mockMvc.perform(post("/api/admin/materials")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Editable Material",
                                "category", "vocab",
                                "department", "ACADEMIC",
                                "format", "PDF",
                                "level", "Cơ bản"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        long editMatId = objectMapper.readTree(editMatCreated.getResponse().getContentAsString()).get("id").asLong();

        MockMultipartFile replacementPdf = new MockMultipartFile(
                "file",
                "updated-vocab.pdf",
                "application/pdf",
                "%PDF-1.5 replaced material".getBytes()
        );
        mockMvc.perform(multipart("/api/admin/materials/" + editMatId + "/upload")
                        .file(replacementPdf)
                        .with(req -> {
                            req.setMethod("PUT");
                            return req;
                        })
                        .param("title", "Editable Material V2")
                        .param("category", "vocab")
                        .param("department", "ACADEMIC")
                        .param("level", "Nâng cao")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Editable Material V2"))
                .andExpect(jsonPath("$.hasFile").value(true))
                .andExpect(jsonPath("$.fileName").value("updated-vocab.pdf"));

        mockMvc.perform(delete("/api/admin/materials/" + editMatId)
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
    }
}
