"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, AuthUser, BACKEND_ORIGIN, DeepLinkItem, resolveMediaUrl } from "@/lib/api";
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarCheck,
  Camera,
  Download,
  ExternalLink,
  Pencil,
  QrCode,
  ArrowRight,
  Save,
  Sparkles,
  Ticket,
  Trash2,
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
  const { user, isLoading, updateUser } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [certs, setCerts] = useState<CertificateItem[]>([]);
  const [activeTicket, setActiveTicket] = useState<TicketItem | null>(null);
  const [qrUrl, setQrUrl] = useState("");

  // Profile & Avatar state
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    fullName: "",
    username: "",
    studentId: "",
    phone: "",
    department: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [profileBanner, setProfileBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!user) return;
    setProfileForm({
      fullName: user.fullName || "",
      username: user.username || "",
      studentId: user.studentId || "",
      phone: user.phone || "",
      department: user.department || "",
    });
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileBanner(null);
    setSavingProfile(true);
    try {
      const updated = await apiFetch<AuthUser>("/auth/profile", {
        method: "PUT",
        body: JSON.stringify(profileForm),
      });
      updateUser(updated);
      setProfileBanner({ type: "success", text: "Đã cập nhật thông tin cá nhân thành công!" });
      setEditingProfile(false);
    } catch (err) {
      setProfileBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Không thể cập nhật thông tin cá nhân.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setProfileBanner({ type: "error", text: "Ảnh đại diện không được vượt quá 5MB." });
      e.target.value = "";
      return;
    }

    setProfileBanner(null);
    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const updated = await apiFetch<AuthUser>("/auth/avatar", {
        method: "POST",
        body: formData,
      });
      updateUser(updated);
      setProfileBanner({ type: "success", text: "Đã cập nhật ảnh đại diện mới!" });
    } catch (err) {
      setProfileBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Không thể tải ảnh đại diện.",
      });
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  };

  const handleRemoveAvatar = async () => {
    if (!confirm("Xóa ảnh đại diện hiện tại?")) return;
    setProfileBanner(null);
    setUploadingAvatar(true);
    try {
      const updated = await apiFetch<AuthUser>("/auth/avatar", { method: "DELETE" });
      updateUser(updated);
      setProfileBanner({ type: "success", text: "Đã xóa ảnh đại diện." });
    } catch (err) {
      setProfileBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Không thể xóa ảnh đại diện.",
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const getInitials = (name?: string | null) => {
    const clean = (name || "U").trim();
    const parts = clean.split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
  };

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

  const resolvedAvatar = resolveMediaUrl(user.avatarUrl);

  return (
    <section className="fec-section">
      <div className="fec-container">
        {/* Profile Header Card */}
        <div
          className="fec-card"
          style={{
            marginBottom: "1.5rem",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "1.25rem",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "1.15rem", flexWrap: "wrap" }}>
            <div style={{ position: "relative", width: 78, height: 78, flexShrink: 0 }}>
              {resolvedAvatar ? (
                <img
                  src={resolvedAvatar}
                  alt={user.fullName || user.username}
                  style={{
                    width: 78,
                    height: 78,
                    borderRadius: "50%",
                    objectFit: "cover",
                    border: "3px solid #fee2e2",
                    display: "block",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 78,
                    height: 78,
                    borderRadius: "50%",
                    background: "linear-gradient(135deg, rgb(221, 43, 43), rgb(185, 28, 28))",
                    color: "#ffffff",
                    fontWeight: 900,
                    fontSize: "1.55rem",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    border: "3px solid #fee2e2",
                  }}
                >
                  {getInitials(user.fullName || user.username)}
                </div>
              )}
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={uploadingAvatar}
                title="Đổi ảnh đại diện"
                style={{
                  position: "absolute",
                  right: -2,
                  bottom: -2,
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  border: "2px solid #ffffff",
                  background: "#111827",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: uploadingAvatar ? "wait" : "pointer",
                  boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
                }}
              >
                <Camera size={13} />
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleAvatarChange}
                style={{ display: "none" }}
              />
            </div>

            <div>
              <span className="fec-badge" style={{ marginBottom: "0.35rem" }}>
                Hồ Sơ Cá Nhân & Dashboard Tiến Độ
              </span>
              <h1 className="fec-title" style={{ fontSize: "1.75rem", marginBottom: "0.25rem", textAlign: "left" }}>
                Xin chào, <span className="accent">{user.fullName || user.username}</span>
              </h1>
              <p className="fec-subtitle" style={{ margin: 0, textAlign: "left", fontSize: "0.9rem" }}>
                <strong>@{user.username}</strong> • {user.email} • Vai trò: <strong>{user.role}</strong>
                {user.studentId ? ` • MSSV: ${user.studentId}` : ""}
                {user.department ? ` • Ban ${user.department}` : ""}
                {user.phone ? ` • ${user.phone}` : ""}
              </p>
            </div>
          </div>

          <div style={{ display: "flex", gap: "0.55rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className={editingProfile ? "fec-btn-secondary" : "fec-btn-primary"}
              onClick={() => {
                setProfileBanner(null);
                setEditingProfile((prev) => !prev);
              }}
            >
              {editingProfile ? <X size={15} /> : <Pencil size={15} />}
              <span>{editingProfile ? "Đóng chỉnh sửa" : "Chỉnh sửa hồ sơ"}</span>
            </button>
          </div>
        </div>

        {profileBanner && (
          <div className={`fec-alert ${profileBanner.type}`} style={{ marginBottom: "1.25rem" }}>
            {profileBanner.text}
          </div>
        )}

        {/* Inline Profile & Avatar Editor */}
        {editingProfile && (
          <div className="fec-card" style={{ marginBottom: "1.5rem", borderLeft: "4px solid rgb(221, 43, 43)" }}>
            <h2 style={{ fontSize: "1.12rem", fontWeight: 800, marginBottom: "1rem" }}>
              Cập Nhật Thông Tin Cá Nhân & Ảnh Đại Diện
            </h2>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "1rem",
                flexWrap: "wrap",
                padding: "0.9rem 1rem",
                background: "#fafafa",
                border: "1px solid #e5e7eb",
                borderRadius: "0.75rem",
                marginBottom: "1.15rem",
              }}
            >
              {resolvedAvatar ? (
                <img
                  src={resolvedAvatar}
                  alt="Avatar preview"
                  style={{ width: 64, height: 64, borderRadius: "50%", objectFit: "cover", border: "2px solid #e5e7eb" }}
                />
              ) : (
                <div
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: "50%",
                    background: "linear-gradient(135deg, rgb(221, 43, 43), rgb(185, 28, 28))",
                    color: "#ffffff",
                    fontWeight: 800,
                    fontSize: "1.25rem",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {getInitials(user.fullName || user.username)}
                </div>
              )}
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontWeight: 700, fontSize: "0.92rem", marginBottom: "0.2rem" }}>
                  Ảnh đại diện tài khoản
                </div>
                <div style={{ fontSize: "0.8rem", color: "#6b7280" }}>
                  Hỗ trợ PNG, JPG, WEBP, GIF — dung lượng tối đa 5MB.
                </div>
              </div>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="fec-btn-primary"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  style={{ padding: "0.45rem 0.9rem", fontSize: "0.84rem" }}
                >
                  <Camera size={15} />
                  <span>{uploadingAvatar ? "Đang tải..." : "Tải ảnh lên"}</span>
                </button>
                {user.avatarUrl && (
                  <button
                    type="button"
                    className="fec-btn-secondary"
                    disabled={uploadingAvatar}
                    onClick={handleRemoveAvatar}
                    style={{ padding: "0.45rem 0.85rem", fontSize: "0.84rem", color: "#b91c1c", borderColor: "#fecaca" }}
                  >
                    <Trash2 size={14} />
                    <span>Xóa ảnh</span>
                  </button>
                )}
              </div>
            </div>

            <form onSubmit={handleSaveProfile} style={{ display: "grid", gap: "0.95rem" }}>
              <div className="fec-grid-2">
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.35rem" }}>
                    Họ và tên *
                  </label>
                  <input
                    className="fec-input"
                    required
                    maxLength={120}
                    value={profileForm.fullName}
                    onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                    placeholder="Nguyễn Văn A"
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.35rem" }}>
                    Username *
                  </label>
                  <input
                    className="fec-input"
                    required
                    minLength={3}
                    maxLength={50}
                    value={profileForm.username}
                    onChange={(e) => setProfileForm({ ...profileForm, username: e.target.value })}
                    placeholder="nguyenvana"
                  />
                </div>
              </div>

              <div className="fec-grid-3">
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.35rem" }}>
                    Email (không thể đổi)
                  </label>
                  <input
                    className="fec-input"
                    value={user.email}
                    disabled
                    style={{ background: "#f3f4f6", color: "#6b7280", cursor: "not-allowed" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.35rem" }}>
                    Mã số sinh viên (MSSV)
                  </label>
                  <input
                    className="fec-input"
                    maxLength={30}
                    value={profileForm.studentId}
                    onChange={(e) => setProfileForm({ ...profileForm, studentId: e.target.value })}
                    placeholder="VD: HE180001"
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.35rem" }}>
                    Số điện thoại
                  </label>
                  <input
                    className="fec-input"
                    maxLength={30}
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    placeholder="VD: 0912345678"
                  />
                </div>
              </div>

              <div className="fec-grid-2">
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.35rem" }}>
                    Ban sinh hoạt
                  </label>
                  <select
                    className="fec-select"
                    value={profileForm.department}
                    onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
                  >
                    <option value="">— Chưa chọn ban —</option>
                    <option value="ACADEMIC">Ban Chuyên môn (ACADEMIC)</option>
                    <option value="EXTERNAL">Ban Đối ngoại (EXTERNAL)</option>
                    <option value="CONTENT">Ban Nội dung (CONTENT)</option>
                    <option value="MEDIA">Ban Truyền thông (MEDIA)</option>
                    <option value="EXECUTIVE">Ban Chủ nhiệm (EXECUTIVE)</option>
                  </select>
                </div>
                <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "flex-end", gap: "0.55rem" }}>
                  <button
                    type="button"
                    className="fec-btn-secondary"
                    onClick={() => setEditingProfile(false)}
                  >
                    Hủy
                  </button>
                  <button type="submit" className="fec-btn-primary" disabled={savingProfile}>
                    <Save size={15} />
                    <span>{savingProfile ? "Đang lưu..." : "Lưu thay đổi"}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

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
