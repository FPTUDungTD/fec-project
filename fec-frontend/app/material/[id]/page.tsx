"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import Navbar from "@/components/ui/narbar";
import SubNav from "@/components/ui/subnav";
import Footer from "@/components/ui/footer";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, BACKEND_ORIGIN } from "@/lib/api";
import { ArrowLeft, BookOpen, Download, Sparkles, ClipboardCheck, FileText } from "lucide-react";
import "@/components/ui/fec-modules.css";

interface MaterialDetail {
  id: number;
  title: string;
  description: string;
  category: string;
  department: string;
  format: string;
  level: string;
  size: string;
  fileUrl?: string | null;
  fileName?: string | null;
  hasFile?: boolean;
  contentMarkdown?: string;
  tags: string[];
  topicKey?: string;
  downloads: number;
}

export default function MaterialDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { locale } = useLanguage();
  const vi = locale === "vi";

  const id = params?.id;
  const [material, setMaterial] = useState<MaterialDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    apiFetch<MaterialDetail>(`/materials/${id}`, { auth: false })
      .then(setMaterial)
      .catch((err) =>
        setError(
          err instanceof Error
            ? err.message
            : vi
              ? "Không tìm thấy tài liệu."
              : "Material not found."
        )
      );
  }, [id, vi]);

  const handleDownload = async () => {
    if (!material) return;
    if (material.hasFile && material.fileUrl) {
      const a = document.createElement("a");
      a.href = `${BACKEND_ORIGIN}${material.fileUrl}`;
      a.download = material.fileName || `FEC-Material-${material.id}`;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.click();
      setMaterial((prev) => (prev ? { ...prev, downloads: prev.downloads + 1 } : prev));
      return;
    }

    const updated = await apiFetch<MaterialDetail>(`/materials/${material.id}/download`, {
      method: "POST",
      auth: false,
    });
    setMaterial(updated);
    const blob = new Blob([`${material.title}\n\n${material.contentMarkdown || material.description}`], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `FEC-StudyGuide-${material.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <Navbar />
      <SubNav />
      <main style={{ flex: 1 }}>
        <section className="fec-section">
          <div className="fec-container" style={{ maxWidth: 920 }}>
            <Link href="/material" className="fec-btn-secondary" style={{ marginBottom: "1.25rem" }}>
              <ArrowLeft size={16} /> {vi ? "Quay lại tài liệu" : "Back to materials"}
            </Link>

            {error ? (
              <div className="fec-card" style={{ textAlign: "center", padding: "2.5rem" }}>
                <div className="fec-alert error" style={{ maxWidth: 460, margin: "0 auto 1.25rem" }}>
                  {error}
                </div>
                <div style={{ display: "flex", justifyContent: "center", gap: "0.65rem", flexWrap: "wrap" }}>
                  <button type="button" className="fec-btn-secondary" onClick={() => router.back()}>
                    <ArrowLeft size={15} /> {vi ? "Quay lại" : "Go back"}
                  </button>
                  <Link href="/material" className="fec-btn-primary">
                    {vi ? "Danh sách tài liệu" : "Browse materials"}
                  </Link>
                </div>
              </div>
            ) : !material ? (
              <div className="fec-card" style={{ textAlign: "center", padding: "3rem" }}>
                {vi ? "Đang tải nội dung..." : "Loading material..."}
              </div>
            ) : (
              <div className="fec-card" style={{ padding: "2rem" }}>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.9rem" }}>
                  <span className="fec-pill red">{material.department}</span>
                  <span className="fec-pill blue">{material.category}</span>
                  <span className="fec-pill gray">{material.level}</span>
                  <span className="fec-pill green">
                    {material.downloads} {vi ? "lượt tải" : "downloads"}
                  </span>
                </div>

                <h1 style={{ fontSize: "1.85rem", fontWeight: 900, color: "#111827", marginBottom: "0.75rem" }}>
                  {material.title}
                </h1>
                <p style={{ color: "#4b5563", marginBottom: "1.5rem", fontSize: "1rem" }}>
                  {material.description}
                </p>

                {material.hasFile && material.fileName && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "0.75rem",
                      flexWrap: "wrap",
                      padding: "0.85rem 1rem",
                      borderRadius: "0.75rem",
                      background: "#fef2f2",
                      border: "1px solid #fecaca",
                      marginBottom: "1.25rem",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", minWidth: 0 }}>
                      <FileText size={18} color="#dd2b2b" style={{ flexShrink: 0 }} />
                      <span style={{ fontWeight: 700, fontSize: "0.9rem", color: "#111827", overflowWrap: "anywhere" }}>
                        {material.fileName}
                      </span>
                      {material.size && (
                        <span style={{ fontSize: "0.78rem", color: "#6b7280" }}>({material.size})</span>
                      )}
                    </div>
                    <button type="button" className="fec-btn-primary" onClick={handleDownload} style={{ padding: "0.45rem 0.9rem", fontSize: "0.84rem" }}>
                      <Download size={15} /> {vi ? "Tải tệp" : "Download file"}
                    </button>
                  </div>
                )}

                <div
                  style={{
                    background: "#fafafa",
                    border: "1px solid #e5e7eb",
                    borderRadius: "0.85rem",
                    padding: "1.5rem",
                    marginBottom: "1.75rem",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.9rem", color: "#dd2b2b", fontWeight: 800 }}>
                    <BookOpen size={18} />
                    <span>{vi ? "Nội dung bài học" : "Study notes"}</span>
                  </div>
                  <div className="fec-study-content">
                    {material.contentMarkdown || material.description}
                  </div>
                </div>

                <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                  <button type="button" className="fec-btn-primary" onClick={handleDownload}>
                    <Download size={16} /> {vi ? "Tải xuống" : "Download"}
                  </button>
                  <Link href="/practice" className="fec-btn-secondary">
                    <ClipboardCheck size={16} /> {vi ? "Luyện tập Quiz" : "Take Quiz"}
                  </Link>
                  <Link href="/tutor" className="fec-btn-secondary">
                    <Sparkles size={16} /> {vi ? "Hỏi Gia sư AI" : "Ask AI Tutor"}
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
