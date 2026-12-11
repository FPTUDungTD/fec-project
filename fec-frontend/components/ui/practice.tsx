"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, DeepLinkItem } from "@/lib/api";
import {
  Clock,
  FileText,
  Target,
  Play,
  CheckCircle2,
  XCircle,
  Sparkles,
  BookOpen,
  ArrowRight,
  RotateCcw,
  Award,
  AlertTriangle,
} from "lucide-react";
import "./fec-modules.css";

interface QuizSummary {
  id: number;
  title: string;
  description: string;
  category: string;
  level: string;
  durationMinutes: number;
  passingScore: number;
  quizType: string;
  questionCount: number;
  bestScore?: number | null;
}

interface QuizQuestionItem {
  id: number;
  questionType: "MCQ" | "ESSAY";
  prompt: string;
  optionA?: string;
  optionB?: string;
  optionC?: string;
  optionD?: string;
  topicKey?: string;
  orderIndex: number;
}

interface QuizDetail extends QuizSummary {
  questions: QuizQuestionItem[];
}

interface BreakdownItem {
  questionId: number;
  questionType: string;
  prompt: string;
  userAnswer: string;
  isCorrect: boolean;
  correctOption?: string;
  explanation?: string;
  aiFeedback?: string;
  estimatedBand?: number;
  recommendedMaterial?: DeepLinkItem | null;
}

interface QuizSubmitResult {
  attemptId: number;
  quizId: number;
  quizTitle: string;
  score: number;
  passingScore: number;
  passed: boolean;
  correctCount: number;
  totalQuestions: number;
  timeSpentSeconds: number;
  aiFeedback: string;
  weakTopics: { topicKey: string; topicLabel: string; wrongCount: number }[];
  deepLinks: DeepLinkItem[];
  breakdown: BreakdownItem[];
}

