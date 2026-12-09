"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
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

export default function Activity() {
  const [filter, setFilter] = useState<string>("all");
  const { t, locale } = useLanguage();
  const { isClubMember, recruitment } = useAuth();
  const showApplyLink = !isClubMember && recruitment.recruitmentOpen;

  const filteredActivities =
    filter === "all"
      ? t.activity.activities
      : t.activity.activities.filter((act) => act.category === filter);

  const getActivityIcon = (id: string) => {
    switch (id) {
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
        <span className="activity-badge">{t.activity.badge}</span>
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
        <div className="activity-grid">
          {filteredActivities.map((item) => (
            <article key={item.id} className="activity-card">
              <div className="card-top">
                <div className="card-icon-box">{getActivityIcon(item.id)}</div>
                <span className={`card-badge badge-${item.category}`}>
                  {item.category === "regular" && t.activity.badgeRegular}
                  {item.category === "academic" && t.activity.badgeAcademic}
                  {item.category === "social" && t.activity.badgeSocial}
                  {item.category === "contest" && t.activity.badgeContest}
                </span>
              </div>

              <h2 className="card-title">{item.title}</h2>
              <p className="card-tagline">{item.tagline}</p>
              <p className="card-desc">{item.description}</p>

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

              <div className="card-highlights">
                <p className="highlights-title">{t.activity.highlightsTitle}</p>
                <ul>
                  {item.highlights.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </div>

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
      </div>
    </section>
  );
}
