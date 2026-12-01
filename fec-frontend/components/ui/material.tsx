"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import {
  Search,
  Layers,
  PenTool,
  BookOpen,
  Target,
  Mic,
  FileText,
  Download,
  FolderOpen,
  ArrowUpRight,
  Building2,
  Trash2,
} from "lucide-react";
import "./material.css";
import "./fec-modules.css";

interface MaterialItem {
  id: number;
  title: string;
  description: string;
  category: string;
  department: string;
  format: string;
  level: string;
  size: string;
  tags: string[];
  topicKey?: string;
  downloads: number;
  memberOnly: boolean;
  deepLink: string;
}

const DEPARTMENTS = [
  { key: "ALL", label: "Tất cả các Ban" },
  { key: "ACADEMIC", label: "Ban Chuyên môn" },
  { key: "EXTERNAL", label: "Ban Đối ngoại" },
  { key: "CONTENT", label: "Ban Nội dung" },
  { key: "MEDIA", label: "Ban Truyền thông" },
];

export default function Material() {
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [activeDepartment, setActiveDepartment] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionMsg, setActionMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const { t } = useLanguage();
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const loadMaterials = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (activeCategory !== "all") params.set("category", activeCategory);
      if (activeDepartment !== "ALL") params.set("department", activeDepartment);
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      const data = await apiFetch<MaterialItem[]>(`/materials?${params.toString()}`, {
        auth: false,
      });
      setMaterials(data);
    } catch {
      setMaterials([]);
    } finally {
      setLoading(false);
    }
  }, [activeCategory, activeDepartment, searchQuery]);

  useEffect(() => {
    const timer = setTimeout(loadMaterials, 150);
    return () => clearTimeout(timer);
  }, [loadMaterials]);

  const handleDownload = async (item: MaterialItem) => {
    try {
      const updated = await apiFetch<MaterialItem>(`/materials/${item.id}/download`, {
        method: "POST",
        auth: false,
      });
      setMaterials((prev) => prev.map((m) => (m.id === item.id ? updated : m)));
      // Download a clean study guide file directly
      const blob = new Blob(
        [
          `${item.title}\nDepartment: ${item.department} | Level: ${item.level}\n\n${item.description}\n\nXem bản đầy đủ trực tuyến tại: ${window.location.origin}/material/${item.id}\n`,
        ],
        { type: "text/plain;charset=utf-8" }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `FEC-Material-${item.id}.txt`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  };

  const handleDelete = async (item: MaterialItem) => {
    if (!confirm(`Xác nhận xóa tài liệu "${item.title}"?`)) return;
    setActionMsg(null);
    try {
      await apiFetch(`/admin/materials/${item.id}`, { method: "DELETE" });
      setMaterials((prev) => prev.filter((m) => m.id !== item.id));
      setActionMsg({ type: "success", text: `Đã xóa tài liệu "${item.title}".` });
    } catch (err) {
      setActionMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Không thể xóa tài liệu.",
      });
    }
  };

  return (
    <section className="material-page">
      <div className="material-header">
        <span className="material-badge">{t.material.badge}</span>
        <h1 className="material-title">
          {t.material.title} <span className="highlight-text">{t.material.titleHighlight}</span>
        </h1>
        <p className="material-subtitle">{t.material.subtitle}</p>

        <div className="material-search-box">
          <Search size={18} className="search-lucide-icon" strokeWidth={2.2} />
          <input
            type="text"
            placeholder={t.material.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="material-search-input"
          />
        </div>

        {/* Bộ lọc danh mục kỹ năng */}
        <div className="material-categories" style={{ marginBottom: "0.75rem" }}>
          <button
            type="button"
            className={`cat-btn ${activeCategory === "all" ? "active" : ""}`}
            onClick={() => setActiveCategory("all")}
          >
            <Layers size={14} strokeWidth={2} />
            <span>{t.material.allCat}</span>
          </button>
          <button
            type="button"
            className={`cat-btn ${activeCategory === "grammar" ? "active" : ""}`}
            onClick={() => setActiveCategory("grammar")}
          >
            <PenTool size={14} strokeWidth={2} />
            <span>{t.material.grammarCat.replace(/^.*?\s+/, "")}</span>
          </button>
          <button
            type="button"
            className={`cat-btn ${activeCategory === "vocab" ? "active" : ""}`}
            onClick={() => setActiveCategory("vocab")}
          >
            <BookOpen size={14} strokeWidth={2} />
            <span>{t.material.vocabCat.replace(/^.*?\s+/, "")}</span>
          </button>
          <button
            type="button"
            className={`cat-btn ${activeCategory === "ielts" ? "active" : ""}`}
            onClick={() => setActiveCategory("ielts")}
          >
            <Target size={14} strokeWidth={2} />
            <span>{t.material.ieltsCat.replace(/^.*?\s+/, "")}</span>
          </button>
          <button
            type="button"
            className={`cat-btn ${activeCategory === "speaking" ? "active" : ""}`}
            onClick={() => setActiveCategory("speaking")}
          >
            <Mic size={14} strokeWidth={2} />
            <span>{t.material.speakingCat.replace(/^.*?\s+/, "")}</span>
          </button>
        </div>

        {/* Bộ lọc Ban chuyên môn (Training nội bộ theo Ban) */}
        <div className="material-categories">
          {DEPARTMENTS.map((dept) => (
            <button
              key={dept.key}
              type="button"
              className={`cat-btn ${activeDepartment === dept.key ? "active" : ""}`}
              style={{ fontSize: "0.8rem", padding: "0.4rem 0.9rem" }}
              onClick={() => setActiveDepartment(dept.key)}
            >
              <Building2 size={13} strokeWidth={2} />
              <span>{dept.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="material-container">
        {actionMsg && (
          <div className={`fec-alert ${actionMsg.type}`} style={{ marginBottom: "1rem" }}>
            {actionMsg.text}
          </div>
        )}
        {loading ? (
          <div className="fec-card" style={{ textAlign: "center", padding: "3rem" }}>
            Đang tải kho học liệu & training nội bộ...
          </div>
        ) : materials.length === 0 ? (
          <div className="material-empty">
            <FolderOpen size={48} className="empty-lucide-icon" strokeWidth={1.5} />
            <h3>{t.material.emptyTitle}</h3>
            <p>{t.material.emptyDesc}</p>
          </div>
        ) : (
          <div className="material-grid">
            {materials.map((item) => (
              <article key={item.id} className="material-card">
                <div className="mat-top">
                  <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
                    <span className={`format-badge format-${item.format.toLowerCase()}`}>
                      {item.format}
                    </span>
                    <span className="fec-pill red" style={{ fontSize: "0.68rem" }}>
                      {item.department}
                    </span>
                  </div>
                  <span className="level-badge">{item.level}</span>
                </div>

                <h2 className="mat-card-title">{item.title}</h2>
                <p className="mat-card-desc">{item.description}</p>

                <div className="mat-tags">
                  {item.tags.map((tag, idx) => (
                    <span key={idx} className="tag-chip">
                      #{tag}
                    </span>
                  ))}
                </div>

                <div className="mat-meta">
                  <span className="mat-meta-item">
                    <FileText size={14} strokeWidth={2} />
                    <span>{item.size || "2.0 MB"}</span>
                  </span>
                  <span className="mat-meta-item">
                    <Download size={14} strokeWidth={2} />
                    <span>
                      {item.downloads.toLocaleString()} {t.material.downloadsText}
                    </span>
                  </span>
                </div>

                <div className="mat-action" style={{ display: "flex", gap: "0.5rem" }}>
                  <Link
                    href={`/material/${item.id}`}
                    className="btn-download"
                    style={{
                      flex: 1,
                      background: "linear-gradient(135deg, rgb(221, 43, 43), rgb(185, 28, 28))",
                      color: "#ffffff",
                      borderColor: "transparent",
                    }}
                  >
                    <span>Đọc bài học</span>
                    <ArrowUpRight size={15} strokeWidth={2.2} />
                  </Link>
                  <button
                    type="button"
                    className="btn-download"
                    style={{ width: "auto", padding: "0.65rem 0.9rem" }}
                    onClick={() => handleDownload(item)}
                    title={t.material.downloadNow}
                  >
                    <Download size={15} strokeWidth={2.2} />
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      className="btn-download"
                      style={{
                        width: "auto",
                        padding: "0.65rem 0.85rem",
                        color: "#b91c1c",
                        borderColor: "#fecaca",
                        background: "#fef2f2",
                      }}
                      onClick={() => handleDelete(item)}
                      title="Xóa tài liệu"
                    >
                      <Trash2 size={15} strokeWidth={2.2} />
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
