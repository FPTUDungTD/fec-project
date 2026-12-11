package com.fec.backend.service;

import com.fec.backend.exception.ApiException;
import com.fec.backend.model.ClubApplication;
import com.fec.backend.model.EmailDispatchLog;
import com.fec.backend.model.SystemSetting;
import com.fec.backend.model.User;
import com.fec.backend.repository.ClubApplicationRepository;
import com.fec.backend.repository.EmailDispatchLogRepository;
import com.fec.backend.repository.SystemSettingRepository;
import com.fec.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
public class RecruitmentService {

    public static final String KEY_RECRUITMENT_OPEN = "recruitment_open";
    public static final String KEY_RECRUITMENT_TITLE = "recruitment_title";
    public static final String KEY_RECRUITMENT_DEADLINE = "recruitment_deadline";
    private static final long MAX_CV_BYTES = 10L * 1024 * 1024;
    private static final Set<String> ALLOWED_CV_EXTS = Set.of("pdf", "doc", "docx", "png", "jpg", "jpeg", "webp");

    public record CvFilePayload(byte[] bytes, String fileName, String contentType, boolean inlinePreview) {}

    private final SystemSettingRepository settingRepository;
    private final ClubApplicationRepository applicationRepository;
    private final UserRepository userRepository;
    private final EmailDispatchLogRepository emailDispatchLogRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;
    private final AuthService authService;

    @Value("${fec.storage.dir:storage}")
    private String storageDir;

    @Value("${fec.frontend.url:http://localhost:3000}")
    private String frontendUrl;

    public Map<String, Object> getPublicSettings() {
        boolean open = isRecruitmentOpen();
        String title = settingRepository.findById(KEY_RECRUITMENT_TITLE)
                .map(SystemSetting::getSettingValue)
                .orElse("Đợt Tuyển Thành Viên FEC Gen 2026");
        String deadline = settingRepository.findById(KEY_RECRUITMENT_DEADLINE)
                .map(SystemSetting::getSettingValue)
                .orElse("31/12/2026");

        Map<String, Object> map = new LinkedHashMap<>();
        map.put("recruitmentOpen", open);
        map.put("recruitmentTitle", title);
        map.put("recruitmentDeadline", deadline);
        return map;
    }

    public boolean isRecruitmentOpen() {
        return settingRepository.findById(KEY_RECRUITMENT_OPEN)
                .map(s -> "true".equalsIgnoreCase(s.getSettingValue()))
                .orElse(false);
    }

    @Transactional
    public Map<String, Object> updateRecruitmentSettings(boolean open, String title, String deadline, String updatedBy) {
        saveSetting(KEY_RECRUITMENT_OPEN, String.valueOf(open), updatedBy);
        if (title != null && !title.isBlank()) {
            saveSetting(KEY_RECRUITMENT_TITLE, title.trim(), updatedBy);
        }
        if (deadline != null && !deadline.isBlank()) {
            saveSetting(KEY_RECRUITMENT_DEADLINE, deadline.trim(), updatedBy);
        }
        return getPublicSettings();
    }

    private void saveSetting(String key, String value, String updatedBy) {
        SystemSetting setting = settingRepository.findById(key)
                .orElse(SystemSetting.builder().settingKey(key).build());
        setting.setSettingValue(value);
        setting.setUpdatedBy(updatedBy);
        settingRepository.save(setting);
    }

    @Transactional
    public ClubApplication submitApplication(
            String fullName,
            String studentId,
            String email,
            String phone,
            String major,
            String department,
            String englishLevel,
            String cvUrl,
            String introduction,
            MultipartFile cvFile
    ) {
        if (!isRecruitmentOpen()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Cổng tuyển thành viên hiện đang đóng. Vui lòng quay lại vào đợt tuyển tiếp theo.");
        }

        String storedCvUrl = cvUrl != null ? cvUrl.trim() : "";
        String storedCvName = null;
        String storedCvContentType = null;
        String storedCvBase64 = null;

        if (cvFile != null && !cvFile.isEmpty()) {
            if (cvFile.getSize() > MAX_CV_BYTES) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Dung lượng file CV tối đa 10MB.");
            }
            String original = sanitizeCvFileName(cvFile.getOriginalFilename());
            String ext = extractExtension(original);
            if (!ext.isEmpty() && !ALLOWED_CV_EXTS.contains(ext)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Định dạng CV không được hỗ trợ. Vui lòng tải PDF, DOC, DOCX hoặc ảnh.");
            }
            byte[] cvBytes;
            try {
                cvBytes = cvFile.getBytes();
            } catch (IOException ex) {
                throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể đọc file CV: " + ex.getMessage());
            }

            storedCvContentType = resolveCvContentType(ext, cvFile.getContentType(), cvBytes);
            String safeName = UUID.randomUUID() + "_" + original;
            storedCvName = safeName;
            storedCvUrl = "/api/public/cv/" + safeName;
            storedCvBase64 = Base64.getEncoder().encodeToString(cvBytes);

            try {
                Path cvDir = Paths.get(storageDir, "cv").toAbsolutePath().normalize();
                Files.createDirectories(cvDir);
                Files.write(cvDir.resolve(safeName), cvBytes);
            } catch (IOException ignored) {
                // DB holds authoritative Base64 copy for ephemeral filesystems (Render, etc.)
            }
        }

