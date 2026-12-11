package com.fec.backend.service;

import com.fec.backend.exception.ApiException;
import com.fec.backend.model.EmailDispatchLog;
import com.fec.backend.model.User;
import com.fec.backend.repository.UserRepository;
import com.fec.backend.security.JwtService;
import com.fec.backend.security.TokenStoreService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {

    private static final long MAX_AVATAR_BYTES = 5L * 1024 * 1024;
    private static final long PASSWORD_RESET_TTL_MS = 15L * 60 * 1000;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final Set<String> ALLOWED_AVATAR_EXTS = Set.of("png", "jpg", "jpeg", "jfif", "webp", "gif", "bmp", "avif");

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final TokenStoreService tokenStoreService;
    private final EmailService emailService;

    @Value("${fec.storage.dir:storage}")
    private String storageDir;

    @Transactional
    public Map<String, Object> register(String fullName, String username, String email, String password) {
        String cleanEmail = email.trim().toLowerCase();
        String cleanUsername = username.trim();

        if (userRepository.existsByEmailIgnoreCase(cleanEmail)) {
            throw new ApiException(HttpStatus.CONFLICT, "Email này đã được đăng ký trong hệ thống.");
        }
        if (userRepository.existsByUsernameIgnoreCase(cleanUsername)) {
            throw new ApiException(HttpStatus.CONFLICT, "Username này đã tồn tại.");
        }

        User user = User.builder()
                .fullName(fullName != null ? fullName.trim() : cleanUsername)
                .username(cleanUsername)
                .email(cleanEmail)
                .password(passwordEncoder.encode(password))
                .role("GUEST") // Default role for self-registered users per spec
                .state(true)
                .build();
        user = userRepository.save(user);

        return issueAuthPayload(user);
    }

    public Map<String, Object> login(String emailOrUsername, String password) {
        String identifier = emailOrUsername.trim();
        User user = userRepository.findLightByEmailIgnoreCase(identifier)
                .or(() -> userRepository.findLightByUsernameIgnoreCase(identifier))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Email hoặc mật khẩu không chính xác."));

        if (!user.isState()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Tài khoản đang bị tạm khóa. Vui lòng liên hệ Ban quản trị FEC.");
        }

        if (!passwordEncoder.matches(password, user.getPassword())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Email hoặc mật khẩu không chính xác.");
        }

        return issueAuthPayload(user);
    }

    public Map<String, Object> refresh(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Thiếu refresh token.");
        }
        String email;
        try {
            if (!"REFRESH".equals(jwtService.extractTokenType(refreshToken))) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "Refresh token không hợp lệ.");
            }
            email = jwtService.extractEmail(refreshToken);
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Refresh token đã hết hạn hoặc không hợp lệ.");
        }

        if (!tokenStoreService.validateRefreshToken(email, refreshToken)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
        }

        User user = userRepository.findLightByEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Tài khoản không tồn tại."));
        if (!user.isState()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Tài khoản đang bị khóa.");
        }

        return issueAuthPayload(user);
    }

    public void logout(User user) {
        if (user != null) {
            tokenStoreService.revokeRefreshToken(user.getEmail());
        }
    }

    public Map<String, Object> requestPasswordReset(String email) {
        if (email == null || email.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập địa chỉ email.");
        }
        String cleanEmail = email.trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findLightByEmailIgnoreCase(cleanEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản với email này."));

        if (!user.isState()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Tài khoản đang bị khóa. Vui lòng liên hệ quản trị viên.");
        }

        String code = String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));
        tokenStoreService.savePasswordResetCode(cleanEmail, code, PASSWORD_RESET_TTL_MS);

        String subject = "[FEC] Mã xác thực đặt lại mật khẩu";
        String body = String.format(
                "Xin chào %s,\n\nMã xác thực đặt lại mật khẩu của bạn là: %s\nMã có hiệu lực trong 15 phút.\n\nNếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này.\n\nFPTU English Club (FEC)",
                user.getFullName() != null ? user.getFullName() : user.getUsername(),
                code
        );
        EmailDispatchLog dispatch = emailService.sendEmailSync(cleanEmail, subject, body);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("message", "Mã xác thực đã được gửi tới email của bạn.");
        res.put("email", cleanEmail);
        res.put("sentViaSmtp", dispatch.isSentViaSmtp());
        if (!dispatch.isSentViaSmtp()) {
            res.put("devPreviewCode", code);
        }
        return res;
    }

    @Transactional
    public Map<String, Object> resetPassword(String email, String code, String newPassword) {
        if (email == null || email.isBlank() || code == null || code.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập email và mã xác thực.");
        }
        if (newPassword == null || newPassword.length() < 8) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Mật khẩu mới phải có ít nhất 8 ký tự.");
        }
        String cleanEmail = email.trim().toLowerCase(Locale.ROOT);
        if (!tokenStoreService.validatePasswordResetCode(cleanEmail, code)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Mã xác thực không đúng hoặc đã hết hạn.");
        }

        User user = userRepository.findByEmailIgnoreCase(cleanEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản."));

        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);

        tokenStoreService.revokePasswordResetCode(cleanEmail);
        tokenStoreService.revokeRefreshToken(cleanEmail);

        return Map.of("message", "Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.");
    }

    @Transactional
    public Map<String, Object> activateAccount(String token, String newPassword) {
        User user = userRepository.findByActivationToken(token)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Liên kết kích hoạt không hợp lệ hoặc đã được sử dụng."));
        if (newPassword != null && newPassword.length() >= 8) {
            user.setPassword(passwordEncoder.encode(newPassword));
        }
        user.setState(true);
        user.setActivationToken(null);
        user = userRepository.save(user);
        return issueAuthPayload(user);
    }

    public Map<String, Object> issueAuthPayload(User user) {
        String accessToken = jwtService.generateAccessToken(user);
        String refreshToken = jwtService.generateRefreshToken(user);
        tokenStoreService.saveRefreshToken(user.getEmail(), refreshToken, jwtService.getRefreshTokenExpiration());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("accessToken", accessToken);
        res.put("refreshToken", refreshToken);
        res.put("tokenType", "Bearer");
        res.put("user", toUserDto(user));
        return res;
    }

    @Transactional
    public Map<String, Object> updateProfile(
            User currentUser,
            String fullName,
            String username,
            String studentId,
            String phone,
            String department
    ) {
        if (currentUser == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập để cập nhật hồ sơ.");
        }
        User user = userRepository.findById(currentUser.getUserId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản."));

        if (fullName != null) {
            String cleanName = fullName.trim();
            if (cleanName.isBlank()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Họ và tên không được để trống.");
            }
            if (cleanName.length() > 120) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Họ và tên tối đa 120 ký tự.");
            }
            user.setFullName(cleanName);
        }

        if (username != null) {
            String cleanUsername = username.trim();
            if (cleanUsername.length() < 3 || cleanUsername.length() > 50) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Username phải từ 3 đến 50 ký tự.");
            }
            if (!cleanUsername.matches("^[a-zA-Z0-9_]+$")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Username chỉ gồm chữ cái, số và dấu gạch dưới (_).");
            }
            if (!cleanUsername.equalsIgnoreCase(user.getUsername())
                    && userRepository.existsByUsernameIgnoreCase(cleanUsername)) {
                throw new ApiException(HttpStatus.CONFLICT, "Username này đã được sử dụng.");
            }
            user.setUsername(cleanUsername);
        }

        if (studentId != null) {
            String cleanSid = studentId.trim().toUpperCase(Locale.ROOT);
            user.setStudentId(cleanSid.isEmpty() ? null : cleanSid);
        }

        if (phone != null) {
            String cleanPhone = phone.trim();
            user.setPhone(cleanPhone.isEmpty() ? null : cleanPhone);
        }

        if (department != null) {
            String cleanDept = department.trim().toUpperCase(Locale.ROOT);
            user.setDepartment(cleanDept.isEmpty() ? null : cleanDept);
        }

        user = userRepository.save(user);
        return toUserDto(user);
    }

    @Transactional
    public Map<String, Object> uploadAvatar(User currentUser, MultipartFile file) {
        if (currentUser == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập để đổi ảnh đại diện.");
        }
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng chọn một file ảnh hợp lệ.");
        }
        if (file.getSize() > MAX_AVATAR_BYTES) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Ảnh đại diện không được vượt quá 5MB.");
        }

        String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "";
        String ext = "";
        int dotIdx = originalName.lastIndexOf('.');
        if (dotIdx >= 0 && dotIdx < originalName.length() - 1) {
            ext = originalName.substring(dotIdx + 1).toLowerCase(Locale.ROOT);
        }

        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase(Locale.ROOT) : "";
        if (ext.isEmpty()) {
            if (contentType.contains("png")) ext = "png";
            else if (contentType.contains("webp")) ext = "webp";
            else if (contentType.contains("gif")) ext = "gif";
            else if (contentType.contains("avif")) ext = "avif";
            else if (contentType.contains("bmp")) ext = "bmp";
            else if (contentType.contains("jpeg") || contentType.contains("jpg")) ext = "jpg";
        }
        boolean isAllowedContentType = contentType.isEmpty()
                || contentType.startsWith("image/")
                || "application/octet-stream".equals(contentType);
        if (!ALLOWED_AVATAR_EXTS.contains(ext) || !isAllowedContentType) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chỉ hỗ trợ ảnh định dạng PNG, JPG, JPEG, WEBP, GIF, BMP hoặc AVIF.");
        }
        if ("jfif".equals(ext)) {
            ext = "jpg";
        }

        User user = userRepository.findById(currentUser.getUserId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản."));

        try {
            byte[] imageBytes = file.getBytes();
            String resolvedMediaType = resolveAvatarMediaType(ext, contentType);

            Path avatarDir = Paths.get(storageDir, "avatars").toAbsolutePath().normalize();
            Files.createDirectories(avatarDir);

            String fileName = "avatar-" + user.getUserId() + "-" + UUID.randomUUID().toString().substring(0, 8) + "." + ext;
            Path target = avatarDir.resolve(fileName);
            Files.write(target, imageBytes);

            deleteOldLocalAvatar(user.getAvatarUrl(), avatarDir);

            user.setAvatarUrl("/api/public/avatars/" + fileName);
            user.setAvatarData(Base64.getEncoder().encodeToString(imageBytes));
            user.setAvatarContentType(resolvedMediaType);
            user = userRepository.save(user);
            return toUserDto(user);
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể lưu ảnh đại diện: " + ex.getMessage());
        }
    }

    @Transactional
    public Map<String, Object> deleteAvatar(User currentUser) {
        if (currentUser == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập.");
        }
        User user = userRepository.findById(currentUser.getUserId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản."));

        Path avatarDir = Paths.get(storageDir, "avatars").toAbsolutePath().normalize();
        deleteOldLocalAvatar(user.getAvatarUrl(), avatarDir);

        user.setAvatarUrl(null);
        user.setAvatarData(null);
        user.setAvatarContentType(null);
        user = userRepository.save(user);
        return toUserDto(user);
    }

    public record AvatarPayload(byte[] bytes, String contentType) {}

    public AvatarPayload loadAvatarBytes(String fileName) {
        if (fileName == null || fileName.contains("..") || fileName.contains("/") || fileName.contains("\\")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Tên file ảnh không hợp lệ.");
        }
        Path path = Paths.get(storageDir, "avatars").toAbsolutePath().normalize().resolve(fileName);
        if (Files.exists(path)) {
            try {
                String detected = Files.probeContentType(path);
                String mediaType = resolveAvatarMediaType(extractExtension(fileName), detected);
                return new AvatarPayload(Files.readAllBytes(path), mediaType);
            } catch (IOException ignored) {
                // Fall through to DB lookup
            }
        }

        String avatarUrl = "/api/public/avatars/" + fileName;
        UserRepository.AvatarBlobProjection blob = userRepository.findAvatarBlobByAvatarUrl(avatarUrl)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh đại diện."));
        if (blob.getAvatarData() == null || blob.getAvatarData().isBlank()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh đại diện.");
        }
        byte[] bytes = Base64.getDecoder().decode(blob.getAvatarData());
        try {
            Files.createDirectories(path.getParent());
            Files.write(path, bytes);
        } catch (IOException ignored) {
            // Best-effort local disk cache
        }
        String mediaType = resolveAvatarMediaType(extractExtension(fileName), blob.getAvatarContentType());
        return new AvatarPayload(bytes, mediaType);
    }

    private String extractExtension(String fileName) {
        int idx = fileName.lastIndexOf('.');
        return idx >= 0 && idx < fileName.length() - 1
                ? fileName.substring(idx + 1).toLowerCase(Locale.ROOT)
                : "";
    }

    private String resolveAvatarMediaType(String ext, String hint) {
        if (hint != null && hint.startsWith("image/")) {
            return hint;
        }
        return switch (ext) {
            case "png" -> "image/png";
            case "gif" -> "image/gif";
            case "webp" -> "image/webp";
            case "avif" -> "image/avif";
            case "bmp" -> "image/bmp";
            default -> "image/jpeg";
        };
    }

    public Path resolveAvatarFile(String fileName) {
        if (fileName == null || fileName.contains("..") || fileName.contains("/") || fileName.contains("\\")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Tên file ảnh không hợp lệ.");
        }
        Path path = Paths.get(storageDir, "avatars").toAbsolutePath().normalize().resolve(fileName);
        if (!Files.exists(path)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy ảnh đại diện.");
        }
        return path;
    }

    private void deleteOldLocalAvatar(String oldAvatarUrl, Path avatarDir) {
        if (oldAvatarUrl == null || !oldAvatarUrl.startsWith("/api/public/avatars/")) {
            return;
        }
        String oldFileName = oldAvatarUrl.substring("/api/public/avatars/".length());
        if (oldFileName.contains("..") || oldFileName.contains("/") || oldFileName.contains("\\")) {
            return;
        }
        try {
            Files.deleteIfExists(avatarDir.resolve(oldFileName));
        } catch (IOException ignored) {
            // ignore cleanup error
        }
    }

    public Map<String, Object> toUserDto(User user) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("userId", user.getUserId());
        map.put("fullName", user.getFullName());
        map.put("username", user.getUsername());
        map.put("email", user.getEmail());
        map.put("studentId", user.getStudentId());
        map.put("phone", user.getPhone());
        map.put("department", user.getDepartment());
        map.put("avatarUrl", user.getAvatarUrl());
        map.put("role", user.getRole());
        map.put("state", user.isState());
        map.put("createdAt", user.getCreatedAt());
        return map;
    }
}
