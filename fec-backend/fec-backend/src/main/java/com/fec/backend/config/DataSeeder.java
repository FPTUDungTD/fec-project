package com.fec.backend.config;

import com.fec.backend.model.Role;
import com.fec.backend.model.SystemSetting;
import com.fec.backend.model.User;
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

    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final SystemSettingRepository settingRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) {
        seedRoles();
        User admin = seedCoreAccounts();
        seedSettings(admin);
        log.info("FEC DataSeeder initialized roles, core accounts (Admin & Member), and recruitment settings.");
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
}
