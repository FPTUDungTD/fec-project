"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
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
  ArrowLeft,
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
  const { locale } = useLanguage();
  const vi = locale === "vi";
  const router = useRouter();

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
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("edit") === "1") {
      const id = window.requestAnimationFrame(() => setEditingProfile(true));
      return () => window.cancelAnimationFrame(id);
    }
  }, []);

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
      setProfileBanner({
        type: "success",
        text: vi ? "Đã cập nhật hồ sơ." : "Profile updated.",
      });
      setEditingProfile(false);
    } catch (err) {
      setProfileBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : vi
              ? "Không thể cập nhật hồ sơ."
              : "Could not update profile.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setProfileBanner({
        type: "error",
        text: vi ? "Ảnh đại diện tối đa 5MB." : "Avatar must be 5MB or smaller.",
      });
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
      setProfileBanner({
        type: "success",
        text: vi ? "Đã cập nhật ảnh đại diện." : "Avatar updated.",
      });
    } catch (err) {
      setProfileBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : vi
              ? "Không thể tải ảnh đại diện."
              : "Could not upload avatar.",
      });
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  };

  const handleRemoveAvatar = async () => {
    if (!confirm(vi ? "Xóa ảnh đại diện hiện tại?" : "Remove current avatar?")) return;
    setProfileBanner(null);
    setUploadingAvatar(true);
    try {
      const updated = await apiFetch<AuthUser>("/auth/avatar", { method: "DELETE" });
      updateUser(updated);
      setProfileBanner({
        type: "success",
        text: vi ? "Đã xóa ảnh đại diện." : "Avatar removed.",
      });
    } catch (err) {
      setProfileBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : vi
              ? "Không thể xóa ảnh đại diện."
              : "Could not remove avatar.",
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
            {vi ? "Đang tải dữ liệu..." : "Loading..."}
          </div>
        </div>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="fec-section">
        <div className="fec-container" style={{ maxWidth: 560 }}>
          <div className="fec-card" style={{ textAlign: "center", padding: "3rem" }}>
            <h2 style={{ fontWeight: 900, marginBottom: "0.5rem" }}>
              {vi ? "Đăng nhập để xem tiến độ" : "Log in to view your progress"}
            </h2>
            <p style={{ color: "#6b7280", marginBottom: "1.35rem", fontSize: "0.92rem" }}>
              {vi
                ? "Theo dõi điểm quiz, vé sự kiện và chứng chỉ của bạn."
                : "Track your quiz scores, event tickets, and certificates."}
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
            <div style={{ position: "relative", width: 72, height: 72, flexShrink: 0 }}>
              {resolvedAvatar ? (
                <img
                  src={resolvedAvatar}
                  alt={user.fullName || user.username}
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: "50%",
                    objectFit: "cover",
                    border: "3px solid #fee2e2",
                    display: "block",
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: "50%",
                    background: "linear-gradient(135deg, rgb(221, 43, 43), rgb(185, 28, 28))",
                    color: "#ffffff",
                    fontWeight: 900,
                    fontSize: "1.45rem",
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
                title={vi ? "Đổi ảnh đại diện" : "Change avatar"}
                style={{
                  position: "absolute",
                  right: -2,
                  bottom: -2,
                  width: 26,
                  height: 26,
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
                <Camera size={12} />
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
              <h1 className="fec-title" style={{ fontSize: "1.65rem", marginBottom: "0.25rem", textAlign: "left" }}>
                {vi ? "Xin chào, " : "Hi, "}
                <span className="accent">{user.fullName || user.username}</span>
              </h1>
              <p className="fec-subtitle" style={{ margin: 0, textAlign: "left", fontSize: "0.88rem" }}>
                <strong>@{user.username}</strong> • {user.email} • <strong>{user.role}</strong>
                {user.studentId ? ` • ${user.studentId}` : ""}
                {user.department ? ` • ${user.department}` : ""}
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
              <span>
                {editingProfile
                  ? vi
                    ? "Đóng"
                    : "Close"
                  : vi
                    ? "Chỉnh sửa hồ sơ"
                    : "Edit profile"}
              </span>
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
            <h2 style={{ fontSize: "1.1rem", fontWeight: 800, marginBottom: "1rem" }}>
              {vi ? "Cập nhật hồ sơ" : "Update profile"}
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
                  style={{ width: 60, height: 60, borderRadius: "50%", objectFit: "cover", border: "2px solid #e5e7eb" }}
                />
              ) : (
                <div
                  style={{
                    width: 60,
                    height: 60,
                    borderRadius: "50%",
                    background: "linear-gradient(135deg, rgb(221, 43, 43), rgb(185, 28, 28))",
                    color: "#ffffff",
                    fontWeight: 800,
                    fontSize: "1.2rem",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {getInitials(user.fullName || user.username)}
                </div>
              )}
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontWeight: 700, fontSize: "0.9rem", marginBottom: "0.15rem" }}>
                  {vi ? "Ảnh đại diện" : "Profile photo"}
                </div>
                <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>
                  {vi ? "PNG, JPG, WEBP, GIF — tối đa 5MB." : "PNG, JPG, WEBP, GIF — up to 5MB."}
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
                  <span>
                    {uploadingAvatar
                      ? vi
                        ? "Đang tải..."
                        : "Uploading..."
                      : vi
                        ? "Tải ảnh lên"
                        : "Upload"}
                  </span>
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
                    <span>{vi ? "Xóa ảnh" : "Remove"}</span>
                  </button>
                )}
              </div>
            </div>

            <form onSubmit={handleSaveProfile} style={{ display: "grid", gap: "0.95rem" }}>
              <div className="fec-grid-2">
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.35rem" }}>
                    {vi ? "Họ và tên *" : "Full name *"}
                  </label>
                  <input
                    className="fec-input"
                    required
                    maxLength={120}
                    value={profileForm.fullName}
                    onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                    placeholder={vi ? "Nguyễn Văn A" : "John Doe"}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.35rem" }}>
                    {vi ? "Tên đăng nhập *" : "Username *"}
                  </label>
                  <input
                    className="fec-input"
                    required
                    minLength={3}
                    maxLength={50}
                    value={profileForm.username}
                    onChange={(e) => setProfileForm({ ...profileForm, username: e.target.value })}
                    placeholder="username"
                  />
                </div>
              </div>

              <div className="fec-grid-3">
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.35rem" }}>
                    {vi ? "Email (cố định)" : "Email (read-only)"}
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
                    {vi ? "Mã số sinh viên" : "Student ID"}
                  </label>
                  <input
                    className="fec-input"
                    maxLength={30}
                    value={profileForm.studentId}
                    onChange={(e) => setProfileForm({ ...profileForm, studentId: e.target.value })}
                    placeholder="HE180001"
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.35rem" }}>
                    {vi ? "Số điện thoại" : "Phone"}
                  </label>
                  <input
                    className="fec-input"
                    maxLength={30}
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    placeholder="0912345678"
                  />
                </div>
              </div>

              <div className="fec-grid-2">
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.35rem" }}>
                    {vi ? "Ban chuyên môn" : "Department"}
                  </label>
                  <select
                    className="fec-select"
                    value={profileForm.department}
                    onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
                  >
                    <option value="">{vi ? "— Chưa chọn —" : "— None —"}</option>
                    <option value="ACADEMIC">{vi ? "Ban Chuyên môn" : "Academic"}</option>
                    <option value="EXTERNAL">{vi ? "Ban Đối nội" : "Internal Relations"}</option>
                    <option value="CONTENT">{vi ? "Ban Nội dung" : "Content"}</option>
                    <option value="MEDIA">{vi ? "Ban Truyền thông" : "Media"}</option>
                    <option value="EXECUTIVE">{vi ? "Ban Chủ nhiệm" : "Executive"}</option>
                  </select>
                </div>
                <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "flex-end", gap: "0.55rem" }}>
                  <button
                    type="button"
                    className="fec-btn-secondary"
                    onClick={() => setEditingProfile(false)}
                  >
                    {vi ? "Hủy" : "Cancel"}
                  </button>
                  <button type="submit" className="fec-btn-primary" disabled={savingProfile}>
                    <Save size={15} />
                    <span>
                      {savingProfile
                        ? vi
                          ? "Đang lưu..."
                          : "Saving..."
                        : vi
                          ? "Lưu"
                          : "Save"}
                    </span>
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
              <div className="fec-stat-label">{vi ? "Điểm trung bình" : "Avg. Quiz Score"}</div>
              <div className="fec-stat-value">{data ? `${data.averageScore}%` : "—"}</div>
            </div>
            <div className="fec-stat-icon">
              <BarChart3 size={22} />
            </div>
          </div>

          <div className="fec-stat-card">
            <div>
              <div className="fec-stat-label">{vi ? "Bài đã làm" : "Quizzes Taken"}</div>
              <div className="fec-stat-value">{data?.totalQuizzesTaken ?? 0}</div>
            </div>
            <div className="fec-stat-icon">
              <BookOpen size={22} />
            </div>
          </div>

          <div className="fec-stat-card">
            <div>
              <div className="fec-stat-label">{vi ? "Sự kiện đã đăng ký" : "Registered Events"}</div>
              <div className="fec-stat-value">{tickets.length}</div>
            </div>
            <div className="fec-stat-icon">
              <CalendarCheck size={22} />
            </div>
          </div>

          <div className="fec-stat-card">
            <div>
              <div className="fec-stat-label">{vi ? "Chứng chỉ" : "Certificates"}</div>
              <div className="fec-stat-value">{certs.length}</div>
            </div>
            <div className="fec-stat-icon">
              <Award size={22} />
            </div>
          </div>
        </div>

        {/* Skill Mastery + Recommendations */}
        <div className="fec-grid-2" style={{ marginBottom: "1.5rem" }}>
          <div className="fec-card">
            <h2 style={{ fontSize: "1.1rem", fontWeight: 800, marginBottom: "1rem" }}>
              {vi ? "Tiến độ theo kỹ năng" : "Skill progress"}
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
              {(data?.skillMastery || []).map((skill) => (
                <div key={skill.category}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.88rem", marginBottom: "0.3rem" }}>
                    <span style={{ fontWeight: 700 }}>{skill.label}</span>
                    <span style={{ color: "#4b5563", fontWeight: 700 }}>
                      {skill.attempts > 0
                        ? `${skill.averageScore}% (${skill.attempts} ${vi ? "bài" : "attempts"})`
                        : vi
                          ? "Chưa làm"
                          : "Not started"}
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
              <h2 style={{ fontSize: "1.1rem", fontWeight: 800, display: "flex", alignItems: "center", gap: "0.45rem" }}>
                <Sparkles size={18} color="#dd2b2b" /> {vi ? "Gợi ý ôn tập" : "Suggested review"}
              </h2>
              <Link href="/tutor" style={{ fontSize: "0.82rem", fontWeight: 700, color: "#dd2b2b" }}>
                {vi ? "Hỏi Gia sư AI" : "Ask AI Tutor"} →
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
            <h2 style={{ fontSize: "1.1rem", fontWeight: 800 }}>
              {vi ? "Lịch sử làm bài" : "Quiz history"}
            </h2>
            <Link href="/practice" className="fec-btn-primary" style={{ padding: "0.45rem 0.9rem", fontSize: "0.84rem" }}>
              + {vi ? "Làm đề mới" : "New quiz"}
            </Link>
          </div>
          {!data || data.gradebook.length === 0 ? (
            <p style={{ color: "#6b7280", fontSize: "0.92rem" }}>
              {vi
                ? "Bạn chưa hoàn thành bài quiz nào."
                : "You haven't completed any quizzes yet."}
            </p>
          ) : (
            <div className="fec-table-wrap">
              <table className="fec-table">
                <thead>
                  <tr>
                    <th>{vi ? "Đề bài" : "Quiz"}</th>
                    <th>{vi ? "Chủ đề" : "Category"}</th>
                    <th>{vi ? "Kết quả" : "Result"}</th>
                    <th>{vi ? "Điểm" : "Score"}</th>
                    <th>{vi ? "Trạng thái" : "Status"}</th>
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
                        {row.correctCount}/{row.totalQuestions}
                      </td>
                      <td style={{ fontWeight: 800, color: row.passed ? "#059669" : "#dd2b2b" }}>
                        {row.score}%
                      </td>
                      <td>
                        <span className={`fec-pill ${row.passed ? "green" : "red"}`}>
                          {row.passed ? (vi ? "Đạt" : "Passed") : vi ? "Cần ôn lại" : "Review"}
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
            <h2 style={{ fontSize: "1.1rem", fontWeight: 800, marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.45rem" }}>
              <Ticket size={18} color="#dd2b2b" /> {vi ? "Vé sự kiện" : "Event tickets"} ({tickets.length})
            </h2>
            {tickets.length === 0 ? (
              <p style={{ color: "#6b7280", fontSize: "0.9rem" }}>
                {vi ? "Chưa có vé sự kiện nào. " : "No tickets yet. "}
                <Link href="/event" style={{ color: "#dd2b2b", fontWeight: 700 }}>
                  {vi ? "Xem sự kiện →" : "Browse events →"}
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
                      <QrCode size={15} /> QR
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="fec-card">
            <h2 style={{ fontSize: "1.1rem", fontWeight: 800, marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.45rem" }}>
              <Award size={18} color="#059669" /> {vi ? "Chứng chỉ" : "Certificates"} ({certs.length})
            </h2>
            {certs.length === 0 ? (
              <p style={{ color: "#6b7280", fontSize: "0.9rem" }}>
                {vi
                  ? "Chứng chỉ được cấp sau khi bạn check-in tại sự kiện."
                  : "Certificates are issued after checking in at an event."}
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
                      {vi ? "Mã:" : "Code:"} {c.verifyCode}
                    </div>
                    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                      <a
                        href={`${BACKEND_ORIGIN}${c.pdfUrl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="fec-btn-emerald"
                      >
                        <Download size={14} /> PDF
                      </a>
                      <Link href={`/verify/${c.verifyCode}`} className="fec-btn-secondary">
                        <ExternalLink size={14} /> {vi ? "Tra cứu" : "Verify"}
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
