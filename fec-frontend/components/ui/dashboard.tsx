"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, BACKEND_ORIGIN, DeepLinkItem } from "@/lib/api";
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarCheck,
  Download,
  ExternalLink,
  QrCode,
  ArrowRight,
  Sparkles,
  Ticket,
  X,
} from "lucide-react";
import "./fec-modules.css";

interface DashboardData {
  averageScore: number;
  totalQuizzesTaken: number;
  eventsRegistered: number;
  eventsCheckedIn: number;
  certificatesEarned: number;
  skillMastery: {
    category: string;
    label: string;
    attempts: number;
    averageScore: number;
    status: string;
  }[];
  weakTopics: string[];
  recommendedDeepLinks: DeepLinkItem[];
  gradebook: {
    attemptId: number;
    quizId: number;
    quizTitle: string;
    category: string;
    score: number;
    correctCount: number;
    totalQuestions: number;
    passed: boolean;
    timeSpentSeconds: number;
    submittedAt: string;
  }[];
}

interface TicketItem {
  id: number;
  ticketCode: string;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  eventLocation: string;
  status: string;
  checkedInAt?: string;
}

interface CertificateItem {
  id: number;
  verifyCode: string;
  recipientName: string;
  eventTitle: string;
  eventDate: string;
  issuedAt: string;
  pdfUrl: string;
  verifyUrl: string;
}

