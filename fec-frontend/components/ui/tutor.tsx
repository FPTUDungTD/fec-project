"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, DeepLinkItem } from "@/lib/api";
import {
  Sparkles,
  Send,
  PenTool,
  MessageSquare,
  ArrowRight,
  ArrowLeft,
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

export default function TutorView() {
  const { user } = useAuth();
  const { locale } = useLanguage();
  const vi = locale === "vi";
  const router = useRouter();

  const [tab, setTab] = useState<"chat" | "writing">("chat");
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  const [essayPrompt, setEssayPrompt] = useState(
    "Why is English proficiency important for university students in the AI era?"
  );
  const [essayText, setEssayText] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [reviewResult, setReviewResult] = useState<WritingReviewResult | null>(null);
  const [error, setError] = useState("");

  const quickPrompts = vi
    ? [
        "Phân biệt Past Simple và Present Perfect kèm ví dụ",
        "Cấu trúc P.E.E.L cho IELTS Speaking Part 2",
        "Cách trả lời phỏng vấn IT bằng tiếng Anh theo khung STAR",
        "Sửa câu: Yesterday i go to club and we discuss about very important topic.",
      ]
    : [
        "Explain Past Simple vs Present Perfect with examples",
        "How to use the P.E.E.L structure in IELTS Speaking Part 2",
        "How to answer IT interview questions using STAR",
        "Correct this: Yesterday i go to club and we discuss about very important topic.",
      ];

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
      setError(
        err instanceof Error
          ? err.message
          : vi
            ? "Không thể kết nối gia sư AI."
            : "Could not reach AI Tutor."
      );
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
      setError(
        err instanceof Error
          ? err.message
          : vi
            ? "Không thể chấm bài viết."
            : "Could not review writing."
      );
    } finally {
      setReviewing(false);
    }
  };

  return (
    <section className="fec-section">
      <div className="fec-container" style={{ maxWidth: 1020 }}>
        <div className="fec-page-header">
          <h1 className="fec-title">
            {vi ? (
              <>
                Gia sư <span className="accent">AI</span>
              </>
            ) : (
              <>
                AI <span className="accent">Tutor</span>
              </>
            )}
          </h1>
          <p className="fec-subtitle">
            {vi
              ? "Hỏi đáp ngữ pháp, sửa bài viết và nhận gợi ý tài liệu ôn tập."
              : "Ask grammar questions, review your writing, and get study suggestions."}
          </p>
        </div>

        {!user ? (
          <div className="fec-card" style={{ textAlign: "center", padding: "3rem", maxWidth: 560, margin: "0 auto" }}>
            <h3 style={{ fontSize: "1.2rem", fontWeight: 800, marginBottom: "0.5rem" }}>
              {vi ? "Đăng nhập để sử dụng Gia sư AI" : "Log in to use AI Tutor"}
            </h3>
            <p style={{ color: "#6b7280", marginBottom: "1.35rem", fontSize: "0.92rem" }}>
              {vi
                ? "Lưu lịch sử hội thoại và nhận gợi ý ôn tập theo tiến độ của bạn."
                : "Save your chat history and get study recommendations based on your progress."}
            </p>
            <div style={{ display: "flex", justifyContent: "center", gap: "0.65rem", flexWrap: "wrap" }}>
              <button type="button" className="fec-btn-secondary" onClick={() => router.back()}>
                <ArrowLeft size={15} />
                <span>{vi ? "Quay lại" : "Go back"}</span>
              </button>
              <Link href="/login" className="fec-btn-primary">
                {vi ? "Đăng nhập" : "Log in"}
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="fec-tabs" style={{ justifyContent: "center" }}>
              <button
                type="button"
                className={`fec-tab-btn ${tab === "chat" ? "active" : ""}`}
                onClick={() => setTab("chat")}
              >
                <MessageSquare size={16} /> {vi ? "Hỏi đáp" : "Chat"}
              </button>
              <button
                type="button"
                className={`fec-tab-btn ${tab === "writing" ? "active" : ""}`}
                onClick={() => setTab("writing")}
              >
                <PenTool size={16} /> {vi ? "Sửa bài viết" : "Writing Review"}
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
                      <Sparkles size={32} color="#dd2b2b" style={{ margin: "0 auto 0.75rem" }} />
                      <h3 style={{ color: "#111827", fontWeight: 800, marginBottom: "0.35rem" }}>
                        {vi
                          ? `Chào ${user.fullName || user.username}`
                          : `Hi ${user.fullName || user.username}`}
                      </h3>
                      <p style={{ marginBottom: "1.25rem", fontSize: "0.9rem" }}>
                        {vi
                          ? "Chọn một gợi ý hoặc đặt câu hỏi tiếng Anh bên dưới."
                          : "Pick a prompt or ask any English question below."}
                      </p>
                      <div style={{ display: "grid", gap: "0.5rem", maxWidth: 640, margin: "0 auto" }}>
                        {quickPrompts.map((q) => (
                          <button
                            key={q}
                            type="button"
                            className="fec-btn-secondary"
                            style={{ justifyContent: "flex-start", textAlign: "left" }}
                            onClick={() => sendMessage(q)}
                          >
                            <MessageSquare size={14} color="#dd2b2b" style={{ flexShrink: 0 }} />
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
                                      {dl.reason || (vi ? "Xem tài liệu ôn tập" : "Open study guide")}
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
                    placeholder={
                      vi
                        ? "Hỏi ngữ pháp, từ vựng hoặc nhờ sửa câu..."
                        : "Ask about grammar, vocabulary, or sentence correction..."
                    }
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                  />
                  <button type="submit" className="fec-btn-primary" disabled={sending || !input.trim()}>
                    <Send size={16} />
                    <span>{sending ? (vi ? "Đang gửi..." : "Sending...") : vi ? "Gửi" : "Send"}</span>
                  </button>
                </form>
              </div>
            ) : (
              <div className="fec-grid-2">
                <form className="fec-card" onSubmit={submitWritingReview} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <h3 style={{ fontSize: "1.1rem", fontWeight: 800 }}>
                    {vi ? "Bài viết của bạn" : "Your writing"}
                  </h3>
                  <div>
                    <label style={{ display: "block", fontWeight: 700, fontSize: "0.85rem", marginBottom: "0.35rem" }}>
                      {vi ? "Chủ đề / Đề bài" : "Topic / Prompt"}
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
                      {vi ? "Nội dung bài viết" : "Your essay"}
                    </label>
                    <textarea
                      className="fec-textarea"
                      rows={9}
                      required
                      placeholder={
                        vi
                          ? "Nhập đoạn văn hoặc bài luận tiếng Anh của bạn..."
                          : "Paste or write your English paragraph or essay..."
                      }
                      value={essayText}
                      onChange={(e) => setEssayText(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="fec-btn-primary" disabled={reviewing}>
                    <PenTool size={16} />
                    <span>
                      {reviewing
                        ? vi
                          ? "Đang phân tích..."
                          : "Analyzing..."
                        : vi
                          ? "Chấm & sửa lỗi"
                          : "Review writing"}
                    </span>
                  </button>
                </form>

                <div className="fec-card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <h3 style={{ fontSize: "1.1rem", fontWeight: 800 }}>
                    {vi ? "Kết quả đánh giá" : "Review result"}
                  </h3>
                  {!reviewResult ? (
                    <div style={{ color: "#6b7280", padding: "2rem 0", textAlign: "center", fontSize: "0.9rem" }}>
                      {vi
                        ? "Nhập bài viết và bấm Chấm & sửa lỗi để xem nhận xét."
                        : "Submit your writing to see band estimate, issues, and suggestions."}
                    </div>
                  ) : (
                    <>
                      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                        <span className="fec-pill green">
                          <CheckCircle2 size={14} /> IELTS Band ~ {reviewResult.estimatedBand}
                        </span>
                        <span className="fec-pill blue">
                          {reviewResult.wordCount} {vi ? "từ" : "words"}
                        </span>
                        <span className="fec-pill amber">
                          {reviewResult.issues.length} {vi ? "lỗi" : "issues"}
                        </span>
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
                                {vi ? "Gợi ý:" : "Suggestion:"} {iss.suggestion}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {reviewResult.deepLinks.length > 0 && (
                        <div style={{ display: "grid", gap: "0.5rem" }}>
                          <div style={{ fontWeight: 800, fontSize: "0.9rem", color: "#dd2b2b" }}>
                            {vi ? "Tài liệu gợi ý:" : "Recommended materials:"}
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
