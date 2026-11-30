"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, DeepLinkItem } from "@/lib/api";
import {
  Sparkles,
  Send,
  PenTool,
  MessageSquare,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import "./fec-modules.css";

interface ChatMsg {
  id: number;
  role: "USER" | "ASSISTANT";
  content: string;
  deepLinks?: DeepLinkItem[];
  createdAt?: string;
}

interface WritingReviewResult {
  wordCount: number;
  estimatedBand: number;
  scorePercent: number;
  issues: { category: string; detail: string; suggestion: string }[];
  feedback: string;
  deepLinks: DeepLinkItem[];
}

const QUICK_PROMPTS = [
  "Phân biệt Past Simple và Present Perfect kèm ví dụ dễ nhớ?",
  "Hướng dẫn cấu trúc P.E.E.L cho IELTS Speaking Part 2",
  "Cách trả lời phỏng vấn kỹ thuật IT bằng tiếng Anh theo khung STAR",
  "Sửa lỗi giúp mình câu: Yesterday i go to club and we discuss about very important topic.",
];

export default function TutorView() {
  const { user } = useAuth();
  const [tab, setTab] = useState<"chat" | "writing">("chat");
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  const [essayPrompt, setEssayPrompt] = useState(
    "Why is English proficiency pivotal for FPTU students in the AI era?"
  );
  const [essayText, setEssayText] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [reviewResult, setReviewResult] = useState<WritingReviewResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    apiFetch<ChatMsg[]>("/ai/history")
      .then(setMessages)
      .catch(() => {});
  }, [user]);

  const sendMessage = async (textToSend?: string) => {
    const msg = (textToSend ?? input).trim();
    if (!msg || !user || sending) return;
    setError("");
    setSending(true);
    setInput("");

    const optimistic: ChatMsg = { id: Date.now(), role: "USER", content: msg };
    setMessages((prev) => [...prev, optimistic]);

    try {
      const res = await apiFetch<{
        id: number;
        reply: string;
        deepLinks: DeepLinkItem[];
      }>("/ai/chat", {
        method: "POST",
        body: JSON.stringify({ message: msg }),
      });

      setMessages((prev) => [
        ...prev,
        {
          id: res.id || Date.now() + 1,
          role: "ASSISTANT",
          content: res.reply,
          deepLinks: res.deepLinks,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể kết nối AI Tutor.");
    } finally {
      setSending(false);
    }
  };

  const submitWritingReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!essayText.trim() || !user) return;
    setError("");
    setReviewing(true);
    try {
      const res = await apiFetch<WritingReviewResult>("/ai/review-writing", {
        method: "POST",
        body: JSON.stringify({ prompt: essayPrompt, essay: essayText }),
      });
      setReviewResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể chấm bài viết.");
    } finally {
      setReviewing(false);
    }
  };

  return (
    <section className="fec-section">
      <div className="fec-container" style={{ maxWidth: 1020 }}>
        <div className="fec-page-header">
          <span className="fec-badge">
            <Sparkles size={14} /> English Tutor AI 24/7 & Deep-Link
          </span>
          <h1 className="fec-title">
            Trợ Lý AI & <span className="accent">Điều Hướng Ôn Tập Thông Minh</span>
          </h1>
          <p className="fec-subtitle">
            Giải đáp tiếng Anh 24/7, sửa lỗi bài viết chi tiết (Gemini / OpenAI LLM) và tự động
            phân tích lỗ hổng kiến thức để gắn liên kết trực tiếp đến đúng tài liệu FEC cần ôn lại.
          </p>
        </div>

        {!user ? (
          <div className="fec-card" style={{ textAlign: "center", padding: "3rem" }}>
            <h3 style={{ fontSize: "1.25rem", fontWeight: 800, marginBottom: "0.5rem" }}>
              Đăng nhập để trò chuyện với Gia sư AI 24/7
            </h3>
            <p style={{ color: "#6b7280", marginBottom: "1.25rem" }}>
              Hệ thống sẽ lưu lịch sử học tập và phân tích lỗ hổng kiến thức cá nhân hóa theo kết
              quả làm Quiz của bạn.
            </p>
            <Link href="/login" className="fec-btn-primary">
              Đăng nhập ngay
            </Link>
          </div>
        ) : (
          <>
            <div className="fec-tabs" style={{ justifyContent: "center" }}>
              <button
                type="button"
                className={`fec-tab-btn ${tab === "chat" ? "active" : ""}`}
                onClick={() => setTab("chat")}
              >
                <MessageSquare size={16} /> Gia Sư Giải Đáp 24/7
              </button>
              <button
                type="button"
                className={`fec-tab-btn ${tab === "writing" ? "active" : ""}`}
                onClick={() => setTab("writing")}
              >
                <PenTool size={16} /> Sửa Lỗi Bài Viết (AI Writing Coach)
              </button>
            </div>

            {error && <div className="fec-alert error">{error}</div>}

            {tab === "chat" ? (
              <div className="fec-card" style={{ padding: "1.5rem" }}>
                <div
                  style={{
                    minHeight: 360,
                    maxHeight: 520,
                    overflowY: "auto",
                    display: "flex",
                    flexDirection: "column",
                    gap: "1rem",
                    paddingRight: "0.25rem",
                    marginBottom: "1rem",
                  }}
                >
                  {messages.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "2rem 1rem", color: "#6b7280" }}>
                      <Sparkles size={36} color="#dd2b2b" style={{ marginBottom: "0.75rem" }} />
                      <h3 style={{ color: "#111827", fontWeight: 800, marginBottom: "0.4rem" }}>
                        Chào {user.fullName || user.username}! Mình là FEC AI English Tutor.
                      </h3>
                      <p style={{ marginBottom: "1.25rem" }}>
                        Chọn nhanh một câu hỏi mẫu hoặc gõ bất kỳ thắc mắc tiếng Anh nào bên dưới:
                      </p>
                      <div style={{ display: "grid", gap: "0.5rem", maxWidth: 640, margin: "0 auto" }}>
                        {QUICK_PROMPTS.map((q) => (
                          <button
                            key={q}
                            type="button"
                            className="fec-btn-secondary"
                            style={{ justifyContent: "flex-start", textAlign: "left" }}
                            onClick={() => sendMessage(q)}
                          >
                            <Sparkles size={14} color="#dd2b2b" />
                            <span>{q}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    messages.map((m) => (
                      <div
                        key={m.id}
                        style={{
                          alignSelf: m.role === "USER" ? "flex-end" : "flex-start",
                          maxWidth: "85%",
                          background: m.role === "USER" ? "rgb(221, 43, 43)" : "#f8fafc",
                          color: m.role === "USER" ? "#ffffff" : "#1f2937",
                          border: m.role === "USER" ? "none" : "1px solid #e2e8f0",
                          padding: "0.95rem 1.15rem",
                          borderRadius: "1rem",
                        }}
                      >
                        <div className="fec-study-content" style={{ color: "inherit", fontSize: "0.94rem" }}>
                          {m.content}
                        </div>
                        {m.deepLinks && m.deepLinks.length > 0 && (
                          <div style={{ marginTop: "0.85rem", display: "grid", gap: "0.5rem" }}>
                            {m.deepLinks.map((dl) => (
                              <Link key={dl.materialId} href={dl.url} className="fec-deeplink-card">
                                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                  <BookOpen size={16} />
                                  <div>
                                    <div style={{ fontWeight: 800, fontSize: "0.86rem" }}>
                                      {dl.title}
                                    </div>
                                    <div style={{ fontSize: "0.75rem", opacity: 0.85 }}>
                                      {dl.reason || "Mở tài liệu FEC để ôn tập ngay"}
                                    </div>
                                  </div>
                                </div>
                                <ArrowRight size={16} />
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendMessage();
                  }}
                  style={{ display: "flex", gap: "0.6rem" }}
                >
                  <input
                    type="text"
                    className="fec-input"
                    placeholder="Hỏi ngữ pháp, từ vựng IELTS, sửa câu tiếng Anh..."
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                  />
                  <button type="submit" className="fec-btn-primary" disabled={sending || !input.trim()}>
                    <Send size={16} />
                    <span>{sending ? "Đang nghĩ..." : "Gửi"}</span>
                  </button>
                </form>
              </div>
            ) : (
              <div className="fec-grid-2">
                <form className="fec-card" onSubmit={submitWritingReview} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <h3 style={{ fontSize: "1.15rem", fontWeight: 800 }}>Nhập bài viết cần AI sửa lỗi</h3>
                  <div>
                    <label style={{ display: "block", fontWeight: 700, fontSize: "0.85rem", marginBottom: "0.35rem" }}>
                      Chủ đề / Đề bài (Prompt)
                    </label>
                    <input
                      type="text"
                      className="fec-input"
                      value={essayPrompt}
                      onChange={(e) => setEssayPrompt(e.target.value)}
                    />
                  </div>
                  <div>
                    <label style={{ display: "block", fontWeight: 700, fontSize: "0.85rem", marginBottom: "0.35rem" }}>
                      Đoạn văn / Bài luận tiếng Anh của bạn
                    </label>
                    <textarea
                      className="fec-textarea"
                      rows={9}
                      required
                      placeholder="Ví dụ: Yesterday i go to FPTU English Club and we discuss about very important topics for IT students. Success depend of daily practice..."
                      value={essayText}
                      onChange={(e) => setEssayText(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="fec-btn-primary" disabled={reviewing}>
                    <Sparkles size={16} />
                    <span>{reviewing ? "AI đang phân tích & chấm Band..." : "Chấm & Sửa Lỗi Bài Viết"}</span>
                  </button>
                </form>

                <div className="fec-card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <h3 style={{ fontSize: "1.15rem", fontWeight: 800 }}>Kết quả phân tích & Đề xuất tài liệu</h3>
                  {!reviewResult ? (
                    <div style={{ color: "#6b7280", padding: "2rem 0", textAlign: "center" }}>
                      Nhập bài viết bên trái và bấm <strong>Chấm & Sửa Lỗi</strong> để nhận đánh giá
                      Band IELTS, danh sách lỗi ngữ pháp/từ vựng và liên kết tài liệu ôn tập.
                    </div>
                  ) : (
                    <>
                      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                        <span className="fec-pill green">
                          <CheckCircle2 size={14} /> IELTS Band ~ {reviewResult.estimatedBand}
                        </span>
                        <span className="fec-pill blue">{reviewResult.wordCount} từ</span>
                        <span className="fec-pill amber">{reviewResult.issues.length} lỗi phát hiện</span>
                      </div>

                      <div
                        className="fec-study-content"
                        style={{
                          background: "#fafafa",
                          border: "1px solid #e5e7eb",
                          borderRadius: "0.75rem",
                          padding: "1rem",
                          fontSize: "0.9rem",
                        }}
                      >
                        {reviewResult.feedback}
                      </div>

                      {reviewResult.issues.length > 0 && (
                        <div style={{ display: "grid", gap: "0.5rem" }}>
                          {reviewResult.issues.map((iss, i) => (
                            <div
                              key={i}
                              style={{
                                background: "#fffbeb",
                                border: "1px solid #fde68a",
                                borderRadius: "0.65rem",
                                padding: "0.75rem",
                                fontSize: "0.85rem",
                              }}
                            >
                              <div style={{ fontWeight: 800, color: "#b45309", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                                <AlertCircle size={14} /> {iss.category}
                              </div>
                              <div>{iss.detail}</div>
                              <div style={{ color: "#065f46", fontWeight: 600, marginTop: "0.2rem" }}>
                                Gợi ý: {iss.suggestion}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {reviewResult.deepLinks.length > 0 && (
                        <div style={{ display: "grid", gap: "0.5rem" }}>
                          <div style={{ fontWeight: 800, fontSize: "0.9rem", color: "#dd2b2b" }}>
                            Tài liệu FEC đề xuất ôn bù đắp:
                          </div>
                          {reviewResult.deepLinks.map((dl) => (
                            <Link key={dl.materialId} href={dl.url} className="fec-deeplink-card">
                              <span style={{ fontWeight: 700, fontSize: "0.88rem" }}>{dl.title}</span>
                              <ArrowRight size={16} />
                            </Link>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
