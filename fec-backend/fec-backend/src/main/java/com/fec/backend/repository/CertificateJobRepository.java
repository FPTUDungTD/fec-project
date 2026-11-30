package com.fec.backend.repository;

import com.fec.backend.model.CertificateJob;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CertificateJobRepository extends JpaRepository<CertificateJob, String> {
    List<CertificateJob> findByEventIdOrderByCreatedAtDesc(Long eventId);
}
