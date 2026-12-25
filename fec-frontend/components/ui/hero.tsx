"use client";

import Link from "next/link";
import SubNav from "./subnav";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { ArrowRight, Compass } from "lucide-react";
import "./hero.css";

export default function Hero() {
  const { t } = useLanguage();
  const { isClubMember, recruitment } = useAuth();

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

  return (
    <section className="hero-section">
      <SubNav />

      <div className="hero-content">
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
      </div>
    </section>
  );
}