export default function DashboardView() {
  const { user, isLoading } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [certs, setCerts] = useState<CertificateItem[]>([]);
  const [activeTicket, setActiveTicket] = useState<TicketItem | null>(null);
  const [qrUrl, setQrUrl] = useState("");

  useEffect(() => {
    if (!user) return;
    Promise.all([
      apiFetch<DashboardData>("/dashboard/progress"),
      apiFetch<TicketItem[]>("/tickets/my"),
      apiFetch<CertificateItem[]>("/certificates/my"),
    ])
      .then(([d, t, c]) => {
        setData(d);
        setTickets(t);
        setCerts(c);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!activeTicket) {
      setQrUrl("");
      return;
    }
    QRCode.toDataURL(`FEC-TICKET:${activeTicket.ticketCode}`, { width: 220, margin: 2 })
      .then(setQrUrl)
      .catch(() => {});
  }, [activeTicket]);

  if (isLoading) {
    return (
      <section className="fec-section">
        <div className="fec-container">
          <div className="fec-card" style={{ textAlign: "center", padding: "3rem" }}>
            Đang tải dữ liệu cá nhân...
          </div>
        </div>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="fec-section">
        <div className="fec-container" style={{ maxWidth: 640 }}>
          <div className="fec-card" style={{ textAlign: "center", padding: "3rem" }}>
            <h2 style={{ fontWeight: 900, marginBottom: "0.5rem" }}>
              Đăng nhập để xem Sổ điểm & Tiến độ FEC
            </h2>
            <p style={{ color: "#6b7280", marginBottom: "1.25rem" }}>
              Theo dõi điểm Quiz theo từng kỹ năng, gợi ý ôn tập từ AI, vé QR sự kiện và chứng chỉ PDF của bạn.
            </p>
            <Link href="/login" className="fec-btn-primary">
              Đăng nhập ngay
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="fec-section">
      <div className="fec-container">
        <div className="fec-page-header" style={{ textAlign: "left", maxWidth: "100%", marginBottom: "1.5rem" }}>
          <span className="fec-badge">Sổ Điểm & Dashboard Tiến Độ Đa Kỹ Năng</span>
          <h1 className="fec-title" style={{ fontSize: "2rem" }}>
            Xin chào, <span className="accent">{user.fullName || user.username}</span>
          </h1>
          <p className="fec-subtitle" style={{ margin: 0 }}>
            Vai trò hiện tại: <strong>{user.role}</strong>
            {user.department ? ` • Ban ${user.department}` : ""} • Theo dõi toàn diện kết quả luyện tập, vé sự kiện QR và chứng chỉ điện tử.
          </p>
        </div>

        {/* Summary Stats */}
        <div className="fec-grid-4" style={{ marginBottom: "1.5rem" }}>
          <div className="fec-stat-card">
            <div>
              <div className="fec-stat-label">Điểm Trung Bình Quiz</div>
              <div className="fec-stat-value">{data ? `${data.averageScore}%` : "—"}</div>
            </div>
            <div className="fec-stat-icon">
              <BarChart3 size={22} />
            </div>
          </div>

          <div className="fec-stat-card">
            <div>
              <div className="fec-stat-label">Bài Quiz Đã Hoàn Thành</div>
              <div className="fec-stat-value">{data?.totalQuizzesTaken ?? 0}</div>
            </div>
            <div className="fec-stat-icon">
              <BookOpen size={22} />
            </div>
          </div>

          <div className="fec-stat-card">
            <div>
              <div className="fec-stat-label">Sự Kiện Đã Đăng Ký</div>
              <div className="fec-stat-value">{tickets.length}</div>
            </div>
            <div className="fec-stat-icon">
              <CalendarCheck size={22} />
            </div>
          </div>

          <div className="fec-stat-card">
            <div>
              <div className="fec-stat-label">Chứng Chỉ PDF Đã Nhận</div>
              <div className="fec-stat-value">{certs.length}</div>
            </div>
            <div className="fec-stat-icon">
              <Award size={22} />
            </div>
          </div>
        </div>

        {/* Skill Mastery + AI Deep-Link Recommendations */}
        <div className="fec-grid-2" style={{ marginBottom: "1.5rem" }}>
          <div className="fec-card">
            <h2 style={{ fontSize: "1.12rem", fontWeight: 800, marginBottom: "1rem" }}>
              Thống Kê Tiến Độ Theo Kỹ Năng Tiếng Anh
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
              {(data?.skillMastery || []).map((skill) => (
                <div key={skill.category}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.88rem", marginBottom: "0.3rem" }}>
                    <span style={{ fontWeight: 700 }}>{skill.label}</span>
                    <span style={{ color: "#4b5563", fontWeight: 700 }}>
                      {skill.attempts > 0 ? `${skill.averageScore}% (${skill.attempts} bài)` : "Chưa làm bài"}
                    </span>
                  </div>
                  <div className="fec-progress-track">
                    <div
                      className="fec-progress-fill"
                      style={{
                        width: `${skill.averageScore}%`,
                        background:
                          skill.averageScore >= 80
                            ? "#059669"
                            : skill.averageScore >= 60
                            ? "#f59e0b"
                            : "rgb(221, 43, 43)",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="fec-card">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.9rem" }}>
              <h2 style={{ fontSize: "1.12rem", fontWeight: 800, display: "flex", alignItems: "center", gap: "0.45rem" }}>
                <Sparkles size={18} color="#dd2b2b" /> AI Gợi Ý Tài Liệu Ôn Tập Bù Đắp
              </h2>
              <Link href="/tutor" style={{ fontSize: "0.82rem", fontWeight: 700, color: "#dd2b2b" }}>
                Hỏi Gia sư AI →
              </Link>
            </div>
            <div style={{ display: "grid", gap: "0.65rem" }}>
              {(data?.recommendedDeepLinks || []).map((dl) => (
                <Link key={dl.materialId} href={dl.url} className="fec-deeplink-card">
                  <div>
                    <div style={{ fontWeight: 800, fontSize: "0.9rem" }}>{dl.title}</div>
                    <div style={{ fontSize: "0.78rem", opacity: 0.85 }}>{dl.reason}</div>
                  </div>
                  <ArrowRight size={17} />
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Gradebook Table */}
        <div className="fec-card" style={{ marginBottom: "1.5rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", flexWrap: "wrap", gap: "0.5rem" }}>
            <h2 style={{ fontSize: "1.12rem", fontWeight: 800 }}>Sổ Điểm & Lịch Sử Làm Bài Quiz</h2>
            <Link href="/practice" className="fec-btn-primary" style={{ padding: "0.45rem 0.9rem", fontSize: "0.84rem" }}>
              + Làm Đề Mới
            </Link>
          </div>
          {!data || data.gradebook.length === 0 ? (
            <p style={{ color: "#6b7280", fontSize: "0.92rem" }}>
              Bạn chưa hoàn thành đề Quiz nào. Hãy vào mục <strong>Luyện tập</strong> để bắt đầu!
            </p>
          ) : (
            <div className="fec-table-wrap">
              <table className="fec-table">
                <thead>
                  <tr>
                    <th>Đề kiểm tra</th>
                    <th>Chủ đề</th>
                    <th>Kết quả</th>
                    <th>Điểm số</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {data.gradebook.map((row) => (
                    <tr key={row.attemptId}>
                      <td style={{ fontWeight: 700 }}>{row.quizTitle}</td>
                      <td>
                        <span className="fec-pill gray">{row.category}</span>
                      </td>
                      <td>
                        {row.correctCount}/{row.totalQuestions} câu
                      </td>
                      <td style={{ fontWeight: 800, color: row.passed ? "#059669" : "#dd2b2b" }}>
                        {row.score}%
                      </td>
                      <td>
                        <span className={`fec-pill ${row.passed ? "green" : "red"}`}>
                          {row.passed ? "ĐẠT" : "CẦN ÔN LẠI"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* My Event QR Tickets & Certificates */}
        <div className="fec-grid-2">
          <div className="fec-card">
            <h2 style={{ fontSize: "1.12rem", fontWeight: 800, marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.45rem" }}>
              <Ticket size={18} color="#dd2b2b" /> Vé QR Sự Kiện Của Tôi ({tickets.length})
            </h2>
            {tickets.length === 0 ? (
              <p style={{ color: "#6b7280", fontSize: "0.9rem" }}>
                Bạn chưa đăng ký sự kiện nào.{" "}
                <Link href="/event" style={{ color: "#dd2b2b", fontWeight: 700 }}>
                  Khám phá sự kiện ngay →
                </Link>
              </p>
            ) : (
              <div style={{ display: "grid", gap: "0.75rem" }}>
                {tickets.map((tk) => (
                  <div
                    key={tk.id}
                    style={{
                      border: "1px solid #e5e7eb",
                      borderRadius: "0.75rem",
                      padding: "0.9rem",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "0.75rem",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800, fontSize: "0.94rem" }}>{tk.eventTitle}</div>
                      <div style={{ fontSize: "0.8rem", color: "#6b7280" }}>
                        {tk.eventDate} • {tk.eventLocation}
                      </div>
                      <span
                        className={`fec-pill ${tk.status === "CHECKED_IN" ? "green" : "blue"}`}
                        style={{ marginTop: "0.35rem" }}
                      >
                        {tk.status}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="fec-btn-secondary"
                      onClick={() => setActiveTicket(tk)}
                    >
                      <QrCode size={15} /> Mã QR
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="fec-card">
            <h2 style={{ fontSize: "1.12rem", fontWeight: 800, marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.45rem" }}>
              <Award size={18} color="#059669" /> Chứng Chỉ Điện Tử (PDF) ({certs.length})
            </h2>
            {certs.length === 0 ? (
              <p style={{ color: "#6b7280", fontSize: "0.9rem" }}>
                Chứng chỉ sẽ được cấp tự động sau khi bạn check-in QR tại sự kiện của FEC.
              </p>
            ) : (
              <div style={{ display: "grid", gap: "0.75rem" }}>
                {certs.map((c) => (
                  <div
                    key={c.id}
                    style={{
                      border: "1px solid #a7f3d0",
                      background: "#ecfdf5",
                      borderRadius: "0.75rem",
                      padding: "0.9rem",
                    }}
                  >
                    <div style={{ fontWeight: 800, color: "#065f46" }}>{c.eventTitle}</div>
                    <div style={{ fontSize: "0.8rem", fontFamily: "monospace", color: "#047857", margin: "0.25rem 0 0.65rem" }}>
                      Mã xác thực: {c.verifyCode}
                    </div>
                    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                      <a
                        href={`${BACKEND_ORIGIN}${c.pdfUrl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="fec-btn-emerald"
                      >
                        <Download size={14} /> Tải PDF
                      </a>
                      <Link href={`/verify/${c.verifyCode}`} className="fec-btn-secondary">
                        <ExternalLink size={14} /> Trang Tra Cứu
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* QR Modal */}
      {activeTicket && (
        <div className="fec-modal-overlay" onClick={() => setActiveTicket(null)}>
          <div className="fec-modal" onClick={(e) => e.stopPropagation()} style={{ textAlign: "center" }}>
            <button
              type="button"
              onClick={() => setActiveTicket(null)}
              style={{ position: "absolute", top: 14, right: 14, border: "none", background: "#f3f4f6", borderRadius: "50%", width: 32, height: 32, cursor: "pointer" }}
            >
              <X size={16} />
            </button>
            <h3 style={{ fontWeight: 800, marginBottom: "0.5rem" }}>{activeTicket.eventTitle}</h3>
            {qrUrl && <img src={qrUrl} alt="QR Ticket" width={210} height={210} style={{ margin: "0.5rem auto" }} />}
            <div style={{ fontFamily: "monospace", fontWeight: 700, fontSize: "0.85rem", background: "#f8fafc", padding: "0.5rem", borderRadius: "0.5rem" }}>
              {activeTicket.ticketCode}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
