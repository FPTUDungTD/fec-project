"use client";

import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { RevealOnScroll, AnimatedCounter } from "./RevealOnScroll";
import UserAvatar from "./UserAvatar";
import { ArrowRight, Quote } from "lucide-react";
import "./highlight.css";

export default function Highlights() {
  const { t } = useLanguage();
  const { socialProof } = t.highlights;

  return (
    <section className="stats-section">
      <div className="stats-container">
        <RevealOnScroll direction="up" className="stats-header">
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
                  <AnimatedCounter value={item.number} duration={1450} />
                </div>
                <h3 className="stat-label">{item.label}</h3>
                <p className="stat-desc">{item.desc}</p>
              </div>
            </RevealOnScroll>
          ))}
        </div>

        {/* Social Proof: Member Testimonials */}
        <div className="social-proof-block">
          <RevealOnScroll direction="up" className="social-proof-header">
            <span className="social-proof-eyebrow">{socialProof.eyebrow}</span>
            <h3 className="social-proof-title">{socialProof.testimonialsTitle}</h3>
            <p className="social-proof-subtitle">{socialProof.testimonialsSubtitle}</p>
          </RevealOnScroll>

          <div className="testimonials-grid">
            {socialProof.testimonials.map((item, idx) => (
              <RevealOnScroll
                key={item.name}
                direction="up"
                delay={idx * 100}
                className="testimonial-reveal-cell"
              >
                <article className="testimonial-card">
                  <div className="testimonial-top">
                    <span className="testimonial-quote-icon" aria-hidden="true">
                      <Quote size={18} strokeWidth={2.2} />
                    </span>
                    <span className="testimonial-badge">{item.badge}</span>
                  </div>
                  <p className="testimonial-quote">&ldquo;{item.quote}&rdquo;</p>
                  <div className="testimonial-author">
                    <UserAvatar
                      name={item.name}
                      size={40}
                      twoLetters
                      variant="soft"
                      border="2px solid #fecaca"
                    />
                    <div className="testimonial-author-meta">
                      <div className="testimonial-author-name">{item.name}</div>
                      <div className="testimonial-author-role">{item.role}</div>
                    </div>
                  </div>
                </article>
              </RevealOnScroll>
            ))}
          </div>
        </div>

        {/* Real Club Activity Gallery */}
        <div className="club-gallery-block">
          <RevealOnScroll direction="up" className="club-gallery-header">
            <div>
              <h3 className="club-gallery-title">{socialProof.galleryTitle}</h3>
              <p className="club-gallery-subtitle">{socialProof.gallerySubtitle}</p>
            </div>
            <Link href="/activity" className="club-gallery-link">
              <span>{socialProof.galleryCta}</span>
              <ArrowRight size={15} strokeWidth={2.2} />
            </Link>
          </RevealOnScroll>

          <div className="club-gallery-grid">
            {socialProof.gallery.map((photo, idx) => (
              <RevealOnScroll
                key={photo.image}
                direction="up"
                delay={idx * 90}
                className="club-gallery-cell"
              >
                <figure className="club-gallery-card">
                  <div className="club-gallery-img-wrap">
                    <Image
                      src={photo.image}
                      alt={photo.caption}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                      className="club-gallery-img"
                    />
                    <div className="club-gallery-overlay">
                      <span className="club-gallery-tag">{photo.tag}</span>
                      <figcaption className="club-gallery-caption">
                        {photo.caption}
                      </figcaption>
                    </div>
                  </div>
                </figure>
              </RevealOnScroll>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
