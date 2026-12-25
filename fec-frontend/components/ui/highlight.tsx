"use client";

import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { RevealOnScroll } from "./RevealOnScroll";
import { ArrowRight } from "lucide-react";
import "./highlight.css";

export default function Highlights() {
  const { t } = useLanguage();
  const { socialProof } = t.highlights;

  return (
    <section className="stats-section">
      <div className="stats-container">
        <div className="club-gallery-block" style={{ marginTop: 0 }}>
          <RevealOnScroll direction="up" className="club-gallery-header">
            <div>
              <h3 className="club-gallery-title">{socialProof.galleryTitle}</h3>
              <p className="club-gallery-subtitle">{socialProof.gallerySubtitle}</p>
            </div>
            <Link href="/about" className="club-gallery-link">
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
