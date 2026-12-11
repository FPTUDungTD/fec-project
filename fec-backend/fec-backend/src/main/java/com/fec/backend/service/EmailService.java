package com.fec.backend.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fec.backend.model.EmailDispatchLog;
import com.fec.backend.repository.EmailDispatchLogRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@Slf4j
@RequiredArgsConstructor
public class EmailService {

    private final EmailDispatchLogRepository emailDispatchLogRepository;
    private final ObjectMapper objectMapper;

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Value("${spring.mail.username:}")
    private String mailUsername;

    @Value("${fec.mail.from:englishclub.fu@gmail.com}")
    private String fromAddress;

    @Value("${fec.mail.from-name:FPTU English Club (FEC)}")
    private String fromName;

    @Value("${fec.mail.brevo.api-key:}")
    private String brevoApiKey;

    @Value("${fec.mail.resend.api-key:}")
    private String resendApiKey;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    @Async("fecTaskExecutor")
    public void sendEmailAsync(String to, String subject, String body) {
        sendEmailSync(to, subject, body);
    }

    public EmailDispatchLog sendEmailSync(String to, String subject, String body) {
        boolean delivered = false;
        String status = "LOGGED_LOCAL_PREVIEW";

        // 1. Prefer HTTPS Email APIs (Brevo / Resend) because cloud free-tiers (like Render) block outbound SMTP ports
        if (brevoApiKey != null && !brevoApiKey.isBlank()) {
            DeliveryResult res = sendViaBrevo(to, subject, body);
            delivered = res.delivered();
            status = res.status();
        } else if (resendApiKey != null && !resendApiKey.isBlank()) {
            DeliveryResult res = sendViaResend(to, subject, body);
            delivered = res.delivered();
            status = res.status();
        }

        // 2. Fallback to JavaMail SMTP if configured and not yet delivered
        if (!delivered && mailSender != null && mailUsername != null && !mailUsername.isBlank()) {
            try {
                SimpleMailMessage msg = new SimpleMailMessage();
                String senderEmail = (fromAddress != null && !fromAddress.isBlank()) ? fromAddress : mailUsername;
                msg.setFrom(senderEmail);
                msg.setTo(to);
                msg.setSubject(subject);
                msg.setText(body);
                mailSender.send(msg);
                delivered = true;
                status = "SENT_SMTP";
                log.info("SMTP email sent to {}: {}", to, subject);
            } catch (Exception ex) {
                if ("LOGGED_LOCAL_PREVIEW".equals(status)) {
                    status = "SMTP_FAILED_FALLBACK_LOGGED";
                }
                log.warn("SMTP send failed for {} ({}), logged in EmailDispatchLog.", to, ex.getMessage());
            }
        } else if (!delivered && "LOGGED_LOCAL_PREVIEW".equals(status)) {
            log.info("[MAIL PREVIEW] To: {} | Subject: {}\n{}", to, subject, body);
        }

        EmailDispatchLog record = EmailDispatchLog.builder()
                .recipient(to)
                .subject(subject)
                .bodyPreview(body)
                .sentViaSmtp(delivered)
                .status(status)
                .build();
        return emailDispatchLogRepository.save(record);
    }

    private DeliveryResult sendViaBrevo(String to, String subject, String body) {
        try {
            String senderEmail = (fromAddress != null && !fromAddress.isBlank()) ? fromAddress.trim() : mailUsername.trim();
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("sender", Map.of("name", fromName, "email", senderEmail));
            payload.put("to", List.of(Map.of("email", to)));
            payload.put("subject", subject);
            payload.put("textContent", body);

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.brevo.com/v3/smtp/email"))
                    .timeout(Duration.ofSeconds(12))
                    .header("api-key", brevoApiKey.trim())
                    .header("Content-Type", "application/json")
                    .header("Accept", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                log.info("Brevo HTTP email sent to {}: {}", to, subject);
                return new DeliveryResult(true, "SENT_BREVO");
            }
            log.warn("Brevo HTTP email failed (status {}): {}", response.statusCode(), response.body());
            return new DeliveryResult(false, "BREVO_FAILED_" + response.statusCode());
        } catch (Exception ex) {
            log.warn("Brevo HTTP email error for {}: {}", to, ex.getMessage());
            return new DeliveryResult(false, "BREVO_ERROR");
        }
    }

    private DeliveryResult sendViaResend(String to, String subject, String body) {
        try {
            String senderEmail = (fromAddress != null && !fromAddress.isBlank())
                    ? fromAddress.trim()
                    : "onboarding@resend.dev";
            String fromHeader = senderEmail.contains("<")
                    ? senderEmail
                    : String.format("%s <%s>", fromName, senderEmail);

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("from", fromHeader);
            payload.put("to", List.of(to));
            payload.put("subject", subject);
            payload.put("text", body);

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.resend.com/emails"))
                    .timeout(Duration.ofSeconds(12))
                    .header("Authorization", "Bearer " + resendApiKey.trim())
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                log.info("Resend HTTP email sent to {}: {}", to, subject);
                return new DeliveryResult(true, "SENT_RESEND");
            }
            log.warn("Resend HTTP email failed (status {}): {}", response.statusCode(), response.body());
            return new DeliveryResult(false, "RESEND_FAILED_" + response.statusCode());
        } catch (Exception ex) {
            log.warn("Resend HTTP email error for {}: {}", to, ex.getMessage());
            return new DeliveryResult(false, "RESEND_ERROR");
        }
    }

    private record DeliveryResult(boolean delivered, String status) {}
}
