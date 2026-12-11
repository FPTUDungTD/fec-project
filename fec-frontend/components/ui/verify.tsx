"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, BACKEND_ORIGIN } from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";
import {
  ShieldCheck,
  Search,
  Download,
  XCircle,
  Award,
  Calendar,
  User,
  ArrowLeft,
} from "lucide-react";
import "./fec-modules.css";

interface CertVerifyDto {
  verifyCode: string;
  valid: boolean;
  recipientName: string;
  recipientEmail: string;
  eventTitle: string;
  eventDate: string;
  issuedAt: string;
  issuer: string;
  pdfUrl: string;
}

export default function VerifyCertificateView({ initialCode = "" }: { initialCode?: string }) {
  const { locale } = useLanguage();
  const vi = locale === "vi";
  const router = useRouter();

  const [codeInput, setCodeInput] = useState(initialCode);
  const [cert, setCert] = useState<CertVerifyDto | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const lookup = async (codeToSearch: string) => {
    const clean = codeToSearch.trim();
    if (!clean) return;
    setLoading(true);
    setError("");
    setCert(null);
    try {
      const data = await apiFetch<CertVerifyDto>(`/public/verify/${encodeURIComponent(clean)}`, {
        auth: false,
      });
      setCert(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : vi
            ? "Không tìm thấy chứng chỉ hợp lệ với mã này."
            : "No valid certificate found for this code."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      lookup(initialCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode]);

  return (
    <section className="fec-section">
      <div className="fec-container" style={{ maxWidth: 820 }}>
        <div className="fec-page-header">
          <h1 className="fec-title">
            {vi ? (
              <>
                Tra cứu <span className="accent">chứng chỉ</span>
              </>
            ) : (
              <>
                Verify <span className="accent">Certificate</span>
              </>
            )}
          </h1>
          <p className="fec-subtitle">
            {vi ? (
              <>
                Nhập mã xác thực trên chứng chỉ (VD: <code>FEC-2026-XXXXXXXX</code>) để kiểm tra.
              </>
            ) : (
              <>
                Enter the code printed on the certificate (e.g. <code>FEC-2026-XXXXXXXX</code>) to verify.
              </>
            )}
          </p>
        </div>

        <form
          className="fec-card"
          onSubmit={(e) => {
            e.preventDefault();
            lookup(codeInput);
          }}
          style={{ display: "flex", gap: "0.75rem", marginBottom: "1.5rem", flexWrap: "wrap" }}
        >
          <input
            type="text"
            className="fec-input"
            style={{ flex: 1, minWidth: 220 }}
            placeholder={
              vi ? "Nhập mã chứng chỉ (VD: FEC-2026-...)" : "Enter certificate code (e.g. FEC-2026-...)"
            }
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            required
          />
          <button type="submit" className="fec-btn-primary" disabled={loading}>
            <Search size={16} />
            <span>
              {loading ? (vi ? "Đang tra cứu..." : "Checking...") : vi ? "Tra cứu" : "Verify"}
            </span>
          </button>
        </form>

        {error && (
          <div className="fec-card" style={{ borderColor: "#fecaca", background: "#fef2f2", textAlign: "center", padding: "2rem" }}>
            <XCircle size={40} color="#dc2626" style={{ margin: "0 auto 0.6rem" }} />
            <h3 style={{ color: "#991b1b", fontWeight: 800, marginBottom: "0.35rem" }}>
              {vi ? "Không tìm thấy chứng chỉ" : "Certificate not found"}
            </h3>
            <p style={{ color: "#b91c1c", fontSize: "0.9rem", marginBottom: "1.1rem" }}>{error}</p>
            <div style={{ display: "flex", justifyContent: "center", gap: "0.6rem", flexWrap: "wrap" }}>
              <button type="button" className="fec-btn-secondary" onClick={() => router.back()}>
                <ArrowLeft size={15} />
                <span>{vi ? "Quay lại" : "Go back"}</span>
              </button>
              <button
                type="button"
                className="fec-btn-secondary"
                onClick={() => {
                  setError("");
                  setCodeInput("");
                }}
              >
                {vi ? "Thử mã khác" : "Try another code"}
              </button>
            </div>
          </div>
        )}

        {cert && (
          <div
            className="fec-card"
            style={{
              border: "2px solid #059669",
              padding: "2rem",
              background: "linear-gradient(180deg, #ecfdf5 0%, #ffffff 35%)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem", marginBottom: "1.25rem" }}>
              <span className="fec-pill green" style={{ fontSize: "0.82rem", padding: "0.35rem 0.85rem" }}>
                <ShieldCheck size={16} /> {vi ? "Chứng chỉ hợp lệ" : "Verified certificate"}
              </span>
              <span style={{ fontFamily: "monospace", fontWeight: 800, color: "#065f46" }}>
                {cert.verifyCode}
              </span>
            </div>

            <div style={{ textAlign: "center", padding: "1rem 0 1.5rem", borderBottom: "1px solid #e5e7eb", marginBottom: "1.25rem" }}>
              <Award size={44} color="#dd2b2b" style={{ margin: "0 auto 0.5rem" }} />
              <div style={{ fontSize: "0.82rem", textTransform: "uppercase", letterSpacing: 1.5, color: "#6b7280", fontWeight: 700 }}>
                {cert.issuer}
              </div>
              <h2 style={{ fontSize: "1.8rem", fontWeight: 900, color: "#111827", margin: "0.4rem 0" }}>
                {cert.recipientName}
              </h2>
              <p style={{ color: "#374151", fontSize: "1.02rem", fontWeight: 600 }}>
                {cert.eventTitle}
              </p>
            </div>

            <div className="fec-grid-2" style={{ marginBottom: "1.5rem", fontSize: "0.9rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#374151" }}>
                <User size={16} color="#dd2b2b" />
                <span>
                  <strong>Email:</strong> {cert.recipientEmail}
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#374151" }}>
                <Calendar size={16} color="#dd2b2b" />
                <span>
                  <strong>{vi ? "Ngày sự kiện:" : "Event date:"}</strong> {cert.eventDate}
                </span>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "center" }}>
              <a
                href={`${BACKEND_ORIGIN}${cert.pdfUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className="fec-btn-primary"
              >
                <Download size={16} /> {vi ? "Tải chứng chỉ PDF" : "Download PDF"}
              </a>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
