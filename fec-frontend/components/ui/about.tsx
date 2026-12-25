"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import {
  Users,
  HeartHandshake,
  BookOpenCheck,
  Briefcase,
  BookOpen,
  Megaphone,
  Lightbulb,
  Heart,
  Crown,
  Target,
  Compass,
  ShieldCheck,
  Check,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Mail,
  ExternalLink,
} from "lucide-react";
import "./about.css";

export default function About() {
  const { t, locale } = useLanguage();
  const { isClubMember, isStaff, recruitment } = useAuth();
  const vi = locale === "vi";
  const canApply = !isClubMember && recruitment.recruitmentOpen;
  const profile = t.clubProfile;

  const getCoreValueIcon = (icon: string) => {
    switch (icon) {
      case "family":
        return <Users size={28} className="value-lucide-icon" strokeWidth={2} />;
      case "sharing":
        return <HeartHandshake size={28} className="value-lucide-icon" strokeWidth={2} />;
      case "english":
        return <BookOpenCheck size={28} className="value-lucide-icon" strokeWidth={2} />;
      case "professional":
      default:
        return <Briefcase size={28} className="value-lucide-icon" strokeWidth={2} />;
    }
  };

  const getDeptIcon = (id: string) => {
    switch (id) {
      case "academic":
        return <BookOpen size={16} strokeWidth={2.2} />;
      case "communications":
        return <Megaphone size={16} strokeWidth={2.2} />;
      case "content":
        return <Lightbulb size={16} strokeWidth={2.2} />;
      case "internal-relations":
      default:
        return <Heart size={16} strokeWidth={2.2} />;
    }
  };

  return (
    <section className="about-page">
      {/* Header Banner */}
      <div className="about-header">
        {t.about.badge && <span className="about-badge">{t.about.badge}</span>}
        <h1 className="about-title">
          {t.about.title} <br />
          <span className="highlight-text">{t.about.titleHighlight}</span>
        </h1>
        <p className="about-subtitle">{t.about.subtitle}</p>
      </div>

      <div className="about-container">
        {/* 01. Giới thiệu chung */}
        <div className="about-story-card">
          <div className="story-content">
            <span className="block-badge">01 • {profile.foundedBadge}</span>
            <h2 className="section-title">{t.about.storyTitle}</h2>
            <p className="story-paragraph">{t.about.storyP1}</p>
            <p className="story-paragraph">{t.about.storyP2}</p>
          </div>
          <div className="story-stats">
            <div className="mini-stat">
              <span className="mini-num">2016</span>
              <span className="mini-label">{t.about.statYears}</span>
            </div>
            <div className="mini-stat">
              <span className="mini-num">4</span>
              <span className="mini-label">{t.about.statMembers}</span>
            </div>
            <div className="mini-stat">
              <span className="mini-num">5</span>
              <span className="mini-label">{t.about.statEvents}</span>
            </div>
            <div className="story-motto-pill">
              <Sparkles size={15} strokeWidth={2.2} />
              <span>&ldquo;{profile.motto}&rdquo;</span>
            </div>
          </div>
        </div>

        {/* 02. Sứ mệnh & Định hướng hoạt động */}
        <div className="about-mission-card">
          <div className="about-mission-left">
            <span className="block-badge">02 • {profile.mission.missionLabel}</span>
            <h2 className="section-title">{profile.mission.title}</h2>
            <div className="about-mission-quote">
              <Target size={22} className="about-mission-quote-icon" strokeWidth={2.1} />
              <p>{profile.mission.missionText}</p>
            </div>
          </div>
          <div className="about-mission-right">
            <div className="about-directions-heading">
              <Compass size={17} strokeWidth={2.2} />
              <span>{profile.mission.directionsLabel}</span>
            </div>
            <ol className="about-directions-list">
              {profile.mission.directions.map((dir, i) => (
                <li key={i}>
                  <span className="about-dir-num">0{i + 1}</span>
                  <span>{dir}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* 03. 4 Giá trị cốt lõi & Văn hoá CLB */}
        <div className="about-section-block">
          <div className="block-header">
            <span className="block-badge">03 • {profile.proposalTag}</span>
            <h2 className="section-title">{t.about.coreValuesTitle}</h2>
            <p className="section-desc">{t.about.coreValuesDesc}</p>
          </div>

          <div className="values-grid values-grid--four">
            {t.about.values.map((val, idx) => (
              <div key={idx} className="value-card value-card--left">
                <div className="value-icon-box">{getCoreValueIcon(val.icon)}</div>
                <h3 className="value-title">{val.title}</h3>
                <p className="value-desc">{val.desc}</p>
              </div>
            ))}
          </div>

          <div className="about-culture-banner">
            <div className="about-culture-head">
              <span className="about-culture-tag">
                <ShieldCheck size={15} strokeWidth={2.2} />
                <span>{profile.values.cultureLabel}</span>
              </span>
              <div className="about-culture-pillars">
                {profile.values.culturePillars.join("  •  ")}
              </div>
            </div>
            <p className="about-culture-text">{profile.values.cultureText}</p>
          </div>
        </div>

        {/* 04. Cơ cấu tổ chức: Ban Chủ Nhiệm + 4 Ban chuyên trách */}
        <div className="about-section-block">
          <div className="block-header">
            <span className="block-badge">04 • {profile.proposalTag}</span>
            <h2 className="section-title">{t.about.departmentsTitle}</h2>
            <p className="section-desc">{t.about.departmentsDesc}</p>
          </div>

          {/* Ban Chủ Nhiệm */}
          <div className="about-exec-card">
            <div className="about-exec-identity">
              <div className="about-exec-icon">
                <Crown size={26} strokeWidth={2} />
              </div>
              <div>
                <span className="about-exec-tag">{profile.organization.executive.roleTag}</span>
                <h3 className="about-exec-title">{profile.organization.executive.name}</h3>
              </div>
            </div>
            <p className="about-exec-desc">{profile.organization.executive.desc}</p>
          </div>

          <div className="departments-showcase-grid">
            {t.about.departments.map((dept) => (
              <article key={dept.id} className="dept-showcase-card">
                <div className="dept-image-frame">
                  <Image
                    src={dept.image}
                    alt={dept.name}
                    width={600}
                    height={380}
                    className="dept-real-photo"
                    priority
                  />
                  <div className="dept-image-overlay" />
                  <div className="dept-floating-badge">
                    <span className="dept-badge-icon">{getDeptIcon(dept.id)}</span>
                    <span className="dept-badge-text">{dept.name}</span>
                  </div>
                </div>

                <div className="dept-content-body">
                  <h3 className="dept-headline">{dept.name}</h3>
                  <p className="dept-tagline-text">{dept.tagline}</p>
                  <p className="dept-desc-text">{dept.desc}</p>

                  <div className="dept-key-roles">
                    <h4 className="roles-heading">{t.about.rolesHeading}</h4>
                    <ul className="roles-list">
                      {dept.highlights.map((item, i) => (
                        <li key={i}>
                          <span className="bullet-check">
                            <Check size={14} strokeWidth={2.5} />
                          </span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {canApply && (
                    <div className="dept-card-footer">
                      <Link href="/apply" className="dept-apply-link">
                        <span>
                          {vi
                            ? `Ứng tuyển vào ${dept.name.split(" (")[0]}`
                            : `Apply to ${dept.name.split(" (")[0]}`}
                        </span>
                        <ArrowRight size={15} strokeWidth={2.2} />
                      </Link>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>

          <div className="about-org-note">
            <Sparkles size={18} strokeWidth={2.2} />
            <p>{profile.organization.note}</p>
          </div>
        </div>

        {/* 05. CLB dành cho ai? & Thông tin liên hệ */}
        <div className="about-closing-grid">
          <div className="about-audience-card">
            <span className="block-badge">05 • FPTU ENGLISH CLUB</span>
            <h2 className="section-title">{profile.audience.title}</h2>
            <p className="story-paragraph">{profile.audience.intro}</p>
            <ul className="about-audience-list">
              {profile.audience.items.map((item, idx) => (
                <li key={idx}>
                  <CheckCircle2 size={20} strokeWidth={2.2} className="about-check-icon" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="about-audience-note">{profile.audience.note}</div>
          </div>

          <div className="about-contact-card">
            <span className="about-contact-badge">06 • CONNECT WITH FEC</span>
            <h2 className="about-contact-title">{profile.contact.title}</h2>
            <p className="about-contact-sub">{profile.contact.subtitle}</p>
            <div className="about-contact-list">
              <a
                href={profile.contact.fanpageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="about-contact-item"
              >
                <div>
                  <span className="about-contact-label">{profile.contact.fanpageLabel}</span>
                  <span className="about-contact-value">{profile.contact.fanpageDisplay}</span>
                </div>
                <ExternalLink size={16} strokeWidth={2.1} />
              </a>
              <a
                href={`mailto:${profile.contact.emailDisplay}`}
                className="about-contact-item"
              >
                <div>
                  <span className="about-contact-label">{profile.contact.emailLabel}</span>
                  <span className="about-contact-value">{profile.contact.emailDisplay}</span>
                </div>
                <Mail size={16} strokeWidth={2.1} />
              </a>
              <a
                href={profile.contact.tiktokUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="about-contact-item"
              >
                <div>
                  <span className="about-contact-label">{profile.contact.tiktokLabel}</span>
                  <span className="about-contact-value">{profile.contact.tiktokDisplay}</span>
                </div>
                <ExternalLink size={16} strokeWidth={2.1} />
              </a>
              <a
                href={profile.contact.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="about-contact-item"
              >
                <div>
                  <span className="about-contact-label">{profile.contact.instagramLabel}</span>
                  <span className="about-contact-value">{profile.contact.instagramDisplay}</span>
                </div>
                <ExternalLink size={16} strokeWidth={2.1} />
              </a>
            </div>
          </div>
        </div>

        {/* CTA Kêu gọi gia nhập */}
        <div className="about-cta-card">
          <h2 className="cta-title">
            {isClubMember
              ? vi
                ? "Chào Mừng Thành Viên Chính Thức Của FEC!"
                : "Welcome, Official FEC Member!"
              : t.about.ctaTitle}
          </h2>
          <p className="cta-desc">
            {isClubMember
              ? vi
                ? "Bạn đã là một phần của gia đình FEC. Hãy khám phá các hoạt động tiêu biểu, tài liệu học tập và theo dõi tiến độ cá nhân ngay nhé."
                : "You are already part of the FEC family. Explore signature activities, learning materials, and track your personal progress."
              : t.about.ctaDesc}
          </p>
          <div className="cta-actions">
            {isClubMember ? (
              <Link href={isStaff ? "/admin" : "/dashboard"} className="btn-cta-primary">
                {isStaff
                  ? vi
                    ? "Vào trang Quản trị"
                    : "Open Admin Console"
                  : vi
                    ? "Xem tiến độ cá nhân"
                    : "View My Dashboard"}
              </Link>
            ) : recruitment.recruitmentOpen ? (
              <Link href="/apply" className="btn-cta-primary">
                {t.about.ctaApply}
              </Link>
            ) : null}
            <Link href="/activity" className="btn-cta-secondary">
              {t.about.ctaEvents}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
