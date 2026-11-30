package com.fec.backend.repository;

import com.fec.backend.model.QuizAttempt;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface QuizAttemptRepository extends JpaRepository<QuizAttempt, Long> {
    List<QuizAttempt> findByUserUserIdOrderBySubmittedAtDesc(Long userId);
    List<QuizAttempt> findByQuizIdAndUserUserIdOrderBySubmittedAtDesc(Long quizId, Long userId);
}
