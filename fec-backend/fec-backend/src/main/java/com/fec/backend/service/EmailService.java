package com.fec.backend.service;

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

@Service
@Slf4j
@RequiredArgsConstructor
public class EmailService {

    private final EmailDispatchLogRepository emailDispatchLogRepository;

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Value("${spring.mail.username:}")
    private String mailUsername;

    @Value("${fec.mail.from:englishclub.fu@gmail.com}")
    private String fromAddress;

    @Async("fecTaskExecutor")
    public void sendEmailAsync(String to, String subject, String body) {
        sendEmailSync(to, subject, body);
    }

    public EmailDispatchLog sendEmailSync(String to, String subject, String body) {
        boolean sentViaSmtp = false;
        String status = "LOGGED_LOCAL_PREVIEW";

        if (mailSender != null && mailUsername != null && !mailUsername.isBlank()) {
            try {
                SimpleMailMessage msg = new SimpleMailMessage();
                msg.setFrom(fromAddress);
                msg.setTo(to);
                msg.setSubject(subject);
                msg.setText(body);
                mailSender.send(msg);
                sentViaSmtp = true;
                status = "SENT_SMTP";
                log.info("SMTP email sent to {}: {}", to, subject);
            } catch (Exception ex) {
                status = "SMTP_FAILED_FALLBACK_LOGGED";
                log.warn("SMTP send failed for {} ({}), logged in EmailDispatchLog.", to, ex.getMessage());
            }
        } else {
            log.info("[MAIL PREVIEW] To: {} | Subject: {}\n{}", to, subject, body);
        }

        EmailDispatchLog record = EmailDispatchLog.builder()
                .recipient(to)
                .subject(subject)
                .bodyPreview(body)
                .sentViaSmtp(sentViaSmtp)
                .status(status)
                .build();
        return emailDispatchLogRepository.save(record);
    }
}
