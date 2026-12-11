package com.fec.backend.service;

import com.fec.backend.exception.ApiException;
import com.fec.backend.model.*;
import com.fec.backend.repository.*;
import com.lowagie.text.*;
import com.lowagie.text.Font;
import com.lowagie.text.pdf.PdfContentByte;
import com.lowagie.text.pdf.PdfWriter;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.awt.Color;
import java.io.FileOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.List;

@Service
@Slf4j
@RequiredArgsConstructor
public class CheckinCertificateService {

    private final EventTicketRepository ticketRepository;
    private final EventRepository eventRepository;
    private final CertificateRepository certificateRepository;
    private final CertificateJobRepository certificateJobRepository;
    private final EventService eventService;
    private final EmailService emailService;

    @Value("${fec.storage.dir:storage}")
    private String storageDir;

    @Value("${fec.frontend.url:http://localhost:3000}")
    private String frontendUrl;

    /**
     * Extracts the raw UUID ticket code from any supported QR format:
     * - Full web URL: https://.../checkin/<uuid> (or with query/trailing slash)
     * - Legacy prefix: FEC-TICKET:<uuid>
     * - Raw UUID: <uuid>
     */
    public String normalizeTicketCode(String rawTicketCode) {
        if (rawTicketCode == null || rawTicketCode.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Mã vé QR không được để trống.");
        }
        String code = rawTicketCode.trim();
        if (code.toUpperCase().startsWith("FEC-TICKET:")) {
            code = code.substring("FEC-TICKET:".length()).trim();
        } else {
            int checkinIdx = code.toLowerCase().indexOf("/checkin/");
            if (checkinIdx >= 0) {
                code = code.substring(checkinIdx + "/checkin/".length());
                int queryIdx = code.indexOf('?');
                if (queryIdx >= 0) code = code.substring(0, queryIdx);
                int hashIdx = code.indexOf('#');
                if (hashIdx >= 0) code = code.substring(0, hashIdx);
                code = code.replaceAll("/+$", "").trim();
            }
        }
        if (code.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Mã vé QR không hợp lệ.");
        }
        return code;
    }

    public Map<String, Object> getPublicTicketInfo(String rawTicketCode) {
        String code = normalizeTicketCode(rawTicketCode);
        EventTicket ticket = ticketRepository.findByTicketCode(code)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Mã vé QR không tồn tại hoặc không hợp lệ."));

        Map<String, Object> map = new LinkedHashMap<>();
        map.put("ticketCode", ticket.getTicketCode());
        map.put("valid", !"CANCELLED".equalsIgnoreCase(ticket.getStatus()));
        map.put("status", ticket.getStatus());
        map.put("attendeeName", ticket.getAttendeeName());
        map.put("attendeeEmailMasked", maskEmail(ticket.getAttendeeEmail()));
        map.put("studentId", ticket.getStudentId());
        map.put("eventId", ticket.getEvent().getId());
        map.put("eventTitle", ticket.getEvent().getTitle());
        map.put("eventCategory", ticket.getEvent().getCategory());
        map.put("eventDate", ticket.getEvent().getEventDate());
        map.put("eventTime", ticket.getEvent().getTimeRange());
        map.put("eventLocation", ticket.getEvent().getLocation());
        map.put("checkedInAt", ticket.getCheckedInAt());
        map.put("createdAt", ticket.getCreatedAt());
        return map;
    }

    private String maskEmail(String email) {
        if (email == null || !email.contains("@")) return "";
        int at = email.indexOf('@');
        if (at <= 2) return "***" + email.substring(at);
        return email.substring(0, 2) + "***" + email.substring(at);
    }

