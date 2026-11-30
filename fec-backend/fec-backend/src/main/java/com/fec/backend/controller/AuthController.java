package com.fec.backend.controller;

import com.fec.backend.exception.ApiException;
import com.fec.backend.model.User;
import com.fec.backend.service.AuthService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> register(@RequestBody Map<String, String> req) {
        String fullName = req.get("fullName");
        String username = req.get("username");
        String email = req.get("email");
        String password = req.get("password");

        if (username == null || username.isBlank() || email == null || email.isBlank() || password == null || password.length() < 8) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập đầy đủ username, email và mật khẩu từ 8 ký tự.");
        }
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(authService.register(fullName, username, email, password));
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody Map<String, String> req) {
        String identifier = req.getOrDefault("email", req.getOrDefault("username", ""));
        String password = req.getOrDefault("password", "");
        if (identifier.isBlank() || password.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập email và mật khẩu.");
        }
        return ResponseEntity.ok(authService.login(identifier, password));
    }

    @PostMapping("/refresh")
    public ResponseEntity<Map<String, Object>> refresh(@RequestBody Map<String, String> req) {
        return ResponseEntity.ok(authService.refresh(req.get("refreshToken")));
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, Object>> logout(@AuthenticationPrincipal User user) {
        authService.logout(user);
        return ResponseEntity.ok(Map.of("message", "Đăng xuất thành công."));
    }

    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> me(@AuthenticationPrincipal User user) {
        if (user == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Chưa đăng nhập.");
        }
        return ResponseEntity.ok(authService.toUserDto(user));
    }

    @PostMapping("/activate")
    public ResponseEntity<Map<String, Object>> activate(@RequestBody Map<String, String> req) {
        String token = req.get("token");
        String newPassword = req.get("newPassword");
        if (token == null || token.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Thiếu mã kích hoạt.");
        }
        return ResponseEntity.ok(authService.activateAccount(token, newPassword));
    }
}
