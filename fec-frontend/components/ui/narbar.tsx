"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { resolveMediaUrl } from "@/lib/api";
import {
  Menu,
  X,
  LogIn,
  UserPlus,
  LogOut,
  ShieldCheck,
  LayoutDashboard,
  Sparkles,
} from "lucide-react";
import LanguageSwitcher from "./LanguageSwitcher";
import "./narbar.css";

export default function Narbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const { t, locale } = useLanguage();
  const { user, isClubMember, isStaff, recruitment, logout } = useAuth();
  const router = useRouter();

  const isApplyOpen = recruitment.recruitmentOpen;
  const showApplyButton = !isClubMember;
  const avatarSrc = resolveMediaUrl(user?.avatarUrl);
  const userInitial = ((user?.fullName || user?.username || "U").trim()[0] || "U").toUpperCase();

  const handleLogout = async () => {
    await logout();
    setMobileMenuOpen(false);
    router.push("/");
  };

  return (
    <header className="Header">
      <div className="Header-container">
        <Link href="/" className="Header-left" onClick={() => setMobileMenuOpen(false)}>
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
              <Link href="/dashboard" className="Button-dashboard" title="Tiến độ & Vé của tôi">
                <LayoutDashboard size={15} strokeWidth={2.2} />
                <span>{locale === "vi" ? "Tiến độ" : "Dashboard"}</span>
              </Link>

              {isStaff && (
                <Link href="/admin" className="Button-admin-link">
                  <ShieldCheck size={15} strokeWidth={2.2} />
                  <span>Admin</span>
                </Link>
              )}

              <Link
                href="/dashboard"
                className="Header-user-pill"
                title={locale === "vi" ? "Chỉnh sửa hồ sơ & Avatar" : "Edit profile & avatar"}
              >
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={user.fullName || user.username}
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: "50%",
                      objectFit: "cover",
                      border: "1px solid #fecaca",
                      flexShrink: 0,
                    }}
                  />
                ) : (
                  <span
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: "50%",
                      background: "rgb(221, 43, 43)",
                      color: "#ffffff",
                      fontSize: "0.7rem",
                      fontWeight: 800,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {userInitial}
                  </span>
                )}
                <span className="Header-user-name">{user.fullName || user.username}</span>
                <span className={`Header-role-tag role-${user.role.toLowerCase()}`}>
                  {user.role}
                </span>
              </Link>

              <button
                type="button"
                className="Button-logout"
                onClick={handleLogout}
                title={locale === "vi" ? "Đăng xuất" : "Logout"}
              >
                <LogOut size={15} strokeWidth={2.2} />
              </button>
            </div>
          ) : (
            <>
              <Link href="/login" className="Button-login">
                <LogIn size={15} strokeWidth={2.2} />
                <span>{t.navbar.login}</span>
              </Link>
              <Link href="/register" className="Button-signin">
                <UserPlus size={15} strokeWidth={2.2} />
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
            aria-label={mobileMenuOpen ? "Đóng menu" : "Mở menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={22} strokeWidth={2.2} /> : <Menu size={22} strokeWidth={2.2} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="mobile-menu-drawer">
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
            <Link href="/material" className="mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>
              {t.subnav.material}
            </Link>
            <Link href="/practice" className="mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>
              {locale === "vi" ? "Luyện tập Quiz" : "Quiz Practice"}
            </Link>
            <Link href="/tutor" className="mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>
              <Sparkles size={14} style={{ display: "inline", marginRight: 6 }} />
              {locale === "vi" ? "Gia sư AI 24/7" : "AI English Tutor"}
            </Link>
            <Link href="/verify" className="mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>
              {locale === "vi" ? "Tra cứu chứng chỉ" : "Verify Certificate"}
            </Link>
            <Link href="/about" className="mobile-nav-link" onClick={() => setMobileMenuOpen(false)}>
              {t.subnav.about}
            </Link>
            {showApplyButton && isApplyOpen && (
              <Link href="/apply" className="mobile-nav-link" style={{ color: "#059669" }} onClick={() => setMobileMenuOpen(false)}>
                {t.navbar.applyNow}
              </Link>
            )}
          </div>

          <div className="mobile-menu-auth">
            {user ? (
              <>
                <Link
                  href={isStaff ? "/admin" : "/dashboard"}
                  className="mobile-auth-btn signup-btn-primary"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <LayoutDashboard size={16} strokeWidth={2.2} />
                  <span>{isStaff ? "Admin Console" : "Dashboard"}</span>
                </Link>
                <button
                  type="button"
                  className="mobile-auth-btn login-btn-subtle"
                  onClick={handleLogout}
                >
                  <LogOut size={16} strokeWidth={2.2} />
                  <span>{locale === "vi" ? "Đăng xuất" : "Logout"}</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="mobile-auth-btn login-btn-subtle"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <LogIn size={16} strokeWidth={2.2} />
                  <span>{t.navbar.login}</span>
                </Link>
                <Link
                  href="/register"
                  className="mobile-auth-btn signup-btn-primary"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <UserPlus size={16} strokeWidth={2.2} />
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
