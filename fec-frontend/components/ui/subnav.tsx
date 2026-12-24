"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import { BookOpen, ChevronDown, ClipboardCheck, Sparkles } from "lucide-react";
import "./subnav.css";

export default function SubNav() {
  const pathname = usePathname();
  const { t } = useLanguage();
  const [hubOpen, setHubOpen] = useState(false);
  const hubRef = useRef<HTMLDivElement | null>(null);

  const learningItems = [
    {
      name: t.subnav.material,
      desc: t.subnav.learningHubItems.materialDesc,
      href: "/material",
      icon: BookOpen,
    },
    {
      name: t.subnav.practice,
      desc: t.subnav.learningHubItems.practiceDesc,
      href: "/practice",
      icon: ClipboardCheck,
    },
    {
      name: t.subnav.tutor,
      desc: t.subnav.learningHubItems.tutorDesc,
      href: "/tutor",
      icon: Sparkles,
    },
  ];

  const isLearningActive = learningItems.some((item) =>
    pathname.startsWith(item.href)
  );

  useEffect(() => {
    if (!hubOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (hubRef.current && !hubRef.current.contains(event.target as Node)) {
        setHubOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setHubOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [hubOpen]);

  const isLinkActive = (href: string) =>
    href === "/"
      ? pathname === "/" || pathname === "/home"
      : pathname.startsWith(href);

  return (
    <nav className="Sub-nav" aria-label="Sub navigation">
      <div className="Sub-nav-container">
        <Link
          href="/"
          className={`Sub-nav-item ${isLinkActive("/") ? "active" : ""}`}
        >
          {t.subnav.home}
        </Link>

        <Link
          href="/event"
          className={`Sub-nav-item ${isLinkActive("/event") ? "active" : ""}`}
        >
          {t.subnav.event}
        </Link>

        <Link
          href="/activity"
          className={`Sub-nav-item ${isLinkActive("/activity") ? "active" : ""}`}
        >
          {t.subnav.activity}
        </Link>

        {/* Learning Hub Dropdown (Materials, Practice, AI Tutor) */}
        <div
          className={`Sub-nav-dropdown-wrap ${hubOpen ? "open" : ""}`}
          ref={hubRef}
        >
          <button
            type="button"
            className={`Sub-nav-item Sub-nav-dropdown-trigger ${
              isLearningActive ? "active" : ""
            }`}
            onClick={() => setHubOpen((prev) => !prev)}
            aria-expanded={hubOpen}
            aria-haspopup="menu"
          >
            <span>{t.subnav.learningHub}</span>
            <ChevronDown
              size={15}
              strokeWidth={2.4}
              className={`Sub-nav-chevron ${hubOpen ? "rotated" : ""}`}
            />
          </button>

          {hubOpen && (
            <div className="Sub-nav-dropdown-menu" role="menu">
              {learningItems.map((item) => {
                const Icon = item.icon;
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    role="menuitem"
                    className={`Sub-nav-dropdown-item ${active ? "active" : ""}`}
                    onClick={() => setHubOpen(false)}
                  >
                    <span className="Sub-nav-dropdown-icon">
                      <Icon size={16} strokeWidth={2.2} />
                    </span>
                    <span className="Sub-nav-dropdown-text">
                      <span className="Sub-nav-dropdown-title">{item.name}</span>
                      <span className="Sub-nav-dropdown-desc">{item.desc}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <Link
          href="/verify"
          className={`Sub-nav-item ${isLinkActive("/verify") ? "active" : ""}`}
        >
          {t.subnav.verify}
        </Link>

        <Link
          href="/about"
          className={`Sub-nav-item ${isLinkActive("/about") ? "active" : ""}`}
        >
          {t.subnav.about}
        </Link>
      </div>
    </nav>
  );
}
