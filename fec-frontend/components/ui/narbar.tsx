"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import UserAvatar from "./UserAvatar";
import {
  Menu,
  X,
  LogIn,
  UserPlus,
  LogOut,
  ShieldCheck,
  LayoutDashboard,
  ChevronDown,
  User as UserIcon,
} from "lucide-react";
import LanguageSwitcher from "./LanguageSwitcher";
import "./narbar.css";

export default function Narbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [userMenuOpen, setUserMenuOpen] = useState<boolean>(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const { t, locale } = useLanguage();
  const { user, isClubMember, isStaff, recruitment, logout } = useAuth();
  const router = useRouter();

  const isApplyOpen = recruitment.recruitmentOpen;
  const showApplyButton = !isClubMember;

  useEffect(() => {
    if (!userMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setUserMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [userMenuOpen]);

  const handleLogout = async () => {
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    await logout();
    router.push("/");
  };

  return (
    <header className="Header">
      <div className="Header-container">
        <Link
          href="/"
          className="Header-left"
          data-fec-brand-target="true"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="Header-logo-badge">FEC</div>
          <div className="Header-text">
            <h1>FEC</h1>
            <p>{t.navbar.logoSub}</p>
          </div>
        </Link>

        {/* Desktop Actions */}
        <div className="Header-right desktop-only">
          <LanguageSwitcher theme="light" />

          {showApplyButton &&
            (isApplyOpen ? (
              <Link href="/apply" className="Button-apply">
                {t.navbar.applyNow}
              </Link>
            ) : (
              <span className="Button-apply-disabled" title={t.navbar.applyTooltip}>
                {t.navbar.applyClosed}
              </span>
            ))}

          {user ? (
            <div className="Header-user-actions">
              <Link href="/dashboard" className="Button-dashboard">
                <LayoutDashboard size={15} strokeWidth={2.1} />
                <span>{t.navbar.progress}</span>
              </Link>

              <div className="Header-user-menu" ref={userMenuRef}>
                <button
                  type="button"
                  className={`Header-user-pill ${userMenuOpen ? "open" : ""}`}
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                >
                  <UserAvatar
                    src={user.avatarUrl}
                    name={user.fullName || user.username}
                    size={24}
                  />
                  <span className="Header-user-name">{user.fullName || user.username}</span>
                  <ChevronDown
                    size={14}
                    strokeWidth={2.2}
                    className={`Header-user-chevron ${userMenuOpen ? "rotated" : ""}`}
                  />
                </button>

                {userMenuOpen && (
                  <div className="Header-user-dropdown" role="menu">
                    <div className="Header-dropdown-meta">
                      <div className="Header-dropdown-fullname">
                        {user.fullName || user.username}
                      </div>
                      <div className="Header-dropdown-email">{user.email}</div>
                      <span className={`Header-role-tag role-${user.role.toLowerCase()}`}>
                        {user.role}
                      </span>
                    </div>

                    <div className="Header-dropdown-divider" />

                    <Link
                      href="/dashboard?edit=1"
                      className="Header-dropdown-item"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                    >
                      <UserIcon size={15} strokeWidth={2} />
                      <span>{t.navbar.profile}</span>
                    </Link>

                    {isStaff && (
                      <Link
                        href="/admin"
                        className="Header-dropdown-item"
                        role="menuitem"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <ShieldCheck size={15} strokeWidth={2} />
                        <span>{t.navbar.admin}</span>
                      </Link>
                    )}

                    <div className="Header-dropdown-divider" />

                    <button
                      type="button"
                      className="Header-dropdown-item danger"
                      role="menuitem"
                      onClick={handleLogout}
                    >
                      <LogOut size={15} strokeWidth={2} />
                      <span>{t.navbar.logout}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>
              <Link href="/login" className="Button-login">
                <LogIn size={15} strokeWidth={2.1} />
                <span>{t.navbar.login}</span>
              </Link>
              <Link href="/register" className="Button-signin">
                <UserPlus size={15} strokeWidth={2.1} />
                <span>{t.navbar.signup}</span>
              </Link>
            </>
          )}
        </div>

        {/* Mobile controls */}
        <div className="Header-mobile-controls">
          <LanguageSwitcher theme="light" showText={false} />
          <button
            type="button"
            className="mobile-hamburger-btn"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={
              mobileMenuOpen
                ? locale === "vi"
                  ? "Đóng menu"
                  : "Close menu"
                : locale === "vi"
                  ? "Mở menu"
                  : "Open menu"
            }
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={22} strokeWidth={2.2} /> : <Menu size={22} strokeWidth={2.2} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="mobile-menu-drawer">
          {user && (
            <div className="mobile-user-card">
              <UserAvatar
                src={user.avatarUrl}
                name={user.fullName || user.username}
                size={38}
                twoLetters
              />
              <div className="mobile-user-meta">
                <div className="mobile-user-name">{user.fullName || user.username}</div>
                <div className="mobile-user-email">{user.email}</div>
              </div>
              <span className={`Header-role-tag role-${user.role.toLowerCase()}`}>
                {user.role}
              </span>
            </div>
          )}

          <div className="mobile-menu-links">
            <Link href="/" className="mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>
              {t.subnav.home}
            </Link>
            <Link href="/event" className="mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>
              {t.subnav.event}
            </Link>
            <Link href="/activity" className="mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>
              {t.subnav.activity}
            </Link>
            <div className="mobile-nav-group">
              <div className="mobile-nav-group-label">{t.subnav.learningHub}</div>
              <div className="mobile-nav-group-items">
                <Link href="/material" className="mobile-nav-sublink" onClick={() => setMobileMenuOpen(false)}>
                  {t.subnav.material}
                </Link>
                <Link href="/practice" className="mobile-nav-sublink" onClick={() => setMobileMenuOpen(false)}>
                  {t.subnav.practice}
                </Link>
                <Link href="/tutor" className="mobile-nav-sublink" onClick={() => setMobileMenuOpen(false)}>
                  {t.subnav.tutor}
                </Link>
              </div>
            </div>
            <Link href="/verify" className="mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>
              {t.subnav.verify}
            </Link>
            <Link href="/about" className="mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>
              {t.subnav.about}
            </Link>
            {showApplyButton && isApplyOpen && (
              <Link
                href="/apply"
                className="mobile-nav-link"
                style={{ color: "#dd2b2b" }}
                onClick={() => setMobileMenuOpen(false)}
              >
                {t.navbar.applyNow}
              </Link>
            )}
          </div>

          <div className="mobile-menu-auth">
            {user ? (
              <>
                <Link
                  href="/dashboard"
                  className="mobile-auth-btn signup-btn-primary"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <LayoutDashboard size={16} strokeWidth={2.1} />
                  <span>{t.navbar.progress}</span>
                </Link>
                {isStaff ? (
                  <Link
                    href="/admin"
                    className="mobile-auth-btn login-btn-subtle"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <ShieldCheck size={16} strokeWidth={2.1} />
                    <span>{t.navbar.admin}</span>
                  </Link>
                ) : (
                  <Link
                    href="/dashboard?edit=1"
                    className="mobile-auth-btn login-btn-subtle"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <UserIcon size={16} strokeWidth={2.1} />
                    <span>{t.navbar.profile}</span>
                  </Link>
                )}
                <button
                  type="button"
                  className="mobile-auth-btn login-btn-subtle mobile-logout-full"
                  onClick={handleLogout}
                >
                  <LogOut size={16} strokeWidth={2.1} />
                  <span>{t.navbar.logout}</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="mobile-auth-btn login-btn-subtle"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <LogIn size={16} strokeWidth={2.1} />
                  <span>{t.navbar.login}</span>
                </Link>
                <Link
                  href="/register"
                  className="mobile-auth-btn signup-btn-primary"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <UserPlus size={16} strokeWidth={2.1} />
                  <span>{t.navbar.signup}</span>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export { Narbar as Navbar };
