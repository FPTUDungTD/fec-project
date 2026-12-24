"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { getAccessToken } from "@/lib/api";
import {
  Compass,
  Sparkles,
  Send,
  X,
  RotateCcw,
  ArrowUpRight,
  Calendar,
  BookOpen,
  Award,
  LayoutDashboard,
  ShieldCheck,
  Users,
  ClipboardCheck,
  MessageSquare,
  Home,
  LogIn,
  UserPlus,
  CheckCircle2,
} from "lucide-react";
import "./AiNavigator.css";

interface NavSuggestion {
  path: string;
  label: string;
  description: string;
}

interface ChatItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  suggestions?: NavSuggestion[];
  navigatedTo?: string | null;
  provider?: "GEMINI" | "BUILTIN_FALLBACK";
  fallbackReason?: "MISSING_KEY" | "API_ERROR";
}

function getRouteIcon(path: string) {
  if (path === "/") return <Home size={15} strokeWidth={2.2} />;
  if (path.startsWith("/event")) return <Calendar size={15} strokeWidth={2.2} />;
  if (path.startsWith("/material")) return <BookOpen size={15} strokeWidth={2.2} />;
  if (path.startsWith("/practice")) return <ClipboardCheck size={15} strokeWidth={2.2} />;
  if (path.startsWith("/tutor")) return <Sparkles size={15} strokeWidth={2.2} />;
  if (path.startsWith("/verify")) return <Award size={15} strokeWidth={2.2} />;
  if (path.startsWith("/dashboard")) return <LayoutDashboard size={15} strokeWidth={2.2} />;
  if (path.startsWith("/admin")) return <ShieldCheck size={15} strokeWidth={2.2} />;
  if (path.startsWith("/activity")) return <MessageSquare size={15} strokeWidth={2.2} />;
  if (path.startsWith("/about")) return <Users size={15} strokeWidth={2.2} />;
  if (path.startsWith("/login")) return <LogIn size={15} strokeWidth={2.2} />;
  if (path.startsWith("/register") || path.startsWith("/apply")) {
    return <UserPlus size={15} strokeWidth={2.2} />;
  }
  return <Compass size={15} strokeWidth={2.2} />;
}

