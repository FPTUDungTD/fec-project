package com.fec.backend.repository;

import com.fec.backend.model.Certificate;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CertificateRepository extends JpaRepository<Certificate, Long> {
    Optional<Certificate> findByVerifyCodeIgnoreCase(String verifyCode);
    Optional<Certificate> findByTicketId(Long ticketId);
    List<Certificate> findByUserIdOrderByIssuedAtDesc(Long userId);
    List<Certificate> findByEventIdOrderByIssuedAtDesc(Long eventId);
}
