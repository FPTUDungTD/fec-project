"use client";

import Link from "next/link";
import SubNav from "./subnav";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { ArrowRight, Award, Compass } from "lucide-react";
import "./hero.css";

export default function Hero() {
  const { t, locale } = useLanguage();
  const { isClubMember, recruitment } = useAuth();
  const vi = locale === "vi";

  const primaryCta = isClubMember
    ? {
        href: "/practice",
        label: vi ? "Bắt đầu luyện tập" : "Start Practicing",
      }
    : recruitment.recruitmentOpen
      ? {
          href: "/apply",
          label: t.hero.joinNow,
        }
      : {
          href: "/event",
          label: vi ? "Khám phá sự kiện" : "Explore Events",
        };

  const secondaryCta = isClubMember
    ? {
        href: "/verify",
        label: vi ? "Tra cứu chứng chỉ" : "Verify Certificate",
        icon: "verify" as const,
      }
    : {
        href: "/about",
        label: t.hero.discoverMore,
        icon: "discover" as const,
      };

  return (
    <section className="hero-section">
      <SubNav />

      <div className="hero-content">
        <h1 className="hero-title hero-enter hero-enter--1">
          {t.hero.titlePart1} <br />
          <span className="hero-highlight">{t.hero.titleHighlight}</span>
          <br />
          {t.hero.titlePart2}
        </h1>
        <p className="hero-desc hero-enter hero-enter--2">{t.hero.desc}</p>
        <div className="hero-actions hero-enter hero-enter--3">
          <Link href={primaryCta.href} className="btn-primary">
            <span>{primaryCta.label}</span>
            <ArrowRight size={18} strokeWidth={2.3} />
          </Link>
          <Link href={secondaryCta.href} className="btn-secondary">
            {secondaryCta.icon === "verify" ? (
              <Award size={16} strokeWidth={2} />
            ) : (
              <Compass size={16} strokeWidth={2} />
            )}
            <span>{secondaryCta.label}</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