        ClubApplication app = ClubApplication.builder()
                .fullName(fullName.trim())
                .studentId(studentId.trim().toUpperCase())
                .email(email.trim().toLowerCase())
                .phone(phone.trim())
                .major(major)
                .department(department)
                .englishLevel(englishLevel)
                .cvUrl(storedCvUrl)
                .cvFileName(storedCvName)
                .cvContentType(storedCvContentType)
                .cvFileData(storedCvBase64)
                .introduction(introduction.trim())
                .status("PENDING")
                .build();

        ClubApplication saved = applicationRepository.save(app);

        String confirmSubject = "[FEC - FPTU English Club] Xác nhận đã nhận đơn ứng tuyển thành viên";
        String confirmBody = "Xin chào " + saved.getFullName() + ",\n\n"
                + "FPTU English Club (FEC) xác nhận đã nhận được đơn ứng tuyển của bạn!\n"
                + "- Mã số sinh viên: " + saved.getStudentId() + "\n"
                + "- Ban nguyện vọng: " + saved.getDepartment().toUpperCase(Locale.ROOT) + "\n\n"
                + "Ban Chủ nhiệm sẽ xem xét hồ sơ và gửi email thông báo kết quả Vòng 1 cho bạn trong thời gian sớm nhất.\n\n"
                + "Be nice - Be kind - Be smart!\n"
                + "FPTU English Club (FEC)";
        emailService.sendEmailAsync(saved.getEmail(), confirmSubject, confirmBody);

