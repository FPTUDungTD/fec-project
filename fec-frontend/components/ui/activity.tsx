"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import {
  GraduationCap,
  MapPin,
  HandHeart,
  Flame,
  MessageSquare,
  Clock,
  ArrowRight,
  Target,
  Users,
  Sparkles,
} from "lucide-react";
import "./activity.css";

interface ActivityDto {
  id: number | string;
  slug?: string | null;
  category: string;
  icon?: string | null;
  title: string;
  tagline?: string | null;
  schedule?: string | null;
  location?: string | null;
  description?: string | null;
  highlights?: string[];
  objective?: string;
  participants?: string;
  impact?: string;
  badgeLabel?: string;
}

const LEGACY_SEED_SLUGS = new Set([
  "esc",
  "workshop",
  "debate",
  "bonding",
  "contest",
  "community",
]);

const OFFICIAL_SLUGS = new Set([
  "training-class",
  "tour-guide",
  "share-to-be-shared",
  "team-building",
]);

export default function Activity() {
  const [filter, setFilter] = useState<string>("all");
  const [customActivities, setCustomActivities] = useState<ActivityDto[]>([]);
  const { t, locale } = useLanguage();
  const { isClubMember, recruitment } = useAuth();
  const showApplyLink = !isClubMember && recruitment.recruitmentOpen;
  const profileActs = t.clubProfile.activities;

  useEffect(() => {
    let active = true;
    apiFetch<ActivityDto[]>("/activities", { auth: false })
      .then((data) => {
        if (active && Array.isArray(data)) {
          const extras = data.filter((item) => {
            const slug = (item.slug || "").toLowerCase().trim();
            return !LEGACY_SEED_SLUGS.has(slug) && !OFFICIAL_SLUGS.has(slug);
          });
          setCustomActivities(extras);
        }
      })
      .catch(() => {
        if (active) setCustomActivities([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const officialActivities: ActivityDto[] = profileActs.items.map((item) => ({
    id: item.id,
    slug: item.id,
    category: item.category,
    icon: item.icon,
    title: item.title,
    badgeLabel: item.badge,
    objective: item.objective,
    participants: item.participants,
    impact: item.impact,
  }));

  const allActivities: ActivityDto[] = [...officialActivities, ...customActivities];

  const filteredActivities =
    filter === "all"
      ? allActivities
      : allActivities.filter((act) => act.category === filter);

  const getActivityIcon = (iconKey?: string | null) => {
    switch ((iconKey || "").toLowerCase()) {
      case "training":
      case "training-class":
      case "workshop":
        return <GraduationCap size={24} className="activity-lucide-icon" strokeWidth={2.2} />;
      case "tour":
      case "tour-guide":
        return <MapPin size={24} className="activity-lucide-icon" strokeWidth={2.2} />;
      case "community":
      case "share-to-be-shared":
        return <HandHeart size={24} className="activity-lucide-icon" strokeWidth={2.2} />;
      case "bonding":
      case "team-building":
        return <Flame size={24} className="activity-lucide-icon" strokeWidth={2.2} />;
      default:
        return <MessageSquare size={24} className="activity-lucide-icon" strokeWidth={2.2} />;
    }
  };

  return (
    <section className="activity-page">
      {/* Banner đầu trang Activity */}
      <div className="activity-header">
        {t.activity.badge && <span className="activity-badge">{t.activity.badge}</span>}
        <h1 className="activity-title">
          {t.activity.title}{" "}
          <span className="highlight-text">{t.activity.titleHighlight}</span>
        </h1>
        <p className="activity-subtitle">{t.activity.subtitle}</p>

        {/* Nút lọc danh mục */}
        <div className="activity-filters">
          <button
            type="button"
            className={`filter-btn ${filter === "all" ? "active" : ""}`}
            onClick={() => setFilter("all")}
          >
            {t.activity.filterAll}
          </button>
          <button
            type="button"
            className={`filter-btn ${filter === "academic" ? "active" : ""}`}
            onClick={() => setFilter("academic")}
          >
            {t.activity.filterAcademic}
          </button>
          <button
            type="button"
            className={`filter-btn ${filter === "regular" ? "active" : ""}`}
            onClick={() => setFilter("regular")}
          >
            {t.activity.filterRegular}
          </button>
          <button
            type="button"
            className={`filter-btn ${filter === "social" ? "active" : ""}`}
            onClick={() => setFilter("social")}
          >
            {t.activity.filterSocial}
          </button>
        </div>
      </div>

      {/* Grid danh sách các hoạt động */}
      <div className="activity-container">
        {filteredActivities.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "3rem 1.5rem",
              background: "#ffffff",
              borderRadius: "1rem",
              border: "1px solid #f3f4f6",
              color: "#6b7280",
            }}
          >
            <p style={{ fontWeight: 700, color: "#111827", marginBottom: "0.35rem" }}>
              {locale === "vi"
                ? "Chưa có hoạt động nào trong danh mục này"
                : "No activities found in this category"}
            </p>
            <p style={{ fontSize: "0.9rem" }}>
              {locale === "vi"
                ? "Hãy thử chọn danh mục khác hoặc quay lại sau nhé."
                : "Try selecting another category or check back soon."}
            </p>
          </div>
        ) : (
          <div className="activity-grid activity-grid--two">
            {filteredActivities.map((item) => (
              <article key={item.id} className="activity-card">
                <div className="card-top">
                  <div className="card-icon-box">{getActivityIcon(item.icon || item.slug)}</div>
                  <span className={`card-badge badge-${item.category}`}>
                    {item.badgeLabel ||
                      (item.category === "regular"
                        ? t.activity.badgeRegular
                        : item.category === "academic"
                          ? t.activity.badgeAcademic
                          : item.category === "social"
                            ? t.activity.badgeSocial
                            : t.activity.badgeContest)}
                  </span>
                </div>

                <h2 className="card-title">{item.title}</h2>

                {item.objective ? (
                  <div className="activity-proposal-details">
                    <div className="activity-detail-section">
                      <h3 className="activity-detail-label">
                        <Target size={14} strokeWidth={2.3} />
                        <span>{profileActs.labels.objective}</span>
                      </h3>
                      <p className="activity-detail-text">{item.objective}</p>
                    </div>

                    {item.participants && (
                      <div className="activity-detail-section activity-detail-section--box">
                        <h3 className="activity-detail-label">
                          <Users size={14} strokeWidth={2.3} />
                          <span>{profileActs.labels.participants}</span>
                        </h3>
                        <p className="activity-detail-text">{item.participants}</p>
                      </div>
                    )}

                    {item.impact && (
                      <div className="activity-detail-section">
                        <h3 className="activity-detail-label">
                          <Sparkles size={14} strokeWidth={2.3} />
                          <span>{profileActs.labels.impact}</span>
                        </h3>
                        <p className="activity-detail-text">{item.impact}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    {item.tagline && <p className="card-tagline">{item.tagline}</p>}
                    {item.description && <p className="card-desc">{item.description}</p>}
                    {(item.schedule || item.location) && (
                      <div className="card-meta">
                        {item.schedule && (
                          <div className="meta-row">
                            <span className="meta-icon">
                              <Clock size={16} strokeWidth={2} />
                            </span>
                            <span className="meta-text">{item.schedule}</span>
                          </div>
                        )}
                        {item.location && (
                          <div className="meta-row">
                            <span className="meta-icon">
                              <MapPin size={16} strokeWidth={2} />
                            </span>
                            <span className="meta-text">{item.location}</span>
                          </div>
                        )}
                      </div>
                    )}
                    {item.highlights && item.highlights.length > 0 && (
                      <div className="card-highlights">
                        <p className="highlights-title">{t.activity.highlightsTitle}</p>
                        <ul>
                          {item.highlights.map((h, i) => (
                            <li key={i}>{h}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}

                <div className="card-action">
                  <Link href={showApplyLink ? "/apply" : "/about"} className="activity-join-btn">
                    <span>
                      {showApplyLink
                        ? t.activity.joinBtn
                        : locale === "vi"
                          ? "Tìm hiểu thêm về FEC"
                          : "Learn More About FEC"}
                    </span>
                    <ArrowRight size={16} strokeWidth={2.2} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
