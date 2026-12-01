"use client";

import Link from "next/link";
import SubNav from "./subnav";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { ArrowRight, Compass } from "lucide-react";
import "./hero.css";

export default function Hero() {
  const { t } = useLanguage();
  const { recruitment } = useAuth();

  return (
    <section className="hero-section">
      <SubNav />

      <div className="hero-content">
        <span className="hero-badge hero-enter hero-enter--1">{t.hero.badge}</span>
        <h1 className="hero-title hero-enter hero-enter--2">
          {t.hero.titlePart1} <br />
          <span className="hero-highlight">{t.hero.titleHighlight}</span>
          <br />
          {t.hero.titlePart2}
        </h1>
        <p className="hero-desc hero-enter hero-enter--3">{t.hero.desc}</p>
        <div className="hero-actions hero-enter hero-enter--4">
          {recruitment.recruitmentOpen ? (
            <Link href="/apply" className="btn-primary">
              <span>{t.hero.joinNow}</span>
              <ArrowRight size={18} strokeWidth={2.2} />
            </Link>
          ) : (
            <Link href="/event" className="btn-primary">
              <span>{t.features.eventAction}</span>
              <ArrowRight size={18} strokeWidth={2.2} />
            </Link>
          )}
          <Link href="/about" className="btn-secondary">
            <Compass size={18} strokeWidth={2.2} />
            <span>{t.hero.discoverMore}</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
