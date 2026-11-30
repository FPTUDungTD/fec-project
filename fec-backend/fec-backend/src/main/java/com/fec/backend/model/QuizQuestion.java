package com.fec.backend.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "quiz_questions")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class QuizQuestion {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "quiz_id", nullable = false)
    @JsonIgnore
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private Quiz quiz;

    // MCQ or ESSAY
    @Column(name = "question_type", nullable = false, length = 20)
    private String questionType;

    @Column(name = "prompt", nullable = false, columnDefinition = "TEXT")
    private String prompt;

    @Column(name = "option_a", length = 400)
    private String optionA;

    @Column(name = "option_b", length = 400)
    private String optionB;

    @Column(name = "option_c", length = 400)
    private String optionC;

    @Column(name = "option_d", length = 400)
    private String optionD;

    // "A", "B", "C", "D" for MCQ
    @Column(name = "correct_option", length = 10)
    private String correctOption;

    @Column(name = "explanation", columnDefinition = "TEXT")
    private String explanation;

    // Topic key for knowledge-gap analysis & AI deep-link mapping
    @Column(name = "topic_key", length = 80)
    private String topicKey;

    @Column(name = "recommended_material_id")
    private Long recommendedMaterialId;

    @Column(name = "order_index", nullable = false)
    private int orderIndex;
}
