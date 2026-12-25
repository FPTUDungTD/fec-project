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
                        .slug("training-class")
                        .category("academic")
                        .icon("training")
                        .title("Training Class")
                        .tagline("Phát triển kỹ năng Tiếng Anh & phản xạ giao tiếp trong môi trường cởi mở")
                        .schedule("Định kỳ theo lộ trình CLB")
                        .location("FPT University")
                        .description("Giúp các thành viên trong CLB có cơ hội phát triển kỹ năng về Tiếng Anh, tạo môi trường học tập thoải mái cởi mở để các thành viên tự tin giao tiếp bằng Tiếng Anh. Nâng cao phản xạ ngôn ngữ và khả năng sử dụng Tiếng Anh trong học tập cũng như đời sống hằng ngày. Đồng thời, tạo cơ hội kết nối, giao lưu giữa các thành viên.")
                        .highlights(String.join("\n",
                                "Đối tượng tham gia: Toàn bộ các thành viên trong CLB",
                                "Nâng cao trình độ Tiếng Anh, sự tự tin giao tiếp và hình thành thói quen sử dụng Tiếng Anh thường xuyên",
                                "Cải thiện kỹ năng mềm như làm việc nhóm, thuyết trình và phản xạ ngôn ngữ"))
                        .displayOrder(1)
                        .active(true)
                        .build(),
                ClubActivity.builder()
                        .slug("tour-guide")
                        .category("regular")
                        .icon("tour")
                        .title("Tour Guide")
                        .tagline("Dẫn đoàn khách quốc tế & quảng bá hình ảnh FPT University")
                        .schedule("Theo các đợt đoàn khách quốc tế đến tham quan trường")
                        .location("FPT University Campus")
                        .description("Tạo cơ hội để các thành viên CLB rèn luyện và nâng cao kỹ năng giao tiếp, thuyết trình bằng Tiếng Anh trong môi trường thực tế thông qua việc trực tiếp hướng dẫn và giới thiệu về trường học, môi trường học tập và đời sống sinh viên cho khách quốc tế; đồng thời hỗ trợ công tác đối ngoại và quảng bá hình ảnh của nhà trường.")
                        .highlights(String.join("\n",
                                "Đối tượng tham gia: Thành viên FPTU English Club tham gia dẫn đoàn; các đoàn khách nước ngoài đến tham quan trường",
                                "Nâng cao năng lực sử dụng Tiếng Anh trong bối cảnh chuyên nghiệp, rèn luyện sự tự tin và tác phong quốc tế",
                                "Góp phần xây dựng hình ảnh FPT University thân thiện, chuyên nghiệp và hội nhập"))
                        .displayOrder(2)
                        .active(true)
                        .build(),
                ClubActivity.builder()
                        .slug("share-to-be-shared")
                        .category("social")
                        .icon("community")
                        .title("Share To Be Shared")
                        .tagline("Lan tỏa tri thức Tiếng Anh và tinh thần sẻ chia đến cộng đồng")
                        .schedule("Chương trình cộng đồng thường niên")
                        .location("Cộng đồng địa phương & đơn vị phối hợp")
                        .description("Tạo ra các hoạt động Tiếng Anh mang ý nghĩa cộng đồng, hướng đến việc lan tỏa tri thức và cơ hội học tập cho những đối tượng còn hạn chế điều kiện tiếp cận Tiếng Anh như dạy Tiếng Anh miễn phí, hỗ trợ học tập và giao lưu ngôn ngữ.")
                        .highlights(String.join("\n",
                                "Đối tượng tham gia: Thành viên FEC tổ chức triển khai và các nhóm trong cộng đồng có nhu cầu học Tiếng Anh",
                                "Lan tỏa giá trị của Tiếng Anh, nâng cao nhận thức về giáo dục và tinh thần sẻ chia",
                                "Rèn luyện kỹ năng Tiếng Anh, kỹ năng giảng dạy và phát triển tinh thần trách nhiệm xã hội"))
                        .displayOrder(3)
                        .active(true)
                        .build(),
                ClubActivity.builder()
                        .slug("team-building")
                        .category("social")
                        .icon("bonding")
                        .title("Team building")
                        .tagline("Gắn kết thành viên, xây dựng tinh thần đồng đội & tái tạo năng lượng")
                        .schedule("Hoạt động nội bộ định kỳ")
                        .location("FPT University & địa điểm dã ngoại")
                        .description("Tăng cường sự gắn kết giữa các thành viên trong CLB, xây dựng tinh thần đồng đội, tạo cơ hội giao lưu và thấu hiểu lẫn nhau thông qua các hoạt động tập thể, đồng thời giúp các thành viên giải tỏa căng thẳng và tái tạo năng lượng sau thời gian học tập.")
                        .highlights(String.join("\n",
                                "Đối tượng tham gia: Toàn bộ thành viên trong CLB",
                                "Củng cố tinh thần đoàn kết, nâng cao khả năng phối hợp và giao tiếp giữa các thành viên",
                                "Xây dựng môi trường sinh hoạt năng động, tích cực và gắn bó lâu dài"))
                        .displayOrder(4)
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
