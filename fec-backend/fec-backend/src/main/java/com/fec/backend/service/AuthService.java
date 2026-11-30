package com.fec.backend.service;

import com.fec.backend.exception.ApiException;
import com.fec.backend.model.User;
import com.fec.backend.repository.UserRepository;
import com.fec.backend.security.JwtService;
import com.fec.backend.security.TokenStoreService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final TokenStoreService tokenStoreService;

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
        User user = userRepository.findByEmailIgnoreCase(identifier)
                .or(() -> userRepository.findByUsernameIgnoreCase(identifier))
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

        User user = userRepository.findByEmailIgnoreCase(email)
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

    public Map<String, Object> toUserDto(User user) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("userId", user.getUserId());
        map.put("fullName", user.getFullName());
        map.put("username", user.getUsername());
        map.put("email", user.getEmail());
        map.put("studentId", user.getStudentId());
        map.put("phone", user.getPhone());
        map.put("department", user.getDepartment());
        map.put("role", user.getRole());
        map.put("state", user.isState());
        map.put("createdAt", user.getCreatedAt());
        return map;
    }
}