export default function PracticeView() {
  const { user } = useAuth();
  const { locale } = useLanguage();
  const vi = locale === "vi";
  const router = useRouter();

  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeQuiz, setActiveQuiz] = useState<QuizDetail | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<QuizSubmitResult | null>(null);
  const [error, setError] = useState("");
  const startedAtRef = useRef<number>(0);

  const loadQuizzes = async () => {
    try {
      const data = await apiFetch<QuizSummary[]>("/quizzes");
      setQuizzes(data);
    } catch {
      setQuizzes([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuizzes();
  }, [user]);

  const handleSubmitQuiz = async (quizToSubmit?: QuizDetail) => {
    const target = quizToSubmit || activeQuiz;
    if (!target || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const spent = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const res = await apiFetch<QuizSubmitResult>(`/quizzes/${target.id}/submit`, {
        method: "POST",
        body: JSON.stringify({
          answers,
          timeSpentSeconds: spent,
        }),
      });
      setResult(res);
      setActiveQuiz(null);
      await loadQuizzes();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : vi ? "Không thể nộp bài." : "Could not submit quiz."
      );
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!activeQuiz) return;
    if (secondsLeft <= 0) {
      handleSubmitQuiz(activeQuiz);
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQuiz, secondsLeft]);

  const startQuiz = async (quizId: number) => {
    if (!user) {
      router.push("/login");
      return;
    }
    setError("");
    setResult(null);
    try {
      const detail = await apiFetch<QuizDetail>(`/quizzes/${quizId}`);
      setActiveQuiz(detail);
      setAnswers({});
      setSecondsLeft(detail.durationMinutes * 60);
      startedAtRef.current = Date.now();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : vi ? "Không thể mở đề thi." : "Could not load quiz."
      );
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  return (
    <section className="fec-section">
      <div className="fec-container">
        <div className="fec-page-header">
          <h1 className="fec-title">
            {vi ? (
              <>
                Luyện tập <span className="accent">Quiz</span>
              </>
            ) : (
              <>
                Quiz <span className="accent">Practice</span>
              </>
            )}
          </h1>
          <p className="fec-subtitle">
            {vi
              ? "Bài tập trắc nghiệm và viết ngắn có chấm điểm, giải thích và gợi ý ôn tập."
              : "Timed multiple-choice and short writing quizzes with instant grading and review links."}
          </p>
        </div>

        {error && <div className="fec-alert error">{error}</div>}

        {/* Active Quiz Runner */}
        {activeQuiz && (
          <div className="fec-card" style={{ maxWidth: 880, margin: "0 auto", padding: "2rem" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "1rem",
                paddingBottom: "1rem",
                marginBottom: "1.5rem",
                borderBottom: "1px solid #e5e7eb",
              }}
            >
              <div>
                <span className="fec-pill red">{activeQuiz.category}</span>
                <h2 style={{ fontSize: "1.35rem", fontWeight: 800, marginTop: "0.4rem" }}>
                  {activeQuiz.title}
                </h2>
              </div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  padding: "0.55rem 1.1rem",
                  borderRadius: "9999px",
                  background: secondsLeft < 60 ? "#fee2e2" : "#fef2f2",
                  color: "#b91c1c",
                  fontWeight: 800,
                  fontSize: "1.05rem",
                  border: "1px solid #fecaca",
                }}
              >
                <Clock size={18} />
                <span>{formatTimer(secondsLeft)}</span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
              {activeQuiz.questions.map((q, idx) => (
                <div
                  key={q.id}
                  style={{
                    padding: "1.25rem",
                    borderRadius: "0.85rem",
                    border: "1px solid #e5e7eb",
                    background: "#fafafa",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", marginBottom: "0.6rem" }}>
                    <span style={{ fontWeight: 800, color: "#dd2b2b", fontSize: "0.88rem" }}>
                      {vi ? `Câu ${idx + 1}` : `Question ${idx + 1}`} / {activeQuiz.questions.length}
                    </span>
                    <span className={`fec-pill ${q.questionType === "ESSAY" ? "amber" : "blue"}`}>
                      {q.questionType === "ESSAY"
                        ? vi
                          ? "Tự luận"
                          : "Essay"
                        : vi
                          ? "Trắc nghiệm"
                          : "Multiple choice"}
                    </span>
                  </div>
                  <p style={{ fontWeight: 700, fontSize: "1rem", color: "#111827", marginBottom: "1rem" }}>
                    {q.prompt}
                  </p>

                  {q.questionType === "ESSAY" ? (
                    <textarea
                      className="fec-textarea"
                      rows={5}
                      placeholder={
                        vi
                          ? "Nhập câu trả lời tiếng Anh của bạn (tối thiểu 40 từ)..."
                          : "Write your English response here (minimum 40 words)..."
                      }
                      value={answers[String(q.id)] || ""}
                      onChange={(e) =>
                        setAnswers((prev) => ({ ...prev, [String(q.id)]: e.target.value }))
                      }
                    />
                  ) : (
                    <div style={{ display: "grid", gap: "0.55rem" }}>
                      {(["A", "B", "C", "D"] as const).map((opt) => {
                        const text = q[`option${opt}` as keyof QuizQuestionItem] as string | undefined;
                        if (!text) return null;
                        const selected = answers[String(q.id)] === opt;
                        return (
                          <label
                            key={opt}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "0.75rem",
                              padding: "0.75rem 1rem",
                              borderRadius: "0.65rem",
                              border: selected ? "2px solid #dd2b2b" : "1px solid #d1d5db",
                              background: selected ? "#fef2f2" : "#ffffff",
                              cursor: "pointer",
                              fontWeight: selected ? 700 : 500,
                            }}
                          >
                            <input
                              type="radio"
                              name={`q-${q.id}`}
                              checked={selected}
                              onChange={() =>
                                setAnswers((prev) => ({ ...prev, [String(q.id)]: opt }))
                              }
                            />
                            <span style={{ fontWeight: 800, color: "#dd2b2b" }}>{opt}.</span>
                            <span>{text}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "1.75rem", gap: "1rem", flexWrap: "wrap" }}>
              <button
                type="button"
                className="fec-btn-secondary"
                onClick={() => setActiveQuiz(null)}
              >
                {vi ? "Hủy" : "Cancel"}
              </button>
              <button
                type="button"
                className="fec-btn-primary"
                disabled={submitting}
                onClick={() => handleSubmitQuiz()}
              >
                <CheckCircle2 size={17} />
                <span>
                  {submitting
                    ? vi
                      ? "Đang chấm bài..."
                      : "Grading..."
                    : vi
                      ? "Nộp bài"
                      : "Submit"}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Quiz Result + Knowledge Gap Deep-Links */}
        {!activeQuiz && result && (
          <div style={{ maxWidth: 920, margin: "0 auto", display: "flex", flexDirection: "column", gap: "1.5rem" }}>
            <div className="fec-card" style={{ padding: "2rem", textAlign: "center" }}>
              <span className={`fec-pill ${result.passed ? "green" : "red"}`}>
                {result.passed ? (vi ? "Đạt" : "Passed") : vi ? "Cần ôn thêm" : "Needs review"}
              </span>
              <h2 style={{ fontSize: "1.7rem", fontWeight: 900, margin: "0.65rem 0 0.3rem" }}>
                {result.quizTitle}
              </h2>
              <div style={{ fontSize: "3rem", fontWeight: 900, color: result.passed ? "#059669" : "#dd2b2b" }}>
                {result.score}%
              </div>
              <p style={{ color: "#4b5563", marginBottom: "1rem" }}>
                {vi ? "Đúng" : "Correct"}{" "}
                <strong>
                  {result.correctCount}/{result.totalQuestions}
                </strong>{" "}
                • {vi ? "Thời gian" : "Time"}: <strong>{formatTimer(result.timeSpentSeconds)}</strong>
              </p>

              <div
                style={{
                  textAlign: "left",
                  background: "#fafafa",
                  border: "1px solid #e5e7eb",
                  borderRadius: "0.75rem",
                  padding: "1rem 1.25rem",
                  marginBottom: "1.25rem",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", fontWeight: 800, color: "#dd2b2b", marginBottom: "0.4rem" }}>
                  <Sparkles size={16} /> {vi ? "Nhận xét" : "Feedback"}
                </div>
                <div className="fec-study-content" style={{ fontSize: "0.92rem" }}>
                  {result.aiFeedback}
                </div>
              </div>

              {result.deepLinks.length > 0 && (
                <div style={{ textAlign: "left", marginBottom: "1.25rem" }}>
                  <h3 style={{ fontSize: "1rem", fontWeight: 800, marginBottom: "0.65rem", display: "flex", alignItems: "center", gap: "0.45rem" }}>
                    <AlertTriangle size={17} color="#d97706" />{" "}
                    {vi ? "Tài liệu nên ôn lại" : "Recommended review"}
                  </h3>
                  <div style={{ display: "grid", gap: "0.6rem" }}>
                    {result.deepLinks.map((dl) => (
                      <Link key={dl.materialId} href={dl.url} className="fec-deeplink-card">
                        <div>
                          <div style={{ fontWeight: 800 }}>{dl.title}</div>
                          <div style={{ fontSize: "0.8rem", opacity: 0.85 }}>{dl.reason}</div>
                        </div>
                        <ArrowRight size={18} />
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "center", gap: "0.75rem", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="fec-btn-primary"
                  onClick={() => startQuiz(result.quizId)}
                >
                  <RotateCcw size={16} /> {vi ? "Làm lại" : "Retake"}
                </button>
                <button
                  type="button"
                  className="fec-btn-secondary"
                  onClick={() => setResult(null)}
                >
                  {vi ? "Chọn đề khác" : "All quizzes"}
                </button>
                <Link href="/dashboard" className="fec-btn-secondary">
                  {vi ? "Xem tiến độ" : "View progress"}
                </Link>
              </div>
            </div>

            {/* Detailed Question Breakdown */}
            <div className="fec-card">
              <h3 style={{ fontSize: "1.15rem", fontWeight: 800, marginBottom: "1rem" }}>
                {vi ? "Chi tiết từng câu" : "Question breakdown"}
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                {result.breakdown.map((b, idx) => (
                  <div
                    key={b.questionId}
                    style={{
                      padding: "1rem 1.2rem",
                      borderRadius: "0.75rem",
                      border: b.isCorrect ? "1px solid #a7f3d0" : "1px solid #fecaca",
                      background: b.isCorrect ? "#ecfdf5" : "#fef2f2",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontWeight: 800, marginBottom: "0.35rem" }}>
                      {b.isCorrect ? (
                        <CheckCircle2 size={18} color="#059669" />
                      ) : (
                        <XCircle size={18} color="#dc2626" />
                      )}
                      <span>
                        {vi ? `Câu ${idx + 1}` : `Q${idx + 1}`}: {b.prompt}
                      </span>
                    </div>
                    <p style={{ fontSize: "0.88rem", color: "#374151" }}>
                      <strong>{vi ? "Câu trả lời:" : "Your answer:"}</strong>{" "}
                      {b.userAnswer || (vi ? "(Bỏ trống)" : "(Blank)")}
                      {b.correctOption
                        ? `  |  ${vi ? "Đáp án đúng:" : "Correct:"} ${b.correctOption}`
                        : ""}
                      {b.estimatedBand
                        ? `  |  ${vi ? "Band ước lượng:" : "Est. band:"} ${b.estimatedBand}`
                        : ""}
                    </p>
                    {b.explanation && (
                      <p style={{ fontSize: "0.86rem", color: "#4b5563", marginTop: "0.35rem" }}>
                        <strong>{vi ? "Giải thích:" : "Explanation:"}</strong> {b.explanation}
                      </p>
                    )}
                    {b.aiFeedback && (
                      <div className="fec-study-content" style={{ fontSize: "0.86rem", marginTop: "0.5rem", background: "#ffffff", padding: "0.75rem", borderRadius: "0.5rem" }}>
                        {b.aiFeedback}
                      </div>
                    )}
                    {b.recommendedMaterial && (
                      <Link
                        href={b.recommendedMaterial.url}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.35rem",
                          marginTop: "0.55rem",
                          fontSize: "0.84rem",
                          fontWeight: 700,
                          color: "#b91c1c",
                        }}
                      >
                        <BookOpen size={14} /> {vi ? "Ôn lại:" : "Review:"}{" "}
                        {b.recommendedMaterial.title}
                        <ArrowRight size={13} />
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Quiz Catalog */}
        {!activeQuiz && !result && (
          <>
            {loading ? (
              <div className="fec-card" style={{ textAlign: "center", padding: "3rem" }}>
                {vi ? "Đang tải danh sách bài tập..." : "Loading quizzes..."}
              </div>
            ) : quizzes.length === 0 ? (
              <div className="fec-card" style={{ textAlign: "center", padding: "3rem" }}>
                <BookOpen size={36} color="#dd2b2b" style={{ margin: "0 auto 0.75rem" }} />
                <h3 style={{ fontSize: "1.1rem", fontWeight: 800, marginBottom: "0.35rem" }}>
                  {vi ? "Chưa có bài luyện tập nào" : "No quizzes available yet"}
                </h3>
                <p style={{ color: "#6b7280", fontSize: "0.92rem", marginBottom: "1rem" }}>
                  {vi
                    ? "Ban Chuyên môn sẽ sớm cập nhật bộ đề mới. Trong lúc đó bạn có thể luyện tập cùng Gia sư AI."
                    : "The Academic team will publish new quizzes soon. Meanwhile, practice with AI Tutor."}
                </p>
                <Link href="/tutor" className="fec-btn-primary">
                  <Sparkles size={15} />
                  <span>{vi ? "Luyện cùng Gia sư AI" : "Practice with AI Tutor"}</span>
                </Link>
              </div>
            ) : (
              <div className="fec-grid-2">
                {quizzes.map((q) => (
                  <article key={q.id} className="fec-card" style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                      <div style={{ display: "flex", gap: "0.4rem" }}>
                        <span className="fec-pill red">{q.category}</span>
                        <span className={`fec-pill ${q.quizType === "MIXED" ? "amber" : "blue"}`}>
                          {q.quizType}
                        </span>
                      </div>
                      <span className="fec-pill gray">{q.level}</span>
                    </div>

                    <h2 style={{ fontSize: "1.2rem", fontWeight: 800, color: "#111827" }}>
                      {q.title}
                    </h2>
                    <p style={{ fontSize: "0.92rem", color: "#4b5563", flex: 1 }}>
                      {q.description}
                    </p>

                    <div style={{ display: "flex", gap: "1rem", fontSize: "0.84rem", color: "#6b7280", flexWrap: "wrap", alignItems: "center" }}>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                        <Clock size={14} strokeWidth={2} />
                        {q.durationMinutes} {vi ? "phút" : "min"}
                      </span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                        <FileText size={14} strokeWidth={2} />
                        {q.questionCount} {vi ? "câu" : "questions"}
                      </span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                        <Target size={14} strokeWidth={2} />
                        {vi ? "Đạt:" : "Pass:"} {q.passingScore}%
                      </span>
                      {q.bestScore !== null && q.bestScore !== undefined && (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", color: "#059669", fontWeight: 700 }}>
                          <Award size={14} strokeWidth={2} />
                          {vi ? "Cao nhất:" : "Best:"} {q.bestScore}%
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      className="fec-btn-primary"
                      onClick={() => startQuiz(q.id)}
                    >
                      <Play size={16} />
                      <span>
                        {user
                          ? vi
                            ? "Bắt đầu làm bài"
                            : "Start quiz"
                          : vi
                            ? "Đăng nhập để làm bài"
                            : "Log in to start"}
                      </span>
                    </button>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