export default function AiNavigator() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isClubMember, isStaff, recruitment } = useAuth();
  const { locale } = useLanguage();

  const [open, setOpen] = useState(false);
  const [isNearFooter, setIsNearFooter] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [autoNavigate, setAutoNavigate] = useState(true);
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [activeProvider, setActiveProvider] = useState<"GEMINI" | "BUILTIN_FALLBACK" | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const msgCounterRef = useRef(0);

  const nextMsgId = (prefix: string) => {
    msgCounterRef.current += 1;
    return `${prefix}-${msgCounterRef.current}`;
  };

  const vi = locale === "vi";

  const hiddenRoutes = ["/login", "/register", "/forgot-password", "/reset-password", "/tutor", "/admin"];
  const isHiddenRoute = hiddenRoutes.some(
    (route) => pathname === route || pathname?.startsWith(`${route}/`)
  );

  const quickPrompts = useMemo(() => {
    if (isStaff) {
      return vi
        ? [
            "Mở trang Quản trị Admin",
            "Điểm danh QR sự kiện",
            "Tra cứu chứng chỉ",
            "Kho tài liệu học tập",
          ]
        : [
            "Open Admin Console",
            "Events & QR Check-in",
            "Verify Certificate",
            "Learning Materials",
          ];
    }
    if (isClubMember) {
      return vi
        ? [
            "Xem tiến độ & vé QR của tôi",
            "Luyện tập Quiz tiếng Anh",
            "Học cùng Gia sư AI",
            "Sự kiện sắp tới",
          ]
        : [
            "View my progress & QR tickets",
            "Practice English Quizzes",
            "Chat with AI Tutor",
            "Upcoming Events",
          ];
    }
    const guestPrompts = vi
      ? ["Sự kiện sắp tới", "Kho tài liệu IELTS", "Về CLB FEC"]
      : ["Upcoming Events", "IELTS Materials", "About FEC"];
    if (recruitment.recruitmentOpen) {
      guestPrompts.unshift(vi ? "Ứng tuyển thành viên" : "Apply to join FEC");
    }
    return guestPrompts;
  }, [isClubMember, isStaff, recruitment.recruitmentOpen, vi]);

  const greetingMessage = useMemo<ChatItem>(() => {
    const name = user?.fullName || user?.username;
    const content = vi
      ? `Chào${name ? ` ${name}` : ""}! Bạn muốn đi đến mục nào? Nhắn ví dụ *"sự kiện"*, *"luyện tập"* hoặc *"chứng chỉ"*.`
      : `Hi${name ? ` ${name}` : ""}! Where would you like to go? Try *"events"*, *"practice"*, or *"verify"*.`;

    return {
      id: "welcome",
      role: "assistant",
      content,
    };
  }, [user?.fullName, user?.username, vi]);

  const displayedMessages = messages.length === 0 ? [greetingMessage] : [greetingMessage, ...messages];

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
      inputRef.current?.focus();
    }
  }, [open, messages, loading]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Keep comfortable clearance above the dark footer so the Guide FAB never crowds its top border
  useEffect(() => {
    if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") return;
    const footerEl = document.querySelector("footer.Footer");
    if (!footerEl) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsNearFooter(entry.isIntersecting);
        }
      },
      { threshold: 0.02 }
    );
    observer.observe(footerEl);
    return () => observer.disconnect();
  }, [pathname]);

  const navigateTo = (path: string) => {
    if (!path || !path.startsWith("/")) return;
    router.push(path);
  };

  const sendPrompt = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    const userMsg: ChatItem = {
      id: nextMsgId("u"),
      role: "user",
      content: text,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const token = getAccessToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetch("/api/ai-navigator", {
        method: "POST",
        headers,
        body: JSON.stringify({
          message: text,
          locale,
          role: user?.role || "GUEST",
          currentPath: pathname || "/",
          recruitmentOpen: recruitment.recruitmentOpen,
          history: messages.slice(-6).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Request failed");
      }

      const provider: "GEMINI" | "BUILTIN_FALLBACK" =
        data.provider === "GEMINI" ? "GEMINI" : "BUILTIN_FALLBACK";
      setActiveProvider(provider);

      const shouldJump =
        autoNavigate &&
        Boolean(data.autoNavigate) &&
        typeof data.targetPath === "string" &&
        data.targetPath.startsWith("/") &&
        data.targetPath !== pathname;

      const assistantMsg: ChatItem = {
        id: nextMsgId("a"),
        role: "assistant",
        content:
          typeof data.reply === "string" && data.reply.trim()
            ? data.reply.trim()
            : vi
              ? "Mình đã tìm thấy trang phù hợp cho bạn:"
              : "Here are the best pages for you:",
        suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
        navigatedTo: shouldJump ? data.targetPath : null,
        provider,
        fallbackReason: data.fallbackReason,
      };

      setMessages((prev) => [...prev, assistantMsg]);

      if (shouldJump && data.targetPath) {
        setTimeout(() => {
          navigateTo(data.targetPath);
        }, 420);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: nextMsgId("err"),
          role: "assistant",
          content: vi
            ? "Xin lỗi, kết nối tới trợ lý AI tạm gián đoạn. Bạn thử lại sau giây lát nhé!"
            : "Sorry, the AI assistant is temporarily unavailable. Please try again in a moment!",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendPrompt(input);
  };

  const renderFormattedText = (text: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={idx}>{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith("*") && part.endsWith("*")) {
        return <em key={idx}>{part.slice(1, -1)}</em>;
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  if (isHiddenRoute) {
    return null;
  }

  return (
    <div className={`ai-nav-root ${isNearFooter && !open ? "is-above-footer" : ""}`}>
      {open ? (
        <section
          className="ai-nav-panel"
          role="dialog"
          aria-label={vi ? "Trợ lý AI điều hướng FEC" : "FEC AI Navigation Assistant"}
        >
          {/* Header */}
          <div className="ai-nav-header">
            <div className="ai-nav-header-info">
              <div className="ai-nav-avatar">
                <Sparkles size={19} strokeWidth={2.2} />
              </div>
              <div>
                <div className="ai-nav-title">
                  {vi ? "Trợ lý điều hướng" : "Navigation Guide"}
                </div>
                <div className="ai-nav-subtitle">
                  <span className="ai-nav-dot" />
                  <span>
                    {activeProvider === "GEMINI"
                      ? vi
                        ? "Trực tuyến"
                        : "Online"
                      : vi
                        ? "Sẵn sàng hỗ trợ"
                        : "Ready to help"}
                  </span>
                </div>
              </div>
            </div>

            <div className="ai-nav-header-actions">
              <button
                type="button"
                className="ai-nav-icon-btn"
                onClick={() => setMessages([])}
                title={vi ? "Làm mới cuộc trò chuyện" : "Clear chat"}
                aria-label={vi ? "Làm mới cuộc trò chuyện" : "Clear chat"}
              >
                <RotateCcw size={15} />
              </button>
              <button
                type="button"
                className="ai-nav-icon-btn"
                onClick={() => setOpen(false)}
                title={vi ? "Đóng trợ lý" : "Close assistant"}
                aria-label={vi ? "Đóng trợ lý" : "Close assistant"}
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Quick Suggestion Chips */}
          <div className="ai-nav-quickbar">
            {quickPrompts.map((chip) => (
              <button
                key={chip}
                type="button"
                className="ai-nav-chip"
                onClick={() => sendPrompt(chip)}
                disabled={loading}
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Chat Messages */}
          <div className="ai-nav-messages">
            {displayedMessages.map((msg) => (
              <div key={msg.id} className={`ai-nav-msg ${msg.role}`}>
                <div className="ai-nav-bubble">{renderFormattedText(msg.content)}</div>

                {msg.navigatedTo && (
                  <div className="ai-nav-routed-pill">
                    <CheckCircle2 size={13} />
                    <span>
                      {vi
                        ? `Đã chuyển đến ${msg.navigatedTo}`
                        : `Navigated to ${msg.navigatedTo}`}
                    </span>
                  </div>
                )}

                {msg.suggestions && msg.suggestions.length > 0 && (
                  <div className="ai-nav-suggestions">
                    {msg.suggestions.map((s) => (
                      <button
                        key={s.path}
                        type="button"
                        className="ai-nav-route-card"
                        onClick={() => navigateTo(s.path)}
                      >
                        <div className="ai-nav-route-left">
                          <span className="ai-nav-route-icon">{getRouteIcon(s.path)}</span>
                          <div>
                            <div className="ai-nav-route-label">{s.label}</div>
                            <div className="ai-nav-route-desc">{s.description}</div>
                          </div>
                        </div>
                        <ArrowUpRight size={16} className="ai-nav-route-arrow" />
                      </button>
                    ))}
                  </div>
                )}

                {msg.role === "assistant" && msg.provider && (
                  <div className="ai-nav-provider-tag">
                    <Sparkles size={10} />
                    <span>
                      {msg.provider === "GEMINI"
                        ? "Powered by Google Gemini"
                        : msg.fallbackReason === "API_ERROR"
                          ? vi
                            ? "Chế độ điều hướng nhanh (Gemini tạm gián đoạn)"
                            : "Smart Fallback (Gemini temporarily unavailable)"
                          : vi
                            ? "Chế độ điều hướng nhanh (chưa cấu hình GEMINI_API_KEY)"
                            : "Smart Fallback (GEMINI_API_KEY not set)"}
                    </span>
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="ai-nav-msg assistant">
                <div className="ai-nav-typing" aria-label="Loading">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Footer Input */}
          <div className="ai-nav-footer">
            <div className="ai-nav-toggle-row">
              <label className="ai-nav-toggle-label">
                <input
                  type="checkbox"
                  checked={autoNavigate}
                  onChange={(e) => setAutoNavigate(e.target.checked)}
                />
                <span>{vi ? "Tự động chuyển trang" : "Auto-navigate"}</span>
              </label>
              <span>{pathname || "/"}</span>
            </div>

            <form className="ai-nav-form" onSubmit={handleSubmit}>
              <input
                ref={inputRef}
                type="text"
                className="ai-nav-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  vi
                    ? "Bạn muốn tới trang nào? (VD: sự kiện, quiz...)"
                    : "Where do you want to go? (e.g. events, quiz...)"
                }
                disabled={loading}
              />
              <button
                type="submit"
                className="ai-nav-send"
                disabled={loading || !input.trim()}
                aria-label={vi ? "Gửi" : "Send"}
              >
                <Send size={16} />
              </button>
            </form>
          </div>
        </section>
      ) : (
        <button
          type="button"
          className="ai-nav-fab"
          onClick={() => setOpen(true)}
          aria-label={vi ? "Mở trợ lý điều hướng" : "Open navigation guide"}
        >
          <span className="ai-nav-fab-icon">
            <Compass size={17} strokeWidth={2.2} />
          </span>
          <span className="ai-nav-fab-text">{vi ? "Trợ lý" : "Guide"}</span>
        </button>
      )}
    </div>
  );
}
