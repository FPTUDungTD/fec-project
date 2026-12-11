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
  SlidersHorizontal,
  Trash2,
  X,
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

export default function Material() {
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [activeDepartment, setActiveDepartment] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [mobileFilterOpen, setMobileFilterOpen] = useState<boolean>(false);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionMsg, setActionMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const { t, locale } = useLanguage();
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const vi = locale === "vi";

  const departments = [
    { key: "ALL", label: vi ? "Tất cả các ban" : "All departments" },
    { key: "ACADEMIC", label: vi ? "Ban Chuyên môn" : "Academic" },
    { key: "EXTERNAL", label: vi ? "Ban Đối nội" : "Internal Relations" },
    { key: "CONTENT", label: vi ? "Ban Nội dung" : "Content" },
    { key: "MEDIA", label: vi ? "Ban Truyền thông" : "Media" },
  ];

  const categories = [
    { key: "all", label: t.material.allCat, icon: Layers },
    { key: "grammar", label: t.material.grammarCat, icon: PenTool },
    { key: "vocab", label: t.material.vocabCat, icon: BookOpen },
    { key: "ielts", label: t.material.ieltsCat, icon: Target },
    { key: "speaking", label: t.material.speakingCat, icon: Mic },
  ];

  const activeFilterCount =
    (activeCategory !== "all" ? 1 : 0) + (activeDepartment !== "ALL" ? 1 : 0);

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
      const blob = new Blob(
        [
          `${item.title}\nDepartment: ${item.department} | Level: ${item.level}\n\n${item.description}\n\nOnline: ${window.location.origin}/material/${item.id}\n`,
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
    const confirmMsg = vi
      ? `Xác nhận xóa tài liệu "${item.title}"?`
      : `Delete material "${item.title}"?`;
    if (!confirm(confirmMsg)) return;
    setActionMsg(null);
    try {
      await apiFetch(`/admin/materials/${item.id}`, { method: "DELETE" });
      setMaterials((prev) => prev.filter((m) => m.id !== item.id));
      setActionMsg({
        type: "success",
        text: vi ? `Đã xóa "${item.title}".` : `Deleted "${item.title}".`,
      });
    } catch (err) {
      setActionMsg({
        type: "error",
        text: err instanceof Error ? err.message : vi ? "Không thể xóa tài liệu." : "Could not delete material.",
      });
    }
  };

  const resetFilters = () => {
    setActiveCategory("all");
    setActiveDepartment("ALL");
  };

  return (
    <section className="material-page">
      <div className="material-header">
        <h1 className="material-title">
          {t.material.title} <span className="highlight-text">{t.material.titleHighlight}</span>
        </h1>
        <p className="material-subtitle">{t.material.subtitle}</p>

        {/* Search + Mobile Filter Trigger */}
        <div className="material-search-row">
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

          <button
            type="button"
            className={`material-filter-toggle ${mobileFilterOpen || activeFilterCount > 0 ? "active" : ""}`}
            onClick={() => setMobileFilterOpen((prev) => !prev)}
            aria-expanded={mobileFilterOpen}
          >
            <SlidersHorizontal size={16} strokeWidth={2.1} />
            <span>{vi ? "Bộ lọc" : "Filters"}</span>
            {activeFilterCount > 0 && (
              <span className="material-filter-count">{activeFilterCount}</span>
            )}
          </button>
        </div>

        {/* Desktop Compact Filter Bar (Single Row) */}
        <div className="material-desktop-filters">
          <div className="material-categories">
            {categories.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                className={`cat-btn ${activeCategory === key ? "active" : ""}`}
                onClick={() => setActiveCategory(key)}
              >
                <Icon size={14} strokeWidth={2} />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <select
            className="material-dept-select"
            value={activeDepartment}
            onChange={(e) => setActiveDepartment(e.target.value)}
            aria-label={vi ? "Lọc theo ban" : "Filter by department"}
          >
            {departments.map((dept) => (
              <option key={dept.key} value={dept.key}>
                {dept.label}
              </option>
            ))}
          </select>
        </div>

        {/* Mobile Collapsible Filter Panel */}
        {mobileFilterOpen && (
          <div className="material-mobile-filter-panel">
            <div className="material-mobile-filter-grid">
              <div className="material-mobile-field">
                <label htmlFor="mat-mobile-cat">{vi ? "Kỹ năng" : "Category"}</label>
                <select
                  id="mat-mobile-cat"
                  value={activeCategory}
                  onChange={(e) => setActiveCategory(e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="material-mobile-field">
                <label htmlFor="mat-mobile-dept">{vi ? "Ban chuyên môn" : "Department"}</label>
                <select
                  id="mat-mobile-dept"
                  value={activeDepartment}
                  onChange={(e) => setActiveDepartment(e.target.value)}
                >
                  {departments.map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {activeFilterCount > 0 && (
              <button type="button" className="material-reset-btn" onClick={resetFilters}>
                <X size={13} strokeWidth={2.2} />
                <span>{vi ? "Xóa bộ lọc" : "Reset filters"}</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="material-container">
        {actionMsg && (
          <div className={`fec-alert ${actionMsg.type}`} style={{ marginBottom: "1rem" }}>
            {actionMsg.text}
          </div>
        )}
        {loading ? (
          <div className="fec-card" style={{ textAlign: "center", padding: "3rem" }}>
            {vi ? "Đang tải tài liệu..." : "Loading materials..."}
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
                    <span>{vi ? "Đọc tài liệu" : "Read"}</span>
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
                      title={vi ? "Xóa tài liệu" : "Delete material"}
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