        return saved;
    }

    public CvFilePayload loadCvFile(String fileName) {
        if (fileName == null || fileName.isBlank()
                || fileName.contains("..") || fileName.contains("/") || fileName.contains("\\")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Tên file không hợp lệ.");
        }
        Path cvDir = Paths.get(storageDir, "cv").toAbsolutePath().normalize();
        Path diskPath = cvDir.resolve(fileName).normalize();
        if (!diskPath.startsWith(cvDir)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Tên file không hợp lệ.");
        }

        byte[] bytes = null;
        if (Files.exists(diskPath)) {
            try {
                bytes = Files.readAllBytes(diskPath);
            } catch (IOException ignored) {
                // Fall back to DB copy
            }
        }
        if (bytes == null) {
            String base64 = applicationRepository.findCvFileDataByFileName(fileName).orElse(null);
            if (base64 != null && !base64.isBlank()) {
                bytes = Base64.getDecoder().decode(base64);
                try {
                    Files.createDirectories(cvDir);
                    Files.write(diskPath, bytes);
                } catch (IOException ignored) {
                    // Best-effort cache write
                }
            }
        }
        if (bytes == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy file CV.");
        }

        String dbHint = applicationRepository.findCvContentTypeByFileName(fileName).orElse(null);
        String ext = extractExtension(fileName);
        String contentType = resolveCvContentType(ext, dbHint, bytes);
        boolean inlinePreview = "application/pdf".equalsIgnoreCase(contentType)
                || contentType.toLowerCase(Locale.ROOT).startsWith("image/");
        String displayName = stripUuidPrefix(fileName);

        return new CvFilePayload(bytes, displayName, contentType, inlinePreview);
    }

    public List<ClubApplication> getAllApplications(String status) {
        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
            return applicationRepository.findMetadataByStatusOrderByCreatedAtDesc(status.toUpperCase());
        }
        return applicationRepository.findAllMetadataOrderByCreatedAtDesc();
    }

    @Transactional
    public Map<String, Object> approveApplication(Long applicationId, String reviewNote, User adminUser) {
        ClubApplication app = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy đơn ứng tuyển."));

        if ("APPROVED".equalsIgnoreCase(app.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "Đơn ứng tuyển này đã được duyệt trước đó.");
        }

        app.setStatus("APPROVED");
        app.setReviewNote(reviewNote != null ? reviewNote : "Chúc mừng bạn đã trúng tuyển vào đại gia đình FEC!");
        app.setReviewedBy(adminUser.getEmail());
        app.setReviewedAt(LocalDateTime.now());
        applicationRepository.save(app);

        Optional<User> existingUserOpt = userRepository.findByEmailIgnoreCase(app.getEmail());
        User memberUser;
        String tempPassword = null;
        boolean newlyCreated = false;

        if (existingUserOpt.isPresent()) {
            memberUser = existingUserOpt.get();
            if (!"ADMIN".equalsIgnoreCase(memberUser.getRole())) {
                memberUser.setRole("MEMBER");
            }
            memberUser.setDepartment(app.getDepartment());
            memberUser.setStudentId(app.getStudentId());
            memberUser.setPhone(app.getPhone());
            memberUser.setState(true);
            memberUser = userRepository.save(memberUser);
        } else {
            newlyCreated = true;
            tempPassword = generateSecureTempPassword();
            String activationToken = UUID.randomUUID().toString();
            String baseUsername = app.getEmail().substring(0, app.getEmail().indexOf('@')).replaceAll("[^a-zA-Z0-9_]", "");
            String uniqueUsername = baseUsername;
            int suffix = 1;
            while (userRepository.existsByUsernameIgnoreCase(uniqueUsername)) {
                uniqueUsername = baseUsername + suffix++;
            }

            memberUser = User.builder()
                    .fullName(app.getFullName())
                    .username(uniqueUsername)
                    .email(app.getEmail())
                    .password(passwordEncoder.encode(tempPassword))
                    .studentId(app.getStudentId())
                    .phone(app.getPhone())
                    .department(app.getDepartment())
                    .role("MEMBER")
                    .state(true)
                    .activationToken(activationToken)
                    .build();
            memberUser = userRepository.save(memberUser);
        }

        String subject = "[FEC - FPTU English Club] Chúc mừng bạn chính thức trở thành Thành viên FEC!";
        StringBuilder body = new StringBuilder();
        body.append("Xin chào ").append(app.getFullName()).append(",\n\n");
        body.append("Chúc mừng bạn đã vượt qua vòng tuyển chọn và chính thức gia nhập Ban ")
                .append(app.getDepartment().toUpperCase()).append(" của FPTU English Club (FEC)!\n\n");
        if (newlyCreated) {
            body.append("Hệ thống đã tự động khởi tạo tài khoản Thành viên (Role: MEMBER) cho bạn:\n");
            body.append("- Email đăng nhập: ").append(memberUser.getEmail()).append("\n");
            body.append("- Mật khẩu tạm thời: ").append(tempPassword).append("\n");
            body.append("- Link kích hoạt & đổi mật khẩu: ")
                    .append(frontendUrl).append("/login?activate=").append(memberUser.getActivationToken()).append("\n\n");
        } else {
            body.append("Tài khoản ").append(memberUser.getEmail())
                    .append(" của bạn đã được tự động nâng cấp lên vai trò Thành viên chính thức (Role: MEMBER).\n");
            body.append("Đăng nhập ngay tại: ").append(frontendUrl).append("/login\n\n");
        }
        body.append("Be nice - Be kind - Be smart!\nBan Chủ nhiệm FPTU English Club (FEC)");

        emailService.sendEmailAsync(app.getEmail(), subject, body.toString());

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("application", app);
        result.put("user", authService.toUserDto(memberUser));
        result.put("newlyCreatedAccount", newlyCreated);
        result.put("temporaryPassword", tempPassword); // Returned to Admin UI so admin can verify/copy even without SMTP
        result.put("emailStatus", "QUEUED_ASYNC");
        return result;
    }

    @Transactional
    public ClubApplication rejectApplication(Long applicationId, String reviewNote, User adminUser) {
        ClubApplication app = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy đơn ứng tuyển."));

        app.setStatus("REJECTED");
        app.setReviewNote(reviewNote != null && !reviewNote.isBlank() ? reviewNote : "Hẹn gặp lại bạn ở mùa tuyển quân tiếp theo!");
        app.setReviewedBy(adminUser.getEmail());
        app.setReviewedAt(LocalDateTime.now());
        app = applicationRepository.save(app);

        String subject = "[FEC - FPTU English Club] Thông báo kết quả ứng tuyển thành viên";
        String body = "Xin chào " + app.getFullName() + ",\n\n"
                + "Cảm ơn bạn đã dành thời gian ứng tuyển vào FPTU English Club (FEC).\n"
                + "Rất tiếc trong đợt tuyển lần này chúng mình chưa thể đồng hành cùng bạn.\n"
                + "Ghi chú từ Ban Tuyển sinh: " + app.getReviewNote() + "\n\n"
                + "Bạn vẫn luôn được chào đón tham gia các buổi Weekly ESC và Workshop công khai của FEC!\n"
                + "Trân trọng,\nFPTU English Club";
        emailService.sendEmailAsync(app.getEmail(), subject, body);
        return app;
    }

    public List<Map<String, Object>> getAllUsers() {
        return userRepository.findAllLightOrderByCreatedAtDesc().stream()
                .map(authService::toUserDto)
                .toList();
    }

    @Transactional
    public Map<String, Object> updateUserRoleAndDepartment(Long userId, String role, String department) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng."));
        if (role != null && !role.isBlank()) {
            String normalized = role.trim().toUpperCase();
            if (!Set.of("ADMIN", "ORGANIZER", "MEMBER", "GUEST", "PENDING").contains(normalized)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Role không hợp lệ: " + role);
            }
            user.setRole(normalized);
        }
        if (department != null) {
            user.setDepartment(department.trim());
        }
        return authService.toUserDto(userRepository.save(user));
    }

    @Transactional
    public Map<String, Object> updateUserState(Long userId, boolean state) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy người dùng."));
        user.setState(state);
        return authService.toUserDto(userRepository.save(user));
    }

    public List<EmailDispatchLog> getRecentEmailLogs() {
        return emailDispatchLogRepository.findTop50ByOrderByCreatedAtDesc();
    }

    private String sanitizeCvFileName(String raw) {
        String name = (raw == null || raw.isBlank()) ? "cv.pdf" : raw.trim();
        name = name.replace("\\", "/");
        int slash = name.lastIndexOf('/');
        if (slash >= 0) name = name.substring(slash + 1);
        name = name.replaceAll("[^a-zA-Z0-9._-]", "_");
        return name.isBlank() ? "cv.pdf" : name;
    }

    private String extractExtension(String fileName) {
        int idx = fileName.lastIndexOf('.');
        return idx >= 0 && idx < fileName.length() - 1
                ? fileName.substring(idx + 1).toLowerCase(Locale.ROOT)
                : "";
    }

    private String stripUuidPrefix(String fileName) {
        int idx = fileName.indexOf('_');
        if (idx == 36 && idx + 1 < fileName.length()) {
            return fileName.substring(idx + 1);
        }
        return fileName;
    }

    private String resolveCvContentType(String ext, String hint, byte[] bytes) {
        // Detect PDF directly from magic bytes (%PDF-) even if extension/hint is missing or wrong
        if (bytes != null && bytes.length >= 4
                && bytes[0] == '%' && bytes[1] == 'P' && bytes[2] == 'D' && bytes[3] == 'F') {
            return "application/pdf";
        }
        String byExt = switch (ext) {
            case "pdf" -> "application/pdf";
            case "doc" -> "application/msword";
            case "docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            case "png" -> "image/png";
            case "jpg", "jpeg" -> "image/jpeg";
            case "webp" -> "image/webp";
            default -> null;
        };
        if (byExt != null) {
            return byExt;
        }
        if (hint != null && !hint.isBlank() && !"application/octet-stream".equalsIgnoreCase(hint)) {
            return hint;
        }
        return "application/octet-stream";
    }

    private String generateSecureTempPassword() {
        String chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
        SecureRandom rnd = new SecureRandom();
        StringBuilder sb = new StringBuilder("Fec@");
        for (int i = 0; i < 6; i++) {
            sb.append(chars.charAt(rnd.nextInt(chars.length())));
        }
        sb.append(rnd.nextInt(9));
        return sb.toString();
    }
}
