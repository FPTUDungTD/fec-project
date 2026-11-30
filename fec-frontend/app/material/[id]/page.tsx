"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import Navbar from "@/components/ui/narbar";
import SubNav from "@/components/ui/subnav";
import Footer from "@/components/ui/footer";
import { apiFetch } from "@/lib/api";
import { ArrowLeft, BookOpen, Download, Sparkles, ClipboardCheck } from "lucide-react";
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
  contentMarkdown?: string;
  tags: string[];
  topicKey?: string;
  downloads: number;
}

export default function MaterialDetailPage() {
  const params = useParams();
  const id = params?.id;
  const [material, setMaterial] = useState<MaterialDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!id) return;
    apiFetch<MaterialDetail>(`/materials/${id}`, { auth: false })
      .then(setMaterial)
      .catch((err) => setError(err instanceof Error ? err.message : "Không tìm thấy tài liệu."));
  }, [id]);

  const handleDownload = async () => {
    if (!material) return;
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
              <ArrowLeft size={16} /> Quay lại Kho Học liệu
            </Link>

            {error ? (
              <div className="fec-alert error">{error}</div>
            ) : !material ? (
              <div className="fec-card" style={{ textAlign: "center", padding: "3rem" }}>
                Đang tải nội dung bài giảng...
              </div>
            ) : (
              <div className="fec-card" style={{ padding: "2rem" }}>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.9rem" }}>
                  <span className="fec-pill red">{material.department}</span>
                  <span className="fec-pill blue">{material.category}</span>
                  <span className="fec-pill gray">{material.level}</span>
                  <span className="fec-pill green">{material.downloads} lượt tải</span>
                </div>

                <h1 style={{ fontSize: "1.95rem", fontWeight: 900, color: "#111827", marginBottom: "0.75rem" }}>
                  {material.title}
                </h1>
                <p style={{ color: "#4b5563", marginBottom: "1.5rem", fontSize: "1.02rem" }}>
                  {material.description}
                </p>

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
                    <span>Nội dung bài giảng & Ghi chú ôn tập</span>
                  </div>
                  <div className="fec-study-content">
                    {material.contentMarkdown || material.description}
                  </div>
                </div>

                <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                  <button type="button" className="fec-btn-primary" onClick={handleDownload}>
                    <Download size={16} /> Tải xuống tài liệu
                  </button>
                  <Link href="/practice" className="fec-btn-secondary">
                    <ClipboardCheck size={16} /> Làm Quiz kiểm tra ngay
                  </Link>
                  <Link href="/tutor" className="fec-btn-secondary">
                    <Sparkles size={16} /> Hỏi Gia sư AI về bài này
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
