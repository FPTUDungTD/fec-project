"use client";

import Link from "next/link";
import SubNav from "./subnav";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { ArrowRight, Compass, Sparkles } from "lucide-react";
import "./hero.css";

export default function Hero() {
  const { t, locale } = useLanguage();
  const { isClubMember, recruitment } = useAuth();
  const vi = locale === "vi";
  const profile = t.clubProfile;

  const primaryCta = !isClubMember && recruitment.recruitmentOpen
    ? {
        href: "/apply",
        label: t.hero.joinNow,
      }
    : {
        href: "#proposal-intro",
        label: t.hero.discoverMore,
      };

  const secondaryCta = !isClubMember && recruitment.recruitmentOpen
    ? {
        href: "#proposal-intro",
        label: t.hero.discoverMore,
      }
    : {
        href: "#proposal-activities",
        label: t.hero.exploreActivities,
      };

  const proposalAnchors = [
    { href: "#proposal-intro", num: profile.intro.num, label: profile.intro.title },
    { href: "#proposal-mission", num: profile.mission.num, label: vi ? "Sứ mệnh" : "Mission" },
    { href: "#proposal-values", num: profile.values.num, label: vi ? "Giá trị cốt lõi" : "Core Values" },
    { href: "#proposal-activities", num: profile.activities.num, label: profile.activities.title },
    { href: "#proposal-org", num: profile.organization.num, label: profile.organization.title },
    { href: "#proposal-contact", num: profile.contact.num, label: vi ? "Liên hệ" : "Contact" },
  ];

  return (
    <section className="hero-section">
      <SubNav />

      <div className="hero-content">
        {t.hero.badge && (
          <div className="hero-badge hero-enter hero-enter--1">
            <Sparkles size={14} strokeWidth={2.3} />
            <span>{t.hero.badge}</span>
          </div>
        )}

        <h1 className="hero-title hero-enter hero-enter--1">
          {t.hero.titlePart1}{" "}
          <span className="hero-highlight">{t.hero.titleHighlight}</span>
          <br />
          <span className="hero-motto-line">{t.hero.titlePart2}</span>
        </h1>

        <p className="hero-desc hero-enter hero-enter--2">{t.hero.desc}</p>

        <div className="hero-actions hero-enter hero-enter--3">
          <Link href={primaryCta.href} className="btn-primary">
            <span>{primaryCta.label}</span>
            <ArrowRight size={18} strokeWidth={2.3} />
          </Link>
          <Link href={secondaryCta.href} className="btn-secondary">
            <Compass size={16} strokeWidth={2} />
            <span>{secondaryCta.label}</span>
          </Link>
        </div>

        <nav
          className="hero-proposal-nav hero-enter hero-enter--4"
          aria-label={vi ? "Mục lục hồ sơ CLB" : "Club profile sections"}
        >
          {proposalAnchors.map((item) => (
            <a key={item.href} href={item.href} className="hero-proposal-pill">
              <span className="hero-proposal-pill-num">{item.num}</span>
              <span>{item.label}</span>
            </a>
          ))}
        </nav>
      </div>
    </section>
  );
}
