package com.fec.backend.controller;

import com.fec.backend.model.CertificateJob;
import com.fec.backend.model.User;
import com.fec.backend.service.CheckinCertificateService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class CheckinCertificateController {

    private final CheckinCertificateService checkinCertificateService;

    @PostMapping("/checkin")
    public ResponseEntity<Map<String, Object>> checkIn(
            @RequestBody Map<String, String> body,
            @AuthenticationPrincipal User staffUser
    ) {
        String code = body.getOrDefault("ticketCode", body.getOrDefault("qrPayload", ""));
        return ResponseEntity.ok(checkinCertificateService.checkInTicket(code, staffUser));
    }

    @PostMapping("/admin/events/{eventId}/certificates/generate")
    public ResponseEntity<CertificateJob> generateBatchCertificates(@PathVariable Long eventId) {
        return ResponseEntity.accepted().body(
                checkinCertificateService.enqueueBatchCertificateGeneration(eventId, checkinCertificateService)
        );
    }

    @GetMapping("/admin/certificate-jobs/{jobId}")
    public ResponseEntity<CertificateJob> getCertificateJob(@PathVariable String jobId) {
        return ResponseEntity.ok(checkinCertificateService.getJobStatus(jobId));
    }

    @GetMapping("/admin/events/{eventId}/certificates")
    public ResponseEntity<List<Map<String, Object>>> getEventCertificates(@PathVariable Long eventId) {
        return ResponseEntity.ok(checkinCertificateService.getCertificatesByEvent(eventId));
    }

    @GetMapping("/certificates/my")
    public ResponseEntity<List<Map<String, Object>>> getMyCertificates(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(checkinCertificateService.getMyCertificates(user));
    }

    @GetMapping("/certificates/{verifyCode}/pdf")
    public ResponseEntity<Resource> downloadCertificatePdf(@PathVariable String verifyCode) throws Exception {
        Path pdfPath = checkinCertificateService.getCertificatePdfPath(verifyCode);
        Resource resource = new UrlResource(pdfPath.toUri());
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + verifyCode + ".pdf\"")
                .body(resource);
    }

    @GetMapping("/public/verify/{code}")
    public ResponseEntity<Map<String, Object>> verifyPublic(@PathVariable String code) {
        return ResponseEntity.ok(checkinCertificateService.verifyCertificatePublic(code));
    }

    @GetMapping("/public/tickets/{code}")
    public ResponseEntity<Map<String, Object>> getPublicTicket(@PathVariable String code) {
        return ResponseEntity.ok(checkinCertificateService.getPublicTicketInfo(code));
    }
}
