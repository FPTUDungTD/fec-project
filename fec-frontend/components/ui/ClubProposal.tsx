"use client";

import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { RevealOnScroll } from "./RevealOnScroll";
import {
  Sparkles,
  Target,
  Compass,
  Users,
  HeartHandshake,
  BookOpenCheck,
  Briefcase,
  GraduationCap,
  MapPin,
  HandHeart,
  Flame,
  CheckCircle2,
  ArrowRight,
  Calendar,
  FolderOpen,
  ShieldCheck,
} from "lucide-react";
import "./ClubProposal.css";

export default function ClubProposal() {
  const { t, locale } = useLanguage();
  const { isClubMember, isStaff, recruitment } = useAuth();
  const vi = locale === "vi";
  const profile = t.clubProfile;
  const canApply = !isClubMember && recruitment.recruitmentOpen;

  const getValueIcon = (key: string) => {
    switch (key) {
      case "family":
        return <Users size={24} strokeWidth={2} />;
      case "sharing":
        return <HeartHandshake size={24} strokeWidth={2} />;
      case "english":
        return <BookOpenCheck size={24} strokeWidth={2} />;
      case "professional":
      default:
        return <Briefcase size={24} strokeWidth={2} />;
    }
  };

  const getActivityIcon = (icon: string) => {
    switch (icon) {
      case "training":
        return <GraduationCap size={22} strokeWidth={2.1} />;
      case "tour":
        return <MapPin size={22} strokeWidth={2.1} />;
      case "community":
        return <HandHeart size={22} strokeWidth={2.1} />;
      case "bonding":
      default:
        return <Flame size={22} strokeWidth={2.1} />;
    }
  };

  const getPortalIcon = (index: number) => {
    switch (index) {
      case 0:
        return <Sparkles size={20} strokeWidth={2.1} />;
      case 1:
        return <Calendar size={20} strokeWidth={2.1} />;
      default:
        return <FolderOpen size={20} strokeWidth={2.1} />;
    }
  };

  return (
    <div className="proposal-root">
      {/* ================= 01 & 02: INTRO + MISSION ================= */}
      <section id="proposal-intro" className="proposal-section proposal-section--light">
        <div className="proposal-container">
          <div className="proposal-intro-grid">
            {/* 01. Giới thiệu chung */}
            <RevealOnScroll direction="up" className="proposal-card proposal-intro-card">
              <div className="proposal-section-eyebrow">
                <span className="proposal-num">{profile.intro.num}</span>
                <span className="proposal-eyebrow-sep" />
                <span className="proposal-eyebrow-text">{profile.foundedBadge}</span>
              </div>
              <h2 className="proposal-heading">{profile.intro.title}</h2>
              <p className="proposal-paragraph">{profile.intro.p1}</p>
              <p className="proposal-paragraph">{profile.intro.p2}</p>

              <div className="proposal-motto-box">
                <div className="proposal-motto-header">
                  <Sparkles size={16} strokeWidth={2.2} />
                  <span>{profile.intro.mottoLabel}</span>
                </div>
                <p className="proposal-motto-quote">&ldquo;{profile.motto}&rdquo;</p>
                <p className="proposal-motto-caption">{profile.intro.identityDesc}</p>
              </div>
            </RevealOnScroll>

            {/* 02. Sứ mệnh & Định hướng hoạt động */}
            <RevealOnScroll
              direction="up"
              delay={120}
              className="proposal-card proposal-mission-card"
            >
              <div id="proposal-mission" className="proposal-section-eyebrow">
                <span className="proposal-num">{profile.mission.num}</span>
                <span className="proposal-eyebrow-sep" />
                <span className="proposal-eyebrow-text">{profile.mission.missionLabel}</span>
              </div>
              <h2 className="proposal-heading">{profile.mission.title}</h2>

              <div className="proposal-mission-callout">
                <span className="proposal-mission-icon">
                  <Target size={20} strokeWidth={2.2} />
                </span>
                <p>{profile.mission.missionText}</p>
              </div>

              <div className="proposal-directions-wrap">
                <div className="proposal-directions-label">
                  <Compass size={16} strokeWidth={2.2} />
                  <span>{profile.mission.directionsLabel}</span>
                </div>
                <ol className="proposal-directions-list">
                  {profile.mission.directions.map((dir, idx) => (
                    <li key={idx} className="proposal-direction-item">
                      <span className="proposal-direction-index">0{idx + 1}</span>
                      <span className="proposal-direction-text">{dir}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </RevealOnScroll>
          </div>
        </div>
      </section>

      {/* ================= 03: CORE VALUES & CLUB CULTURE ================= */}
      <section id="proposal-values" className="proposal-section proposal-section--tinted">
        <div className="proposal-container">
          <RevealOnScroll direction="up" className="proposal-header-center">
            <div className="proposal-section-eyebrow proposal-section-eyebrow--center">
              <span className="proposal-num">{profile.values.num}</span>
              <span className="proposal-eyebrow-sep" />
              <span className="proposal-eyebrow-text">{profile.proposalTag}</span>
            </div>
            <h2 className="proposal-heading-lg">{profile.values.title}</h2>
            <p className="proposal-subtitle">{profile.values.intro}</p>
          </RevealOnScroll>

          <div className="proposal-values-grid">
            {profile.values.items.map((val, idx) => (
              <RevealOnScroll key={val.key} direction="up" delay={idx * 90}>
                <article className="proposal-value-card">
                  <div className="proposal-value-top">
                    <div className="proposal-value-icon">{getValueIcon(val.key)}</div>
                    <span className="proposal-value-idx">0{idx + 1}</span>
                  </div>
                  <h3 className="proposal-value-title">{val.title}</h3>
                  <p className="proposal-value-desc">{val.desc}</p>
                </article>
              </RevealOnScroll>
            ))}
          </div>

          <RevealOnScroll direction="up" delay={140} className="proposal-culture-banner">
            <div className="proposal-culture-left">
              <span className="proposal-culture-label">
                <ShieldCheck size={15} strokeWidth={2.2} />
                <span>{profile.values.cultureLabel}</span>
              </span>
              <div className="proposal-culture-pillars">
                {profile.values.culturePillars.map((pillar, i) => (
                  <span key={pillar} className="proposal-culture-pillar">
                    {pillar}
                    {i < profile.values.culturePillars.length - 1 && (
                      <span className="proposal-culture-dot" aria-hidden="true">
                        •
                      </span>
                    )}
                  </span>
                ))}
              </div>
            </div>
            <p className="proposal-culture-text">{profile.values.cultureText}</p>
          </RevealOnScroll>
        </div>
      </section>

      {/* ================= 04: SIGNATURE ACTIVITIES ================= */}
      <section id="proposal-activities" className="proposal-section proposal-section--light">
        <div className="proposal-container">
          <RevealOnScroll direction="up" className="proposal-header-split">
            <div>
              <div className="proposal-section-eyebrow">
                <span className="proposal-num">{profile.activities.num}</span>
                <span className="proposal-eyebrow-sep" />
                <span className="proposal-eyebrow-text">{profile.proposalTag}</span>
              </div>
              <h2 className="proposal-heading-lg">{profile.activities.title}</h2>
              <p className="proposal-subtitle proposal-subtitle--left">
                {profile.activities.intro}
              </p>
            </div>
            <Link href="/activity" className="proposal-outline-link">
              <span>{profile.activities.viewAllCta}</span>
              <ArrowRight size={16} strokeWidth={2.2} />
            </Link>
          </RevealOnScroll>

          <div className="proposal-activities-grid">
            {profile.activities.items.map((act, idx) => (
              <RevealOnScroll key={act.id} direction="up" delay={idx * 90}>
                <article className="proposal-activity-card">
                  <div className="proposal-activity-head">
                    <div className="proposal-activity-icon">{getActivityIcon(act.icon)}</div>
                    <div className="proposal-activity-head-text">
                      <span className="proposal-activity-badge">{act.badge}</span>
                      <h3 className="proposal-activity-title">{act.title}</h3>
                    </div>
                  </div>

                  <div className="proposal-activity-body">
                    <div className="proposal-activity-block">
                      <h4 className="proposal-activity-label">
                        {profile.activities.labels.objective}
                      </h4>
                      <p className="proposal-activity-text">{act.objective}</p>
                    </div>

                    <div className="proposal-activity-block proposal-activity-block--pill">
                      <h4 className="proposal-activity-label">
                        {profile.activities.labels.participants}
                      </h4>
                      <p className="proposal-activity-text">{act.participants}</p>
                    </div>

                    <div className="proposal-activity-block">
                      <h4 className="proposal-activity-label">
                        {profile.activities.labels.impact}
                      </h4>
                      <p className="proposal-activity-text">{act.impact}</p>
                    </div>
                  </div>
                </article>
              </RevealOnScroll>
            ))}
          </div>
        </div>
      </section>

      {/* ================= 05: WHO IS FEC FOR ================= */}
      <section id="proposal-audience" className="proposal-section proposal-section--tinted">
        <div className="proposal-container">
          <RevealOnScroll direction="up" className="proposal-audience-card proposal-audience-card--wide">
            <div className="proposal-audience-wide-left">
              <div className="proposal-section-eyebrow">
                <span className="proposal-num">{profile.audience.num}</span>
                <span className="proposal-eyebrow-sep" />
                <span className="proposal-eyebrow-text">FPTU ENGLISH CLUB</span>
              </div>
              <h2 className="proposal-heading">{profile.audience.title}</h2>
              <p className="proposal-paragraph">{profile.audience.intro}</p>

              <div className="proposal-audience-note">{profile.audience.note}</div>

              <div className="proposal-audience-actions">
                {canApply ? (
                  <Link href="/apply" className="proposal-btn-primary">
                    <span>{t.hero.joinNow}</span>
                    <ArrowRight size={16} strokeWidth={2.2} />
                  </Link>
                ) : isClubMember ? (
                  <Link
                    href={isStaff ? "/admin" : "/dashboard"}
                    className="proposal-btn-primary"
                  >
                    <span>
                      {isStaff
                        ? vi
                          ? "Mở trang Quản trị"
                          : "Open Admin Console"
                        : vi
                          ? "Xem tiến độ cá nhân"
                          : "View My Dashboard"}
                    </span>
                    <ArrowRight size={16} strokeWidth={2.2} />
                  </Link>
                ) : null}
                <Link href="/about" className="proposal-btn-ghost">
                  <span>{vi ? "Xem cơ cấu tổ chức & Về chúng tôi" : "Organization & About Us"}</span>
                  <ArrowRight size={15} strokeWidth={2.1} />
                </Link>
              </div>
            </div>

            <div className="proposal-audience-wide-right">
              <ul className="proposal-audience-list proposal-audience-list--cards">
                {profile.audience.items.map((item, idx) => (
                  <li key={idx}>
                    <CheckCircle2 size={20} strokeWidth={2.2} className="proposal-check-icon" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </RevealOnScroll>

          {/* Compact Platform Strip */}
          <div className="proposal-portal-strip">
            <div className="proposal-portal-head">
              <h3>{profile.portalStrip.title}</h3>
              <p>{profile.portalStrip.subtitle}</p>
            </div>
            <div className="proposal-portal-grid">
              {profile.portalStrip.items.map((item, idx) => (
                <Link key={item.href} href={item.href} className="proposal-portal-card">
                  <div className="proposal-portal-icon">{getPortalIcon(idx)}</div>
                  <div className="proposal-portal-content">
                    <h4>{item.title}</h4>
                    <p>{item.desc}</p>
                    <span className="proposal-portal-action">
                      <span>{item.action}</span>
                      <ArrowRight size={14} strokeWidth={2.3} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
