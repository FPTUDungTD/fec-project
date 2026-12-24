"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, BACKEND_ORIGIN } from "@/lib/api";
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
  Upload,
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
  fileUrl?: string | null;
  fileName?: string | null;
  hasFile?: boolean;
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
  const [uploadOpen, setUploadOpen] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string>("");
  const [uploadForm, setUploadForm] = useState({
    title: "",
    description: "",
    category: "grammar",
    department: "ACADEMIC",
    level: "Mọi trình độ",
    tags: "",
    contentMarkdown: "",
  });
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
    { key: "INTERNAL RELATIONS", label: vi ? "Ban Đối nội" : "Internal Relations" },
    { key: "CONTENT", label: vi ? "Ban Nội dung" : "Content" },
    { key: "COMUNICATION", label: vi ? "Ban Truyền thông" : "COMUNICATION" },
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
      if (item.hasFile && item.fileUrl) {
        const fileLink = `${BACKEND_ORIGIN}${item.fileUrl}`;
        const a = document.createElement("a");
        a.href = fileLink;
        a.download = item.fileName || `FEC-Material-${item.id}`;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.click();
        setMaterials((prev) =>
          prev.map((m) => (m.id === item.id ? { ...m, downloads: m.downloads + 1 } : m))
        );
        return;
      }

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

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError("");
    setActionMsg(null);
    if (!uploadForm.title.trim()) {
      setUploadError(vi ? "Vui lòng nhập tiêu đề tài liệu." : "Please enter a material title.");
      return;
    }
    if (uploadFile && uploadFile.size > 10 * 1024 * 1024) {
      setUploadError(vi ? "Dung lượng file tối đa 10MB." : "Maximum file size is 10MB.");
      return;
    }

    setUploading(true);
    try {
      let created: MaterialItem;
      if (uploadFile) {
        const fd = new FormData();
        fd.append("title", uploadForm.title.trim());
        fd.append("description", uploadForm.description.trim());
        fd.append("category", uploadForm.category);
        fd.append("department", uploadForm.department);
        fd.append("level", uploadForm.level.trim() || (vi ? "Mọi trình độ" : "All levels"));
        fd.append("tags", uploadForm.tags.trim());
        fd.append("contentMarkdown", uploadForm.contentMarkdown);
        fd.append("file", uploadFile);
        created = await apiFetch<MaterialItem>("/admin/materials/upload", {
          method: "POST",
          body: fd,
        });
      } else {
        created = await apiFetch<MaterialItem>("/admin/materials", {
          method: "POST",
          body: JSON.stringify({
            title: uploadForm.title.trim(),
            description: uploadForm.description.trim(),
            category: uploadForm.category,
            department: uploadForm.department,
            format: "PDF",
            level: uploadForm.level.trim() || (vi ? "Mọi trình độ" : "All levels"),
            tags: uploadForm.tags.trim(),
            contentMarkdown: uploadForm.contentMarkdown,
          }),
        });
      }
      setMaterials((prev) => [created, ...prev]);
      setUploadOpen(false);
      setUploadFile(null);
      setUploadError("");
      setUploadForm({
        title: "",
        description: "",
        category: "grammar",
        department: "ACADEMIC",
        level: "Mọi trình độ",
        tags: "",
        contentMarkdown: "",
      });
      setActionMsg({
        type: "success",
        text: vi
          ? `Đã tải lên tài liệu "${created.title}".`
          : `Uploaded "${created.title}".`,
      });
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : vi
            ? "Không thể tải tài liệu lên."
            : "Could not upload material."
      );
    } finally {
      setUploading(false);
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

          {isAdmin && (
            <button
              type="button"
              className="fec-btn-primary"
              style={{ borderRadius: "9999px", padding: "0.75rem 1.15rem", whiteSpace: "nowrap" }}
              onClick={() => {
                setActionMsg(null);
                setUploadOpen(true);
              }}
            >
              <Upload size={15} strokeWidth={2.2} />
              <span>{vi ? "Tải lên" : "Upload"}</span>
            </button>
          )}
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
      {/* Admin Upload Material Modal */}
      {uploadOpen && isAdmin && (
        <div className="fec-modal-overlay" onClick={() => !uploading && setUploadOpen(false)}>
          <div className="fec-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560 }}>
            <button
              type="button"
              onClick={() => !uploading && setUploadOpen(false)}
              style={{
                position: "absolute",
                top: 14,
                right: 14,
                background: "#f3f4f6",
                border: "none",
                borderRadius: "50%",
                width: 32,
                height: 32,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
              aria-label={vi ? "Đóng" : "Close"}
            >
              <X size={16} />
            </button>

            <h2 style={{ fontSize: "1.2rem", fontWeight: 800, color: "#111827", marginBottom: "0.3rem" }}>
              {vi ? "Tải tài liệu từ thiết bị" : "Upload material"}
            </h2>
            <p style={{ fontSize: "0.84rem", color: "#6b7280", marginBottom: "1rem" }}>
              {vi
                ? "Hỗ trợ PDF, DOCX, PPTX, XLSX, TXT, MD, ZIP, MP3, ảnh (tối đa 10MB)."
                : "Supports PDF, DOCX, PPTX, XLSX, TXT, MD, ZIP, MP3, images (max 10MB)."}
            </p>

            {uploadError && (
              <div className="fec-alert error" style={{ marginBottom: "0.9rem" }}>
                {uploadError}
              </div>
            )}

            <form onSubmit={handleUploadSubmit} noValidate style={{ display: "grid", gap: "0.85rem" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.35rem" }}>
                  {vi ? "Chọn tệp từ thiết bị" : "Choose file from device"}
                </label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.md,.zip,.mp3,.wav,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setUploadFile(f);
                    if (f && !uploadForm.title.trim()) {
                      setUploadForm((prev) => ({
                        ...prev,
                        title: f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "),
                      }));
                    }
                  }}
                  className="fec-input"
                  style={{ padding: "0.55rem", background: "#f9fafb" }}
                />
                {uploadFile && (
                  <div style={{ fontSize: "0.78rem", color: "#059669", fontWeight: 600, marginTop: "0.35rem" }}>
                    {uploadFile.name} ({(uploadFile.size / (1024 * 1024)).toFixed(2)} MB)
                  </div>
                )}
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.35rem" }}>
                  {vi ? "Tiêu đề *" : "Title *"}
                </label>
                <input
                  className="fec-input"
                  required
                  placeholder={vi ? "VD: Tổng hợp IELTS Speaking Part 2" : "e.g. IELTS Speaking Part 2 Guide"}
                  value={uploadForm.title}
                  onChange={(e) => setUploadForm({ ...uploadForm, title: e.target.value })}
                />
              </div>

              <div className="fec-grid-2">
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.35rem" }}>
                    {vi ? "Danh mục" : "Category"}
                  </label>
                  <select
                    className="fec-select"
                    value={uploadForm.category}
                    onChange={(e) => setUploadForm({ ...uploadForm, category: e.target.value })}
                  >
                    <option value="grammar">{t.material.grammarCat}</option>
                    <option value="vocab">{t.material.vocabCat}</option>
                    <option value="ielts">{t.material.ieltsCat}</option>
                    <option value="speaking">{t.material.speakingCat}</option>
                    <option value="writing">Writing</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.35rem" }}>
                    {vi ? "Ban chuyên môn" : "Department"}
                  </label>
                  <select
                    className="fec-select"
                    value={uploadForm.department}
                    onChange={(e) => setUploadForm({ ...uploadForm, department: e.target.value })}
                  >
                    {departments.map((d) => (
                      <option key={d.key} value={d.key}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="fec-grid-2">
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.35rem" }}>
                    {vi ? "Trình độ" : "Level"}
                  </label>
                  <input
                    className="fec-input"
                    value={uploadForm.level}
                    onChange={(e) => setUploadForm({ ...uploadForm, level: e.target.value })}
                    placeholder={vi ? "Mọi trình độ" : "All levels"}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.35rem" }}>
                    Tags
                  </label>
                  <input
                    className="fec-input"
                    value={uploadForm.tags}
                    onChange={(e) => setUploadForm({ ...uploadForm, tags: e.target.value })}
                    placeholder="IELTS, Grammar, PDF"
                  />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.35rem" }}>
                  {vi ? "Mô tả ngắn" : "Description"}
                </label>
                <textarea
                  className="fec-textarea"
                  rows={2}
                  value={uploadForm.description}
                  onChange={(e) => setUploadForm({ ...uploadForm, description: e.target.value })}
                  placeholder={vi ? "Tóm tắt nội dung tài liệu..." : "Short summary..."}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.55rem", marginTop: "0.25rem" }}>
                <button
                  type="button"
                  className="fec-btn-secondary"
                  disabled={uploading}
                  onClick={() => setUploadOpen(false)}
                >
                  {vi ? "Hủy" : "Cancel"}
                </button>
                <button type="submit" className="fec-btn-primary" disabled={uploading}>
                  <Upload size={15} />
                  <span>
                    {uploading
                      ? vi
                        ? "Đang tải lên..."
                        : "Uploading..."
                      : vi
                        ? "Tải tài liệu lên"
                        : "Upload"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
