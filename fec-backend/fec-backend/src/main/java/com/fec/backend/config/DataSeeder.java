package com.fec.backend.config;

import com.fec.backend.model.*;
import com.fec.backend.repository.*;
import com.fec.backend.service.CheckinCertificateService;
import com.fec.backend.service.RecruitmentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Component
@Slf4j
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final SystemSettingRepository settingRepository;
    private final ClubApplicationRepository applicationRepository;
    private final EventRepository eventRepository;
    private final EventTicketRepository ticketRepository;
    private final LearningMaterialRepository materialRepository;
    private final QuizRepository quizRepository;
    private final CheckinCertificateService checkinCertificateService;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) {
        seedRoles();
        User admin = seedUsers();
        seedSettings(admin);
        seedApplications();
        seedMaterials();
        seedQuizzes();
        seedEventsAndDemoCertificate();
        log.info("FEC DataSeeder completed successfully.");
    }

    private void seedRoles() {
        if (roleRepository.count() >= 5) return;
        List<String[]> roles = List.of(
                new String[]{"ADMIN", "Ban Chủ nhiệm & Quản trị hệ thống FEC"},
                new String[]{"ORGANIZER", "Ban Tổ chức sự kiện & Check-in QR"},
                new String[]{"MEMBER", "Thành viên chính thức FPTU English Club"},
                new String[]{"GUEST", "Tài khoản khách tự đăng ký"},
                new String[]{"PENDING", "Ứng viên đang chờ duyệt"}
        );
        for (String[] r : roles) {
            if (roleRepository.findByRoleName(r[0]).isEmpty()) {
                roleRepository.save(Role.builder().roleName(r[0]).description(r[1]).build());
            }
        }
    }

    private User seedUsers() {
        if (userRepository.count() >= 3) {
            return userRepository.findLightByEmailIgnoreCase("admin@fec.fpt.edu.vn").orElse(null);
        }
        User admin = userRepository.findByEmailIgnoreCase("admin@fec.fpt.edu.vn").orElseGet(() ->
                userRepository.save(User.builder()
                        .fullName("Nguyễn Minh Quân (FEC Admin)")
                        .username("fec_admin")
                        .email("admin@fec.fpt.edu.vn")
                        .password(passwordEncoder.encode("Admin@123"))
                        .studentId("HE170001")
                        .phone("0912345678")
                        .department("ACADEMIC")
                        .role("ADMIN")
                        .state(true)
                        .build())
        );

        if (userRepository.findByEmailIgnoreCase("organizer@fec.fpt.edu.vn").isEmpty()) {
            userRepository.save(User.builder()
                    .fullName("Trần Thu Hà (BTC Sự kiện)")
                    .username("fec_organizer")
                    .email("organizer@fec.fpt.edu.vn")
                    .password(passwordEncoder.encode("Organizer@123"))
                    .studentId("HE180012")
                    .phone("0987654321")
                    .department("CONTENT")
                    .role("ORGANIZER")
                    .state(true)
                    .build());
        }

        if (userRepository.findByEmailIgnoreCase("member@fec.fpt.edu.vn").isEmpty()) {
            userRepository.save(User.builder()
                    .fullName("Lê Hoàng Nam")
                    .username("fec_member")
                    .email("member@fec.fpt.edu.vn")
                    .password(passwordEncoder.encode("Member@123"))
                    .studentId("HE181234")
                    .phone("0901222333")
                    .department("ACADEMIC")
                    .role("MEMBER")
                    .state(true)
                    .build());
        }

        return admin;
    }

    private void seedSettings(User admin) {
        if (settingRepository.count() >= 3) return;
        String updatedBy = admin != null ? admin.getEmail() : "admin@fec.fpt.edu.vn";
        if (!settingRepository.existsById(RecruitmentService.KEY_RECRUITMENT_OPEN)) {
            settingRepository.save(SystemSetting.builder()
                    .settingKey(RecruitmentService.KEY_RECRUITMENT_OPEN)
                    .settingValue("true")
                    .updatedBy(updatedBy)
                    .build());
        }
        if (!settingRepository.existsById(RecruitmentService.KEY_RECRUITMENT_TITLE)) {
            settingRepository.save(SystemSetting.builder()
                    .settingKey(RecruitmentService.KEY_RECRUITMENT_TITLE)
                    .settingValue("Mùa Tuyển Quân FEC Gen 2026")
                    .updatedBy(updatedBy)
                    .build());
        }
        if (!settingRepository.existsById(RecruitmentService.KEY_RECRUITMENT_DEADLINE)) {
            settingRepository.save(SystemSetting.builder()
                    .settingKey(RecruitmentService.KEY_RECRUITMENT_DEADLINE)
                    .settingValue("31/12/2026")
                    .updatedBy(updatedBy)
                    .build());
        }
    }

    private void seedApplications() {
        if (applicationRepository.count() > 0) return;

        applicationRepository.save(ClubApplication.builder()
                .fullName("Phạm Ngọc Anh")
                .studentId("HE190245")
                .email("anhpn.he190245@fpt.edu.vn")
                .phone("0934567890")
                .major("se")
                .department("academic")
                .englishLevel("advanced")
                .cvUrl("https://drive.google.com/file/d/fec-demo-cv-ngocanh")
                .introduction("Mình đạt IELTS 7.5 và rất muốn đóng góp vào Ban Chuyên môn FEC để biên soạn giáo trình ESC và hỗ trợ các bạn sinh viên K19/K20 luyện Speaking.")
                .status("PENDING")
                .build());

        applicationRepository.save(ClubApplication.builder()
                .fullName("Đỗ Gia Huy")
                .studentId("HE191088")
                .email("huydg.he191088@fpt.edu.vn")
                .phone("0977112233")
                .major("mc")
                .department("pr")
                .englishLevel("intermediate")
                .cvUrl("https://behance.net/fec-demo-giahuy")
                .introduction("Mình yêu thích thiết kế đồ họa, quay dựng video recap sự kiện và mong muốn cải thiện khả năng giao tiếp tiếng Anh trong môi trường năng động của FEC.")
                .status("PENDING")
                .build());
    }

    private void seedMaterials() {
        if (materialRepository.count() > 0) return;

        materialRepository.save(LearningMaterial.builder()
                .title("12 Thì Trong Tiếng Anh & Bảng Công Thức Tóm Tắt Cheat Sheet")
                .description("Bảng tóm tắt hệ thống 12 thì trong tiếng Anh kèm sơ đồ thời gian, dấu hiệu nhận biết và bài tập áp dụng thực tế.")
                .category("grammar")
                .department("ACADEMIC")
                .format("PDF")
                .level("Mọi trình độ")
                .fileSize("2.4 MB")
                .tags("Tenses, Grammar, CheatSheet")
                .topicKey("tenses")
                .downloads(1420)
                .memberOnly(false)
                .contentMarkdown("""
                        # Hệ thống 12 Thì Trong Tiếng Anh (FEC Cheat Sheet)

                        ## 1. Phân biệt Past Simple vs. Present Perfect (Lỗi hay sai nhất)
                        - **Past Simple (`S + V2/ed`)**: Diễn tả hành động đã xảy ra và chấm dứt tại mốc thời gian xác định trong quá khứ (*yesterday, last week, in 2024, ago*).
                          - Ví dụ: *I attended the FEC Workshop yesterday.*
                        - **Present Perfect (`S + have/has + V3`)**: Hành động bắt đầu trong quá khứ và kéo dài đến hiện tại, hoặc trải nghiệm không nêu rõ thời gian (*since, for, already, yet, ever, never*).
                          - Ví dụ: *I have been a member of FEC since 2025.*

                        ## 2. Subject-Verb Agreement (Hòa hợp Chủ ngữ - Động từ)
                        - Chủ ngữ số ít (`he, she, it, everyone, each student`) đi với động từ thêm `-s/-es` hoặc `does/has/is`.
                        - `There is + danh từ số ít` / `There are + danh từ số nhiều` (KHÔNG dùng `There have`).

                        ## 3. Future Tenses
                        - **Will + V**: Quyết định ngay tại thời điểm nói, dự đoán không có căn cứ chắc chắn.
                        - **Be going to + V**: Kế hoạch đã dự định sẵn hoặc dự đoán có dấu hiệu rõ ràng.
                        """)
                .build());

        materialRepository.save(LearningMaterial.builder()
                .title("50 Lỗi Tiếng Anh Người Việt Hay Mắc Phải Nhất")
                .description("Tổng hợp 50 lỗi ngữ pháp và diễn đạt người Việt hay mắc phải (dịch word-by-word, dùng sai giới từ, thiếu mạo từ) và cách sửa.")
                .category("grammar")
                .department("ACADEMIC")
                .format("PDF")
                .level("Trung cấp")
                .fileSize("3.1 MB")
                .tags("Common Mistakes, Grammar, Prepositions")
                .topicKey("common_mistakes")
                .downloads(980)
                .memberOnly(false)
                .contentMarkdown("""
                        # Top Lỗi Giới Từ & Diễn Đạt Người Việt Hay Sai

                        1. **Discuss + O** (KHÔNG dùng *discuss about*):
                           - Sai: *We discussed about the project.*
                           - Đúng: *We discussed the project.*
                        2. **Depend on** (KHÔNG dùng *depend of*):
                           - Đúng: *Success depends on consistent practice.*
                        3. **Interested in / Good at / Married to**:
                           - Đúng: *She is interested in AI and good at public speaking.*
                        4. **Although ... , ...** (KHÔNG dùng cả *Although* và *but* trong cùng 1 câu):
                           - Sai: *Although it rained, but we still came to ESC.*
                           - Đúng: *Although it rained, we still came to ESC.*
                        5. **Mạo từ (a / an / the)**:
                           - Danh từ đếm được số ít bắt buộc có mạo từ hoặc từ hạn định (*a workshop, an English club, the university*).
                        """)
                .build());

        materialRepository.save(LearningMaterial.builder()
                .title("Academic Word List (AWL) - 570 Nhóm Từ Học Thuật Cốt Lõi")
                .description("Danh sách 570 nhóm từ vựng học thuật quan trọng nhất xuất hiện trong các bài đọc IELTS, TOEFL và tài liệu đại học FPT.")
                .category("vocab")
                .department("ACADEMIC")
                .format("PDF")
                .level("Trung cấp")
                .fileSize("4.5 MB")
                .tags("Academic Vocab, IELTS, AWL")
                .topicKey("academic_vocab")
                .downloads(2150)
                .memberOnly(false)
                .contentMarkdown("""
                        # Nâng cấp Từ Vựng Học Thuật (AWL Band 7.5+)

                        | Từ phổ thông (Band 5.5) | Từ học thuật (Band 7.5+) | Ví dụ chuẩn IELTS |
                        |---|---|---|
                        | very important | **pivotal / crucial / paramount** | English proficiency plays a pivotal role in global IT careers. |
                        | very big | **substantial / considerable** | The club achieved a substantial increase in active members. |
                        | a lot of | **numerous / a myriad of** | FPTU students participate in numerous international exchange programs. |
                        | solve a problem | **mitigate / address an issue** | Collaborative workshops help address communication anxiety. |
                        | show / prove | **demonstrate / illustrate** | Research demonstrates that daily speaking boosts fluency. |
                        """)
                .build());

        materialRepository.save(LearningMaterial.builder()
                .title("Cụm Từ Tiếng Anh Chuyên Ngành CNTT & Phỏng Vấn Kỹ Thuật")
                .description("Từ vựng và cụm từ chuyên ngành Công nghệ thông tin: Software development, Cloud computing, Database, Agile/Scrum và Tech Interview.")
                .category("vocab")
                .department("EXTERNAL")
                .format("PDF")
                .level("Mọi trình độ")
                .fileSize("1.8 MB")
                .tags("IT English, Tech Vocab, FPTU Special")
                .topicKey("it_english")
                .downloads(1870)
                .memberOnly(false)
                .contentMarkdown("""
                        # Tiếng Anh Chuyên Ngành CNTT & Phỏng Vấn Kỹ Thuật

                        ## 1. Hệ thống thuật ngữ Backend & Architecture
                        - **Concurrency Control / Pessimistic Locking**: Kiểm soát đồng thời nhằm ngăn chặn race condition & overbooking.
                        - **Idempotency**: Tính bất biến — gọi cùng một API check-in nhiều lần cho kết quả nhất quán mà không làm hỏng dữ liệu.
                        - **Scalability & Fault Tolerance**: Khả năng mở rộng và chịu lỗi của hệ thống.

                        ## 2. Công thức STAR cho phỏng vấn tiếng Anh
                        - **Situation**: Bối cảnh dự án/bài toán.
                        - **Task**: Vai trò và trách nhiệm cụ thể của bạn.
                        - **Action**: Giải pháp kỹ thuật bạn trực tiếp xây dựng.
                        - **Result**: Kết quả đo lường được (giảm 40% latency, 0 lỗi overbooking...).
                        """)
                .build());

        materialRepository.save(LearningMaterial.builder()
                .title("Tuyển Tập Bài Mẫu IELTS Speaking Band 7.5+ (Part 1, 2, 3)")
                .description("Bộ đề dự đoán Speaking mới nhất kèm bài mẫu chi tiết, phân tích từ vựng đắt giá và cấu trúc P.E.E.L từ cựu thành viên FEC.")
                .category("ielts")
                .department("CONTENT")
                .format("PDF")
                .level("Nâng cao")
                .fileSize("5.2 MB")
                .tags("IELTS Speaking, Model Answers, Band 7.5+")
                .topicKey("ielts_speaking")
                .downloads(3200)
                .memberOnly(false)
                .contentMarkdown("""
                        # Chiến Thuật IELTS Speaking Band 7.5+ (Phương pháp P.E.E.L)

                        - **P (Point)**: Trả lời thẳng câu hỏi trong 1 câu.
                        - **E (Explain)**: Giải thích lý do rõ ràng (*This is primarily because...*).
                        - **E (Example)**: Dẫn chứng trải nghiệm cá nhân tại FPTU / FEC.
                        - **L (Link)**: Kết nối lại luận điểm chính.

                        ## Idioms tự nhiên dùng được cho nhiều chủ đề
                        - *Break out of my comfort zone*: Bước ra khỏi vùng an toàn.
                        - *Practice makes perfect*: Có công mài sắt có ngày nên kim.
                        - *Hit it off immediately*: Nhanh chóng hòa hợp với ai đó.
                        """)
                .build());

        materialRepository.save(LearningMaterial.builder()
                .title("Slide Training Nội Bộ: Điều Phối Weekly ESC & Truyền Thông Sự Kiện")
                .description("Tài liệu training nội bộ dành cho Ban Nội dung & Ban Truyền thông FEC: Bộ Cue Cards ESC 2026 và checklist vận hành sự kiện.")
                .category("speaking")
                .department("MEDIA")
                .format("SLIDE")
                .level("Mọi trình độ")
                .fileSize("6.0 MB")
                .tags("Speaking Prompts, ESC Cards, Training")
                .topicKey("esc_speaking")
                .downloads(1250)
                .memberOnly(true)
                .contentMarkdown("""
                        # Tài Liệu Training Nội Bộ: Weekly ESC & Media Playbook

                        ## 1. Cấu trúc 1 buổi Weekly ESC (120 phút)
                        1. **Ice-breaker Game (15p)**: Warm-up năng lượng, phá băng thành viên mới.
                        2. **Vocabulary Spotlight (15p)**: 8–10 collocations theo chủ đề tuần.
                        3. **Group Discussion (60p)**: Chia nhóm 6–8 người cùng Facilitator.
                        4. **Mini Debate & Wrap-up (30p)**: Đại diện nhóm thuyết trình và nhận feedback phát âm.
                        """)
                .build());
    }

    private void seedQuizzes() {
        if (quizRepository.count() > 0) return;

        // Quiz 1: Grammar & Common Mistakes (MCQ)
        Quiz grammarQuiz = Quiz.builder()
                .title("FEC Grammar Diagnostic: Tenses & Common Mistakes")
                .description("Đề kiểm tra đánh giá nhanh các thì tiếng Anh, giới từ và những lỗi phổ biến nhất của sinh viên Việt Nam. Tự động chấm điểm & gợi ý tài liệu ôn tập bù đắp.")
                .category("grammar")
                .level("Trung cấp")
                .durationMinutes(10)
                .passingScore(70)
                .quizType("MCQ")
                .build();

        grammarQuiz.setQuestions(List.of(
                QuizQuestion.builder()
                        .quiz(grammarQuiz)
                        .questionType("MCQ")
                        .orderIndex(1)
                        .prompt("Choose the correct sentence regarding Past Simple vs. Present Perfect:")
                        .optionA("I have joined FPTU English Club last semester.")
                        .optionB("I joined FPTU English Club last semester.")
                        .optionC("I was join FPTU English Club last semester.")
                        .optionD("I am joining FPTU English Club last semester.")
                        .correctOption("B")
                        .explanation("'last semester' là mốc thời gian xác định trong quá khứ nên bắt buộc chia thì Quá khứ đơn (Past Simple: joined).")
                        .topicKey("tenses")
                        .build(),
                QuizQuestion.builder()
                        .quiz(grammarQuiz)
                        .questionType("MCQ")
                        .orderIndex(2)
                        .prompt("Which sentence uses the preposition correctly?")
                        .optionA("In today's ESC session, we will discuss about Artificial Intelligence.")
                        .optionB("In today's ESC session, we will discuss on Artificial Intelligence.")
                        .optionC("In today's ESC session, we will discuss Artificial Intelligence.")
                        .optionD("In today's ESC session, we will discuss for Artificial Intelligence.")
                        .correctOption("C")
                        .explanation("'discuss' là ngoại động từ, đi trực tiếp với tân ngữ (discuss + something), KHÔNG đi kèm giới từ 'about'.")
                        .topicKey("common_mistakes")
                        .build(),
                QuizQuestion.builder()
                        .quiz(grammarQuiz)
                        .questionType("MCQ")
                        .orderIndex(3)
                        .prompt("Your fluency in English largely depends ___ how consistently you practice speaking.")
                        .optionA("of")
                        .optionB("in")
                        .optionC("on")
                        .optionD("with")
                        .correctOption("C")
                        .explanation("Cấu trúc chuẩn là 'depend on' (phụ thuộc vào), không dùng 'depend of'.")
                        .topicKey("common_mistakes")
                        .build(),
                QuizQuestion.builder()
                        .quiz(grammarQuiz)
                        .questionType("MCQ")
                        .orderIndex(4)
                        .prompt("She ___ English since she entered FPT University in 2024.")
                        .optionA("improves")
                        .optionB("has improved")
                        .optionC("improved")
                        .optionD("is improving")
                        .correctOption("B")
                        .explanation("Dấu hiệu 'since + mốc quá khứ' dùng thì Hiện tại hoàn thành (has improved).")
                        .topicKey("tenses")
                        .build(),
                QuizQuestion.builder()
                        .quiz(grammarQuiz)
                        .questionType("MCQ")
                        .orderIndex(5)
                        .prompt("___ it rained heavily, more than 120 students still attended the FEC Workshop.")
                        .optionA("Although ... but")
                        .optionB("Although")
                        .optionC("Despite")
                        .optionD("Because of")
                        .correctOption("B")
                        .explanation("'Although' đi với một mệnh đề (S + V) và không bao giờ đi cùng 'but' trong cùng câu.")
                        .topicKey("common_mistakes")
                        .build()
        ));
        quizRepository.save(grammarQuiz);

        // Quiz 2: IELTS Vocabulary & Short Writing (MIXED: MCQ + ESSAY with AI feedback!)
        Quiz ieltsQuiz = Quiz.builder()
                .title("IELTS Academic Vocabulary & Mini Writing Practice")
                .description("Kết hợp trắc nghiệm từ vựng học thuật (AWL & IT English) và câu hỏi tự luận ngắn được AI English Coach chấm & phản hồi chi tiết ngay lập tức.")
                .category("ielts")
                .level("Nâng cao")
                .durationMinutes(15)
                .passingScore(65)
                .quizType("MIXED")
                .build();

        ieltsQuiz.setQuestions(List.of(
                QuizQuestion.builder()
                        .quiz(ieltsQuiz)
                        .questionType("MCQ")
                        .orderIndex(1)
                        .prompt("Select the most academic replacement for 'very important' in an IELTS essay:")
                        .optionA("super cool")
                        .optionB("pivotal")
                        .optionC("really big")
                        .optionD("nice enough")
                        .correctOption("B")
                        .explanation("'pivotal' (then chốt, tối quan trọng) là từ vựng học thuật Band 7.5+ thay thế hoàn hảo cho 'very important'.")
                        .topicKey("academic_vocab")
                        .build(),
                QuizQuestion.builder()
                        .quiz(ieltsQuiz)
                        .questionType("MCQ")
                        .orderIndex(2)
                        .prompt("In software engineering interviews, which term means an operation produces the same result even if called multiple times?")
                        .optionA("Idempotency")
                        .optionB("Polymorphism")
                        .optionC("Redundancy")
                        .optionD("Fragmentation")
                        .correctOption("A")
                        .explanation("Idempotency (tính bất biến) đảm bảo một API như QR Check-in dù bị gọi trùng nhiều lần vẫn an toàn và không tạo dữ liệu sai lệch.")
                        .topicKey("it_english")
                        .build(),
                QuizQuestion.builder()
                        .quiz(ieltsQuiz)
                        .questionType("MCQ")
                        .orderIndex(3)
                        .prompt("In IELTS Speaking Part 2, what does the P.E.E.L framework stand for?")
                        .optionA("Plan - Edit - Execute - Listen")
                        .optionB("Point - Explain - Example - Link")
                        .optionC("Practice - Evaluate - Expand - Learn")
                        .optionD("Pronounce - Emphasize - Express - Lead")
                        .correctOption("B")
                        .explanation("P.E.E.L = Point (Luận điểm) - Explain (Giải thích) - Example (Ví dụ) - Link (Kết nối).")
                        .topicKey("ielts_speaking")
                        .build(),
                QuizQuestion.builder()
                        .quiz(ieltsQuiz)
                        .questionType("ESSAY")
                        .orderIndex(4)
                        .prompt("Write a short paragraph (40–80 words) explaining why joining a university English club helps IT students succeed in their future careers.")
                        .explanation("Nên sử dụng cấu trúc P.E.E.L, ít nhất 2 từ vựng học thuật (pivotal, substantial, proficiency, collaborate) và kiểm tra kỹ thì + giới từ.")
                        .topicKey("academic_vocab")
                        .build()
        ));
        quizRepository.save(ieltsQuiz);
    }

    private void seedEventsAndDemoCertificate() {
        if (eventRepository.count() > 0) return;

        Event e1 = eventRepository.save(Event.builder()
                .title("Mastering IELTS Speaking: Từ E Ngại Đến Lưu Loát")
                .category("Workshop")
                .description("Chiến thuật mở rộng ý tưởng theo phương pháp P.E.E.L, cách xử lý Part 2 mượt mà và làm chủ ngữ điệu tự nhiên cùng diễn giả giàu kinh nghiệm.")
                .speaker("Thầy Alex Nguyễn (IELTS 8.5, Cựu khảo thí British Council)")
                .eventDate(LocalDate.of(2026, 12, 15))
                .timeRange("14:00 - 17:00")
                .location("Hội trường Beta, Campus FPTU Hòa Lạc")
                .maxCapacity(150)
                .registeredCount(1)
                .status("UPCOMING")
                .build());

        eventRepository.save(Event.builder()
                .title("FEC Campus English Amazing Race 2026")
                .category("Festival")
                .description("Đường đua giải đố bằng tiếng Anh kết hợp vượt chướng ngại vật thể lực và trí tuệ quanh campus FPTU Hòa Lạc. Hàng loạt phần thưởng hấp dẫn!")
                .speaker("Ban Nội Dung & Ban Truyền Thông FEC")
                .eventDate(LocalDate.of(2026, 12, 22))
                .timeRange("08:00 - 12:00")
                .location("Khuôn viên ngoài trời FPTU Hòa Lạc")
                .maxCapacity(120)
                .registeredCount(0)
                .status("UPCOMING")
                .build());

        eventRepository.save(Event.builder()
                .title("Tiếng Anh Cho Dân IT: Chinh Phục Phỏng Vấn Kỹ Thuật")
                .category("Talkshow")
                .description("Bí quyết tự tin trình bày dự án công nghệ, giải thích thuật toán bằng tiếng Anh và vượt qua vòng phỏng vấn hành vi với doanh nghiệp nước ngoài.")
                .speaker("Senior Tech Lead & HR Manager tại FPT Software")
                .eventDate(LocalDate.of(2026, 12, 28))
                .timeRange("19:00 - 21:00")
                .location("Online qua Zoom & Hội trường Gamma")
                .maxCapacity(200)
                .registeredCount(0)
                .status("UPCOMING")
                .build());

        Event pastEvent = eventRepository.save(Event.builder()
                .title("FEC Voice 2026: Truyền Cảm Hứng Thế Hệ Z")
                .category("Competition")
                .description("Chung kết cuộc thi Hùng biện tiếng Anh toàn trường với 10 thí sinh xuất sắc nhất tranh tài qua 3 vòng thi: Thuyết trình, Tranh biện và Đối kháng.")
                .speaker("Hội đồng Ban Giám Khảo Khoa Tiếng Anh FPTU")
                .eventDate(LocalDate.of(2026, 10, 20))
                .timeRange("18:00 - 21:00")
                .location("Hội trường lớn Gamma, FPTU Hòa Lạc")
                .maxCapacity(300)
                .registeredCount(1)
                .status("PAST")
                .build());

        // Seed 1 sample ticket for demo member on upcoming event & 1 checked-in ticket + real PDF certificate on past event
        userRepository.findByEmailIgnoreCase("member@fec.fpt.edu.vn").ifPresent(member -> {
            ticketRepository.save(EventTicket.builder()
                    .ticketCode(UUID.randomUUID().toString())
                    .event(e1)
                    .user(member)
                    .attendeeName(member.getFullName())
                    .attendeeEmail(member.getEmail())
                    .studentId(member.getStudentId())
                    .status("REGISTERED")
                    .build());

            EventTicket checkedInTicket = ticketRepository.save(EventTicket.builder()
                    .ticketCode(UUID.randomUUID().toString())
                    .event(pastEvent)
                    .user(member)
                    .attendeeName(member.getFullName())
                    .attendeeEmail(member.getEmail())
                    .studentId(member.getStudentId())
                    .status("CHECKED_IN")
                    .checkedInAt(LocalDateTime.now().minusDays(10))
                    .checkedInBy("admin@fec.fpt.edu.vn")
                    .build());

            checkinCertificateService.generateSingleCertificateForTicket(checkedInTicket);
        });
    }
}
