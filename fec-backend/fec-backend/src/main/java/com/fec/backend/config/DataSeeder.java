package com.fec.backend.config;

import com.fec.backend.model.ClubActivity;
import com.fec.backend.model.Role;
import com.fec.backend.model.SystemSetting;
import com.fec.backend.model.User;
import com.fec.backend.repository.ClubActivityRepository;
import com.fec.backend.repository.RoleRepository;
import com.fec.backend.repository.SystemSettingRepository;
import com.fec.backend.repository.UserRepository;
import com.fec.backend.service.RecruitmentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@Slf4j
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private static final String KEY_ACTIVITIES_SEEDED = "activities_seeded";

    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final SystemSettingRepository settingRepository;
    private final ClubActivityRepository activityRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) {
        seedRoles();
        User admin = seedCoreAccounts();
        seedSettings(admin);
        seedDefaultActivities(admin);
        log.info("FEC DataSeeder initialized roles, core accounts (Admin & Member), recruitment settings, and default activities.");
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

    private User seedCoreAccounts() {
        int restoredCore = userRepository.ensureCoreAdminActive("admin@fec.fpt.edu.vn");
        int unlockedAdmins = userRepository.unlockAllAdmins();
        if (restoredCore > 0 || unlockedAdmins > 0) {
            log.info("FEC DataSeeder restored/unlocked ADMIN accounts (restoredCore={}, unlockedAdmins={}).",
                    restoredCore, unlockedAdmins);
        }

        User admin = userRepository.findLightByEmailIgnoreCase("admin@fec.fpt.edu.vn").orElseGet(() ->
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

        if (userRepository.findLightByEmailIgnoreCase("member@fec.fpt.edu.vn").isEmpty()) {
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

    private void seedDefaultActivities(User admin) {
        if (settingRepository.existsById(KEY_ACTIVITIES_SEEDED) || activityRepository.count() > 0) {
            return;
        }
        List<ClubActivity> defaults = List.of(
                ClubActivity.builder()
                        .slug("esc")
                        .category("regular")
                        .icon("esc")
                        .title("Weekly English Speaking Club (ESC)")
                        .tagline("Phá vỡ rào cản, tự tin phát biểu")
                        .schedule("Thứ 4 & Thứ 7 hàng tuần (18:30 - 20:30)")
                        .location("Beta Building / Outdoor Plaza - FPTU Hòa Lạc")
                        .description("Không gian sinh hoạt thường niên dành cho mọi sinh viên FPTU muốn rèn luyện phản xạ giao tiếp tiếng Anh trong môi trường 100% English-only, thân thiện và không phán xét.")
                        .highlights(String.join("\n",
                                "Thảo luận theo chủ đề phong phú (Tech, Life, Trends, Career)",
                                "Chia nhóm nhỏ tương tác cùng các Facilitator nhiệt huyết",
                                "Mini game khuấy động không khí đầu giờ"))
                        .displayOrder(1)
                        .active(true)
                        .build(),
                ClubActivity.builder()
                        .slug("workshop")
                        .category("academic")
                        .icon("workshop")
                        .title("Academic Workshops & Masterclasses")
                        .tagline("Học hỏi từ các mentor và diễn giả hàng đầu")
                        .schedule("2 lần / tháng vào Chủ Nhật")
                        .location("Hội trường Beta / Zoom Webinar")
                        .description("Chuỗi hội thảo học thuật chuyên sâu với sự tham gia của các diễn giả khách mời, giảng viên và cựu thành viên đạt IELTS 8.0+ / TOEIC 950+.")
                        .highlights(String.join("\n",
                                "Chiến thuật chinh phục IELTS Speaking & Writing",
                                "Kỹ năng thuyết trình & Public Speaking chuyên nghiệp",
                                "Cách viết CV & trả lời phỏng vấn tiếng Anh với nhà tuyển dụng"))
                        .displayOrder(2)
                        .active(true)
                        .build(),
                ClubActivity.builder()
                        .slug("debate")
                        .category("academic")
                        .icon("debate")
                        .title("FEC Debate & Tư Duy Phản Biện")
                        .tagline("Sắc bén luận điểm, làm chủ thuyết phục")
                        .schedule("Thứ 6 cách tuần (19:00 - 21:00)")
                        .location("Phòng Seminar - Thư viện FPTU")
                        .description("Môi trường rèn luyện tranh biện theo luật quốc tế (AP/BP), giúp thành viên trau dồi tư duy phản biện, cấu trúc luận điểm logic và phong thái tranh biện tự tin.")
                        .highlights(String.join("\n",
                                "Mô phỏng tranh biện chuyên nghiệp theo format Nghị viện",
                                "Phản xạ phản hồi luận điểm đối phương trong 1 phút",
                                "Nhận feedback trực tiếp từ ban chuyên môn"))
                        .displayOrder(3)
                        .active(true)
                        .build(),
                ClubActivity.builder()
                        .slug("bonding")
                        .category("social")
                        .icon("bonding")
                        .title("English Board Games & Đêm Nhạc Acoustic")
                        .tagline("Vui chơi, ca hát, kết nối bạn bè")
                        .schedule("Cuối mỗi tháng")
                        .location("FPTU Campfire / Không gian Cà phê Sinh viên")
                        .description("Vừa chơi vừa học! Kết hợp giữa các bộ Board Game tiếng Anh kinh điển (Codenames, Taboo, Dixit, Werewolf) và đêm nhạc giao lưu acoustic ấm cúng.")
                        .highlights(String.join("\n",
                                "Nâng cao vốn từ vựng tự nhiên qua các trò chơi giải trí",
                                "Gắn kết thành viên và mở rộng vòng tròn quan hệ bạn bè",
                                "Đêm nhạc tiếng Anh ngẫu hứng cùng guitar & cajon"))
                        .displayOrder(4)
                        .active(true)
                        .build(),
                ClubActivity.builder()
                        .slug("contest")
                        .category("contest")
                        .icon("contest")
                        .title("Cuộc Thi Hùng Biện Tiếng Anh Thường Niên FEC")
                        .tagline("Đấu trường học thuật lớn nhất tại FPTU")
                        .schedule("Kỳ Fall hàng năm")
                        .location("Hội trường lớn Gamma - FPTU Hòa Lạc")
                        .description("Cuộc thi Hùng biện tiếng Anh quy mô toàn trường quy tụ hàng trăm thí sinh tài năng, giải thưởng hấp dẫn và cơ hội nhận học bổng từ các nhà tài trợ.")
                        .highlights(String.join("\n",
                                "Sân chơi học thuật lớn nhất trong năm của FEC",
                                "Hội đồng ban giám khảo là giảng viên uy tín và chuyên gia",
                                "Cơ hội tỏa sáng và nhận chứng chỉ thành tích xuất sắc"))
                        .displayOrder(5)
                        .active(true)
                        .build(),
                ClubActivity.builder()
                        .slug("community")
                        .category("social")
                        .icon("community")
                        .title("Campus English Tour & Giao Lưu Văn Hóa")
                        .tagline("Chào đón bạn bè quốc tế đến với FPTU")
                        .schedule("Theo đợt sinh viên quốc tế đến FPTU")
                        .location("Campus FPTU Hòa Lạc")
                        .description("Đồng hành cùng phòng Hợp tác Quốc tế đón tiếp và dẫn tour giới thiệu nét đẹp văn hóa Việt Nam, trường FPTU cho các đoàn sinh viên trao đổi từ khắp nơi trên thế giới.")
                        .highlights(String.join("\n",
                                "Giao lưu đa văn hóa với bạn bè quốc tế (Nhật Bản, Hàn Quốc, Pháp...)",
                                "Rèn luyện kỹ năng hướng dẫn viên và giao tiếp thực chiến",
                                "Mở rộng vốn sống và trải nghiệm toàn cầu"))
                        .displayOrder(6)
                        .active(true)
                        .build()
        );
        activityRepository.saveAll(defaults);
        String updatedBy = admin != null ? admin.getEmail() : "admin@fec.fpt.edu.vn";
        settingRepository.save(SystemSetting.builder()
                .settingKey(KEY_ACTIVITIES_SEEDED)
                .settingValue("true")
                .updatedBy(updatedBy)
                .build());
    }
}
