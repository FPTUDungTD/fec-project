"use client";

import { useLanguage } from "@/context/LanguageContext";
import { RevealOnScroll, AnimatedCounter } from "./RevealOnScroll";
import "./highlight.css";

export default function Highlights() {
  const { t } = useLanguage();

  return (
    <section className="stats-section">
      <div className="stats-container">
        <RevealOnScroll direction="up" className="stats-header">
          <span className="stats-badge">{t.highlights.badge}</span>
          <h2 className="stats-title">
            {t.highlights.title}{" "}
            <span className="text-red">{t.highlights.titleHighlight}</span>
          </h2>
          <p className="stats-subtitle">{t.highlights.subtitle}</p>
        </RevealOnScroll>

        <div className="stats-grid">
          {t.highlights.stats.map((item, index) => (
            <RevealOnScroll
              key={index}
              direction="zoom"
              delay={index * 110}
              className="stat-reveal-cell"
            >
              <div className="stat-card">
                <div className="stat-number">
                  <AnimatedCounter value={item.number} />
                </div>
                <h3 className="stat-label">{item.label}</h3>
                <p className="stat-desc">{item.desc}</p>
              </div>
            </RevealOnScroll>
          ))}
        </div>
      </div>
    </section>
  );
}
