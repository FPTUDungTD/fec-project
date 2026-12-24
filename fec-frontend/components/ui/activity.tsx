"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import {
  MessageSquare,
  GraduationCap,
  Scale,
  Dices,
  Trophy,
  Globe,
  Clock,
  MapPin,
  ArrowRight,
} from "lucide-react";
import "./activity.css";

interface ActivityDto {
  id: number | string;
  slug?: string | null;
  category: string;
  icon?: string | null;
  title: string;
  tagline?: string | null;
  schedule: string;
  location: string;
  description?: string | null;
  highlights: string[];
}

export default function Activity() {
  const [filter, setFilter] = useState<string>("all");
  const [activities, setActivities] = useState<ActivityDto[] | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const { t, locale } = useLanguage();
  const { isClubMember, recruitment } = useAuth();
  const showApplyLink = !isClubMember && recruitment.recruitmentOpen;

  useEffect(() => {
    let active = true;
    apiFetch<ActivityDto[]>("/activities", { auth: false })
      .then((data) => {
        if (active && Array.isArray(data)) {
          setActivities(data);
        }
      })
      .catch(() => {
        if (active) {
          setActivities(null);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const sourceActivities: ActivityDto[] =
    activities !== null
      ? activities
      : t.activity.activities.map((a) => ({
          id: a.id,
          slug: a.id,
          category: a.category,
          icon: a.icon || a.id,
          title: a.title,
          tagline: a.tagline,
          schedule: a.schedule,
          location: a.location,
          description: a.description,
          highlights: a.highlights,
        }));

  const filteredActivities =
    filter === "all"
      ? sourceActivities
      : sourceActivities.filter((act) => act.category === filter);

  const getActivityIcon = (iconKey?: string | null) => {
    switch ((iconKey || "").toLowerCase()) {
      case "esc":
        return <MessageSquare size={24} className="activity-lucide-icon" strokeWidth={2.2} />;
      case "workshop":
        return <GraduationCap size={24} className="activity-lucide-icon" strokeWidth={2.2} />;
      case "debate":
        return <Scale size={24} className="activity-lucide-icon" strokeWidth={2.2} />;
      case "bonding":
        return <Dices size={24} className="activity-lucide-icon" strokeWidth={2.2} />;
      case "contest":
        return <Trophy size={24} className="activity-lucide-icon" strokeWidth={2.2} />;
      case "community":
        return <Globe size={24} className="activity-lucide-icon" strokeWidth={2.2} />;
      default:
        return <MessageSquare size={24} className="activity-lucide-icon" strokeWidth={2.2} />;
    }
  };

  return (
    <section className="activity-page">
      {/* Banner đầu trang Activity */}
      <div className="activity-header">
        <h1 className="activity-title">
          {t.activity.title} <span className="highlight-text">{t.activity.titleHighlight}</span>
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
            className={`filter-btn ${filter === "regular" ? "active" : ""}`}
            onClick={() => setFilter("regular")}
          >
            {t.activity.filterRegular}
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
            className={`filter-btn ${filter === "social" ? "active" : ""}`}
            onClick={() => setFilter("social")}
          >
            {t.activity.filterSocial}
          </button>
          <button
            type="button"
            className={`filter-btn ${filter === "contest" ? "active" : ""}`}
            onClick={() => setFilter("contest")}
          >
            {t.activity.filterContest}
          </button>
        </div>
      </div>

      {/* Grid danh sách các hoạt động */}
      <div className="activity-container">
        {loading && activities === null ? (
          <div style={{ textAlign: "center", padding: "3rem 1rem", color: "#6b7280", fontSize: "0.95rem" }}>
            {locale === "vi" ? "Đang tải danh sách hoạt động..." : "Loading activities..."}
          </div>
        ) : filteredActivities.length === 0 ? (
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
              {locale === "vi" ? "Chưa có hoạt động nào trong danh mục này" : "No activities found in this category"}
            </p>
            <p style={{ fontSize: "0.9rem" }}>
              {locale === "vi"
                ? "Hãy thử chọn danh mục khác hoặc quay lại sau nhé."
                : "Try selecting another category or check back soon."}
            </p>
          </div>
        ) : (
          <div className="activity-grid">
            {filteredActivities.map((item) => (
              <article key={item.id} className="activity-card">
                <div className="card-top">
                  <div className="card-icon-box">{getActivityIcon(item.icon || item.slug)}</div>
                  <span className={`card-badge badge-${item.category}`}>
                    {item.category === "regular" && t.activity.badgeRegular}
                    {item.category === "academic" && t.activity.badgeAcademic}
                    {item.category === "social" && t.activity.badgeSocial}
                    {item.category === "contest" && t.activity.badgeContest}
                  </span>
                </div>

                <h2 className="card-title">{item.title}</h2>
                {item.tagline && <p className="card-tagline">{item.tagline}</p>}
                {item.description && <p className="card-desc">{item.description}</p>}

                <div className="card-meta">
                  <div className="meta-row">
                    <span className="meta-icon">
                      <Clock size={16} strokeWidth={2} />
                    </span>
                    <span className="meta-text">{item.schedule}</span>
                  </div>
                  <div className="meta-row">
                    <span className="meta-icon">
                      <MapPin size={16} strokeWidth={2} />
                    </span>
                    <span className="meta-text">{item.location}</span>
                  </div>
                </div>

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

                <div className="card-action">
                  <Link href={showApplyLink ? "/apply" : "/event"} className="activity-join-btn">
                    <span>
                      {showApplyLink
                        ? t.activity.joinBtn
                        : locale === "vi"
                          ? "Xem sự kiện sắp tới"
                          : "View Upcoming Events"}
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
