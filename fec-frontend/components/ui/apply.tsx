"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, warmUpBackend } from "@/lib/api";
import { CheckCircle2, Send, Lock, Upload, Link2 } from "lucide-react";
import "./apply.css";

export default function Apply() {
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isSlowRequest, setIsSlowRequest] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [cvFile, setCvFile] = useState<File | null>(null);
  const { t, locale } = useLanguage();
  const { user, isClubMember, isStaff, recruitment } = useAuth();

  // Pre-warm backend server while the applicant fills out the form
  useEffect(() => {
    warmUpBackend();
  }, []);

  const [formData, setFormData] = useState({
    fullName: "",
    studentId: "",
    email: "",
    phone: "",
    major: "se",
    department: "academic",
    englishLevel: "intermediate",
    cvUrl: "",
    introduction: "",
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (cvFile && cvFile.size > 10 * 1024 * 1024) {
      setErrorMsg(
        locale === "vi"
          ? "Dung lượng file CV tối đa 10MB. Vui lòng chọn file nhỏ hơn hoặc dán link Google Drive."
          : "CV file must be 10MB or smaller. Please pick a smaller file or paste a Google Drive link."
      );
      return;
    }

    setSubmitting(true);
    setIsSlowRequest(false);
    const slowTimer = window.setTimeout(() => setIsSlowRequest(true), 3500);

    try {
      if (cvFile) {
        const fd = new FormData();
        Object.entries(formData).forEach(([k, v]) => fd.append(k, v));
        fd.append("cvFile", cvFile);

        await apiFetch("/applications", {
          method: "POST",
          auth: false,
          body: fd,
        });
      } else {
        await apiFetch("/applications", {
          method: "POST",
          auth: false,
          body: JSON.stringify(formData),
        });
      }
      setSubmitted(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : locale === "vi"
            ? "Không thể gửi đơn ứng tuyển. Vui lòng thử lại."
            : "Could not submit your application. Please try again."
      );
    } finally {
      window.clearTimeout(slowTimer);
      setIsSlowRequest(false);
      setSubmitting(false);
    }
  };

  return (
    <section className="apply-page">
      <div className="apply-header">
        <h1 className="apply-title">
          {t.apply.title} <span className="highlight-text">{t.apply.titleHighlight}</span>
        </h1>
        <p className="apply-subtitle">{t.apply.subtitle}</p>
      </div>

      <div className="apply-container">
        <div className="timeline-card">
          <h2 className="timeline-title">
            {t.apply.timelineTitle}{" "}
            {recruitment.recruitmentDeadline
              ? locale === "vi"
                ? `— Hạn chót: ${recruitment.recruitmentDeadline}`
                : `— Deadline: ${recruitment.recruitmentDeadline}`
              : ""}
          </h2>
          <div className="timeline-steps">
            <div className="step-item">
              <div className="step-circle active">1</div>
              <div className="step-info">
                <h4>{t.apply.round1Title}</h4>
                <p>{t.apply.round1Desc}</p>
              </div>
            </div>
            <div className="step-item">
              <div className="step-circle">2</div>
              <div className="step-info">
                <h4>{t.apply.round2Title}</h4>
                <p>{t.apply.round2Desc}</p>
              </div>
            </div>
            <div className="step-item">
              <div className="step-circle">3</div>
              <div className="step-info">
                <h4>{t.apply.round3Title}</h4>
                <p>{t.apply.round3Desc}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="form-card">
          {isClubMember ? (
            <div className="success-box">
              <div className="success-icon-box" style={{ color: "#059669" }}>
                <CheckCircle2 size={56} className="success-lucide-icon" strokeWidth={1.75} />
              </div>
              <h2>
                {locale === "vi"
                  ? "Bạn Đã Là Thành Viên Chính Thức Của FEC!"
                  : "You Are Already an Official FEC Member!"}
              </h2>
              <p>
                {locale === "vi" ? (
                  <>
                    Tài khoản <strong>{user?.fullName || user?.email}</strong> hiện đang có vai trò{" "}
                    <strong>{user?.role}</strong>, nên bạn không cần nộp đơn tuyển thành viên nữa.
                  </>
                ) : (
                  <>
                    Your account <strong>{user?.fullName || user?.email}</strong> currently has the{" "}
                    <strong>{user?.role}</strong> role, so you do not need to submit a recruitment application.
                  </>
                )}
              </p>
              <div className="success-actions">
                <Link href={isStaff ? "/admin" : "/dashboard"} className="btn-return-home">
                  {isStaff
                    ? locale === "vi"
                      ? "Mở trang Quản trị"
                      : "Open Admin Console"
                    : locale === "vi"
                      ? "Xem tiến độ cá nhân"
                      : "Go to My Dashboard"}
                </Link>
                <Link href="/event" className="btn-new-app">
                  {locale === "vi" ? "Xem Sự kiện sắp tới" : "View Upcoming Events"}
                </Link>
              </div>
            </div>
          ) : !recruitment.recruitmentOpen ? (
            <div className="success-box">
              <div className="success-icon-box" style={{ color: "#dd2b2b" }}>
                <Lock size={52} strokeWidth={1.75} />
              </div>
              <h2>
                {locale === "vi"
                  ? "Đợt tuyển thành viên hiện đang đóng"
                  : "Member recruitment is currently closed"}
              </h2>
              <p>
                {locale === "vi"
                  ? "Cổng nhận đơn tạm thời đóng. Theo dõi Fanpage hoặc tham gia sự kiện của FEC để cập nhật đợt tuyển tiếp theo."
                  : "Applications are currently closed. Follow our page or join public events for updates on the next batch."}
              </p>
              <div className="success-actions">
                <Link href="/event" className="btn-return-home">
                  {locale === "vi" ? "Xem sự kiện" : "View events"}
                </Link>
                <Link href="/" className="btn-new-app">
                  {t.apply.returnHomeBtn}
                </Link>
              </div>
            </div>
          ) : submitted ? (
            <div className="success-box">
              <div className="success-icon-box">
                <CheckCircle2 size={56} className="success-lucide-icon" strokeWidth={1.75} />
              </div>
              <h2>{t.apply.successTitle}</h2>
              <p>
                {t.apply.successDescP1} <strong>{formData.fullName}</strong>{" "}
                {t.apply.successDescP2} <strong>{formData.email}</strong>{" "}
                {t.apply.successDescP3}
              </p>
              <div className="success-actions">
                <Link href="/" className="btn-return-home">
                  {t.apply.returnHomeBtn}
                </Link>
                <button
                  type="button"
                  className="btn-new-app"
                  onClick={() => {
                    setSubmitted(false);
                    setCvFile(null);
                  }}
                >
                  {t.apply.newAppBtn}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="apply-form">
              <h2 className="form-heading">{t.apply.formHeading}</h2>

              {errorMsg && (
                <div
                  style={{
                    background: "#fef2f2",
                    border: "1px solid #fecaca",
                    color: "#b91c1c",
                    padding: "0.75rem 1rem",
                    borderRadius: "0.6rem",
                    fontSize: "0.9rem",
                    fontWeight: 600,
                  }}
                >
                  {errorMsg}
                </div>
              )}

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="fullName">{t.apply.fullNameLabel}</label>
                  <input
                    type="text"
                    id="fullName"
                    name="fullName"
                    required
                    placeholder={t.apply.fullNamePlaceholder}
                    value={formData.fullName}
                    onChange={handleChange}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="studentId">{t.apply.studentIdLabel}</label>
                  <input
                    type="text"
                    id="studentId"
                    name="studentId"
                    required
                    placeholder={t.apply.studentIdPlaceholder}
                    value={formData.studentId}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="email">{t.apply.emailLabel}</label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    required
                    placeholder={t.apply.emailPlaceholder}
                    value={formData.email}
                    onChange={handleChange}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="phone">{t.apply.phoneLabel}</label>
                  <input
                    type="tel"
                    id="phone"
                    name="phone"
                    required
                    placeholder={t.apply.phonePlaceholder}
                    value={formData.phone}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="major">{t.apply.majorLabel}</label>
                  <select id="major" name="major" value={formData.major} onChange={handleChange}>
                    <option value="se">{t.apply.majorOptions.se}</option>
                    <option value="ai">{t.apply.majorOptions.ai}</option>
                    <option value="ia">{t.apply.majorOptions.ia}</option>
                    <option value="ib">{t.apply.majorOptions.ib}</option>
                    <option value="mc">{t.apply.majorOptions.mc}</option>
                    <option value="gd">{t.apply.majorOptions.gd}</option>
                    <option value="other">{t.apply.majorOptions.other}</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="department">{t.apply.deptLabel}</label>
                  <select
                    id="department"
                    name="department"
                    value={formData.department}
                    onChange={handleChange}
                  >
                    <option value="academic">{t.apply.deptOptions.academic}</option>
                    <option value="communications">{t.apply.deptOptions.communications}</option>
                    <option value="content">{t.apply.deptOptions.content}</option>
                    <option value="internal">{t.apply.deptOptions.internal}</option>
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="englishLevel">{t.apply.levelLabel}</label>
                  <select
                    id="englishLevel"
                    name="englishLevel"
                    value={formData.englishLevel}
                    onChange={handleChange}
                  >
                    <option value="beginner">{t.apply.levelOptions.beginner}</option>
                    <option value="intermediate">{t.apply.levelOptions.intermediate}</option>
                    <option value="advanced">{t.apply.levelOptions.advanced}</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="cvUrl">
                    <Link2 size={14} style={{ display: "inline", marginRight: 4 }} />
                    {locale === "vi"
                      ? "Link CV / Portfolio (Google Drive, LinkedIn...)"
                      : "CV / Portfolio link (Google Drive, LinkedIn...)"}
                  </label>
                  <input
                    type="url"
                    id="cvUrl"
                    name="cvUrl"
                    placeholder="https://drive.google.com/..."
                    value={formData.cvUrl}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="cvFile">
                  <Upload size={14} style={{ display: "inline", marginRight: 4 }} />
                  {locale === "vi"
                    ? "Hoặc tải file CV (PDF / DOCX, tối đa 10MB)"
                    : "Or upload CV file (PDF / DOCX, max 10MB)"}
                </label>
                <input
                  type="file"
                  id="cvFile"
                  accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => {
                    const selected = e.target.files?.[0] || null;
                    if (selected && selected.size > 10 * 1024 * 1024) {
                      setErrorMsg(
                        locale === "vi"
                          ? "Dung lượng file CV tối đa 10MB."
                          : "CV file must be 10MB or smaller."
                      );
                      e.target.value = "";
                      setCvFile(null);
                      return;
                    }
                    setErrorMsg("");
                    setCvFile(selected);
                  }}
                  style={{ padding: "0.55rem", background: "#f9fafb" }}
                />
              </div>

              <div className="form-group">
                <label htmlFor="introduction">{t.apply.introLabel}</label>
                <textarea
                  id="introduction"
                  name="introduction"
                  rows={4}
                  required
                  placeholder={t.apply.introPlaceholder}
                  value={formData.introduction}
                  onChange={handleChange}
                />
              </div>

              <button type="submit" className="btn-submit-apply" disabled={submitting}>
                <span>
                  {submitting
                    ? locale === "vi"
                      ? "Đang gửi..."
                      : "Submitting..."
                    : t.apply.submitBtn}
                </span>
                <Send size={16} strokeWidth={2.2} />
              </button>

              {isSlowRequest && (
                <p style={{ fontSize: "0.82rem", color: "#64748b", textAlign: "center", marginTop: "0.35rem" }}>
                  {locale === "vi"
                    ? "Máy chủ đang khởi động lại hoặc đang tải file CV (lần đầu có thể mất 15–35 giây), vui lòng đợi..."
                    : "Server is waking up or uploading your CV (first request may take 15–35s), please wait..."}
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