    /**
     * Real-time Idempotent QR Check-in API.
     * Scanning the same valid ticket multiple times safely returns 200 OK with alreadyCheckedIn=true.
     */
    @Transactional
    public Map<String, Object> checkInTicket(String rawTicketCode, User staffUser) {
        String code = normalizeTicketCode(rawTicketCode);

        EventTicket ticket = ticketRepository.findByTicketCode(code)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Mã vé QR không tồn tại hoặc không hợp lệ."));

        if ("CANCELLED".equalsIgnoreCase(ticket.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vé này đã bị hủy.");
        }

        boolean alreadyCheckedIn = "CHECKED_IN".equalsIgnoreCase(ticket.getStatus());
        if (!alreadyCheckedIn) {
            ticket.setStatus("CHECKED_IN");
            ticket.setCheckedInAt(LocalDateTime.now());
            ticket.setCheckedInBy(staffUser != null ? staffUser.getEmail() : "SYSTEM");
            ticket = ticketRepository.save(ticket);
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("status", alreadyCheckedIn ? "ALREADY_CHECKED_IN" : "CHECKED_IN");
        res.put("alreadyCheckedIn", alreadyCheckedIn);
        res.put("message", alreadyCheckedIn
                ? "Vé này đã được check-in trước đó (Idempotent)."
                : "Check-in thành công! Chào mừng " + ticket.getAttendeeName() + ".");
        res.put("ticket", eventService.toTicketDto(ticket));
        return res;
    }

    /**
     * Enqueue an async batch job to generate PDF certificates for all CHECKED_IN attendees of an event.
     */
    public CertificateJob enqueueBatchCertificateGeneration(Long eventId, CheckinCertificateService selfProxy) {
        if (!eventRepository.existsById(eventId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy sự kiện.");
        }

        List<EventTicket> checkedInTickets = ticketRepository.findByEventIdAndStatus(eventId, "CHECKED_IN");
        String jobId = "CERT-JOB-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

        CertificateJob job = CertificateJob.builder()
                .jobId(jobId)
                .eventId(eventId)
                .status("QUEUED")
                .totalCount(checkedInTickets.size())
                .processedCount(0)
                .build();
        job = certificateJobRepository.save(job);

        selfProxy.processCertificateJobAsync(jobId, eventId);
        return job;
    }

    @Async("fecTaskExecutor")
    public void processCertificateJobAsync(String jobId, Long eventId) {
        CertificateJob job = certificateJobRepository.findById(jobId).orElse(null);
        if (job == null) return;

        try {
            job.setStatus("PROCESSING");
            certificateJobRepository.save(job);

            List<EventTicket> checkedInTickets = ticketRepository.findByEventIdAndStatus(eventId, "CHECKED_IN");
            job.setTotalCount(checkedInTickets.size());
            int processed = 0;

            for (EventTicket ticket : checkedInTickets) {
                Certificate cert = generateSingleCertificateForTicket(ticket);
                processed++;
                job.setProcessedCount(processed);
                certificateJobRepository.save(job);

                // Notify attendee asynchronously via Email log / SMTP
                emailService.sendEmailSync(
                        cert.getRecipientEmail(),
                        "[FEC Certificate] Chứng nhận tham gia " + cert.getEventTitle(),
                        "Xin chào " + cert.getRecipientName() + ",\n\n"
                                + "Cảm ơn bạn đã tham gia sự kiện \"" + cert.getEventTitle() + "\".\n"
                                + "Mã xác thực chứng chỉ: " + cert.getVerifyCode() + "\n"
                                + "Tra cứu & tải chứng chỉ PDF tại: " + frontendUrl + "/verify/" + cert.getVerifyCode() + "\n\n"
                                + "FPTU English Club (FEC)"
                );
            }

            job.setStatus("COMPLETED");
            job.setCompletedAt(LocalDateTime.now());
            certificateJobRepository.save(job);
        } catch (Exception ex) {
            log.error("Batch certificate job {} failed", jobId, ex);
            job.setStatus("FAILED");
            job.setErrorMessage(ex.getMessage());
            job.setCompletedAt(LocalDateTime.now());
            certificateJobRepository.save(job);
        }
    }

    public Certificate generateSingleCertificateForTicket(EventTicket ticket) {
        Optional<Certificate> existing = certificateRepository.findByTicketId(ticket.getId());
        if (existing.isPresent()) {
            Certificate cert = existing.get();
            if (cert.getPdfPath() == null || !Files.exists(Paths.get(cert.getPdfPath()))) {
                String path = renderCertificatePdf(cert);
                cert.setPdfPath(path);
                cert = certificateRepository.save(cert);
            }
            return cert;
        }

        String verifyCode = "FEC-" + LocalDateTime.now().getYear() + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        Certificate cert = Certificate.builder()
                .verifyCode(verifyCode)
                .ticket(ticket)
                .eventId(ticket.getEvent().getId())
                .userId(ticket.getUser() != null ? ticket.getUser().getUserId() : null)
                .recipientName(ticket.getAttendeeName())
                .recipientEmail(ticket.getAttendeeEmail())
                .eventTitle(ticket.getEvent().getTitle())
                .eventDate(ticket.getEvent().getEventDate())
                .issuedAt(LocalDateTime.now())
                .build();

        String pdfPath = renderCertificatePdf(cert);
        cert.setPdfPath(pdfPath);
        return certificateRepository.save(cert);
    }

    public String renderCertificatePdf(Certificate cert) {
        try {
            Path dir = Paths.get(storageDir, "certificates").toAbsolutePath().normalize();
            Files.createDirectories(dir);
            Path pdfFile = dir.resolve(cert.getVerifyCode() + ".pdf");

            Document document = new Document(PageSize.A4.rotate(), 60, 60, 50, 50);
            PdfWriter writer = PdfWriter.getInstance(document, new FileOutputStream(pdfFile.toFile()));
            document.open();

            // Draw elegant FEC Crimson & Gold double border
            PdfContentByte canvas = writer.getDirectContent();
            float w = PageSize.A4.rotate().getWidth();
            float h = PageSize.A4.rotate().getHeight();

            canvas.setColorStroke(new Color(221, 43, 43));
            canvas.setLineWidth(4f);
            canvas.rectangle(24, 24, w - 48, h - 48);
            canvas.stroke();

            canvas.setColorStroke(new Color(217, 119, 6));
            canvas.setLineWidth(1.2f);
            canvas.rectangle(34, 34, w - 68, h - 68);
            canvas.stroke();

            // Header badge
            Font clubFont = new Font(Font.HELVETICA, 14, Font.BOLD, new Color(221, 43, 43));
            Paragraph club = new Paragraph("FPTU ENGLISH CLUB (FEC)  •  FPT UNIVERSITY HANOI", clubFont);
            club.setAlignment(Element.ALIGN_CENTER);
            club.setSpacingBefore(22);
            document.add(club);

            Font titleFont = new Font(Font.HELVETICA, 34, Font.BOLD, new Color(17, 24, 39));
            Paragraph title = new Paragraph("CERTIFICATE OF PARTICIPATION", titleFont);
            title.setAlignment(Element.ALIGN_CENTER);
            title.setSpacingBefore(18);
            document.add(title);

            Font subFont = new Font(Font.HELVETICA, 13, Font.ITALIC, new Color(107, 114, 128));
            Paragraph sub = new Paragraph("This official certificate is proudly presented to", subFont);
            sub.setAlignment(Element.ALIGN_CENTER);
            sub.setSpacingBefore(24);
            document.add(sub);

            Font nameFont = new Font(Font.HELVETICA, 30, Font.BOLD, new Color(185, 28, 28));
            Paragraph recipient = new Paragraph(safeAsciiFallback(cert.getRecipientName()), nameFont);
            recipient.setAlignment(Element.ALIGN_CENTER);
            recipient.setSpacingBefore(14);
            document.add(recipient);

            Font bodyFont = new Font(Font.HELVETICA, 14, Font.NORMAL, new Color(55, 65, 81));
            Paragraph body = new Paragraph("for active participation and valuable contribution in", bodyFont);
            body.setAlignment(Element.ALIGN_CENTER);
            body.setSpacingBefore(18);
            document.add(body);

            Font eventFont = new Font(Font.HELVETICA, 20, Font.BOLD, new Color(17, 24, 39));
            Paragraph eventPara = new Paragraph(safeAsciiFallback(cert.getEventTitle()), eventFont);
            eventPara.setAlignment(Element.ALIGN_CENTER);
            eventPara.setSpacingBefore(10);
            document.add(eventPara);

            String dateStr = cert.getEventDate() != null
                    ? cert.getEventDate().format(DateTimeFormatter.ofPattern("dd MMMM yyyy"))
                    : LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd MMMM yyyy"));
            Font metaFont = new Font(Font.HELVETICA, 12, Font.NORMAL, new Color(75, 85, 99));
            Paragraph meta = new Paragraph("Date: " + dateStr + "   |   Motto: Be Nice - Be Kind - Be Smart", metaFont);
            meta.setAlignment(Element.ALIGN_CENTER);
            meta.setSpacingBefore(14);
            document.add(meta);

            Font sigFont = new Font(Font.HELVETICA, 12, Font.BOLD, new Color(31, 41, 55));
            Paragraph sig = new Paragraph("Executive Board — FPTU English Club (FEC)", sigFont);
            sig.setAlignment(Element.ALIGN_CENTER);
            sig.setSpacingBefore(48);
            document.add(sig);

            Font verifyFont = new Font(Font.COURIER, 10, Font.NORMAL, new Color(107, 114, 128));
            Paragraph verify = new Paragraph(
                    "Verification Code: " + cert.getVerifyCode()
                            + "   •   Verify Online: " + frontendUrl + "/verify/" + cert.getVerifyCode(),
                    verifyFont
            );
            verify.setAlignment(Element.ALIGN_CENTER);
            verify.setSpacingBefore(22);
            document.add(verify);

            document.close();
            return pdfFile.toString();
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Không thể tạo file PDF chứng chỉ: " + ex.getMessage());
        }
    }

    public Path getCertificatePdfPath(String verifyCode) {
        Certificate cert = certificateRepository.findByVerifyCodeIgnoreCase(verifyCode)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chứng chỉ với mã: " + verifyCode));

        if (cert.getPdfPath() == null || !Files.exists(Paths.get(cert.getPdfPath()))) {
            String regenerated = renderCertificatePdf(cert);
            cert.setPdfPath(regenerated);
            certificateRepository.save(cert);
        }
        return Paths.get(cert.getPdfPath());
    }

    public Map<String, Object> verifyCertificatePublic(String code) {
        Certificate cert = certificateRepository.findByVerifyCodeIgnoreCase(code.trim())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Mã chứng chỉ không tồn tại trong hệ thống FEC."));
        return toCertificateDto(cert);
    }

    public CertificateJob getJobStatus(String jobId) {
        return certificateJobRepository.findById(jobId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tiến trình cấp chứng chỉ."));
    }

    public List<Map<String, Object>> getCertificatesByEvent(Long eventId) {
        return certificateRepository.findByEventIdOrderByIssuedAtDesc(eventId).stream()
                .map(this::toCertificateDto)
                .toList();
    }

    public List<Map<String, Object>> getMyCertificates(User user) {
        return certificateRepository.findByUserIdOrderByIssuedAtDesc(user.getUserId()).stream()
                .map(this::toCertificateDto)
                .toList();
    }

    public Map<String, Object> toCertificateDto(Certificate cert) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", cert.getId());
        map.put("verifyCode", cert.getVerifyCode());
        map.put("valid", true);
        map.put("recipientName", cert.getRecipientName());
        map.put("recipientEmail", cert.getRecipientEmail());
        map.put("eventId", cert.getEventId());
        map.put("eventTitle", cert.getEventTitle());
        map.put("eventDate", cert.getEventDate());
        map.put("issuedAt", cert.getIssuedAt());
        map.put("issuer", "FPTU English Club (FEC)");
        map.put("pdfUrl", "/api/certificates/" + cert.getVerifyCode() + "/pdf");
        map.put("verifyUrl", "/verify/" + cert.getVerifyCode());
        return map;
    }

    // Standard Helvetica PDF font handles Latin-1; normalize Vietnamese diacritics cleanly for crisp PDF typography
    private String safeAsciiFallback(String input) {
        if (input == null) return "";
        String normalized = java.text.Normalizer.normalize(input, java.text.Normalizer.Form.NFD);
        normalized = normalized.replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
        return normalized.replace('đ', 'd').replace('Đ', 'D');
    }
}
