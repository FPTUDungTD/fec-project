package com.fec.backend.repository;

import com.fec.backend.model.AiChatMessage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AiChatMessageRepository extends JpaRepository<AiChatMessage, Long> {
    List<AiChatMessage> findTop40ByUserIdOrderByCreatedAtAsc(Long userId);
}
