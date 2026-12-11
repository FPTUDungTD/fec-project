"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import LanguageSwitcher from "@/components/ui/LanguageSwitcher";
import { resolveMediaUrl } from "@/lib/api";
import { ArrowLeft, LogOut, ShieldCheck } from "lucide-react";

export default function AdminHeader() {
  const { user, recruitment, logout } = useAuth();
  const { locale } = useLanguage();
  const vi = locale === "vi";
  const router = useRouter();
  const avatarSrc = resolveMediaUrl(user?.avatarUrl);
  const userInitial = ((user?.fullName || user?.username || "A").trim()[0] || "A").toUpperCase();

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 50,
        background: "linear-gradient(135deg, rgb(221, 43, 43), rgb(165, 22, 22))",
        color: "#ffffff",
        padding: "0.9rem 1.75rem",
        boxShadow: "0 4px 16px rgba(185, 28, 28, 0.25)",
      }}
    >
      <div
        style={{
          maxWidth: 1240,
          margin: "0 auto",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "1rem",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
          <div
            style={{
              background: "#ffffff",
              color: "rgb(221, 43, 43)",
              fontWeight: 900,
              fontSize: "1.05rem",
              padding: "0.4rem 0.7rem",
              borderRadius: "0.55rem",
            }}
          >
            FEC
          </div>
          <div>
            <div style={{ fontWeight: 900, fontSize: "1.1rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <ShieldCheck size={18} />
              <span>{vi ? "Quản trị FEC" : "FEC Admin"}</span>
            </div>
            <div style={{ fontSize: "0.78rem", opacity: 0.9 }}>
              {vi ? "Tuyển thành viên:" : "Recruitment:"}{" "}
              <strong>
                {recruitment.recruitmentOpen
                  ? vi
                    ? "Đang mở"
                    : "Open"
                  : vi
                    ? "Đang đóng"
                    : "Closed"}
              </strong>
              {user ? ` • ${user.fullName || user.email} (${user.role})` : ""}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", flexWrap: "wrap" }}>
          <LanguageSwitcher theme="dark" />
          {user && (
            <Link
              href="/dashboard?edit=1"
              title={vi ? "Hồ sơ cá nhân" : "Profile"}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.45rem",
                padding: "0.3rem 0.75rem 0.3rem 0.35rem",
                borderRadius: "9999px",
                background: "rgba(255,255,255,0.18)",
                color: "#ffffff",
                fontSize: "0.82rem",
                fontWeight: 700,
              }}
            >
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={user.fullName || user.username}
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: "50%",
                    objectFit: "cover",
                    border: "1.5px solid rgba(255,255,255,0.7)",
                  }}
                />
              ) : (
                <span
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: "50%",
                    background: "#ffffff",
                    color: "rgb(185, 28, 28)",
                    fontSize: "0.75rem",
                    fontWeight: 800,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {userInitial}
                </span>
              )}
              <span>{vi ? "Hồ sơ" : "Profile"}</span>
            </Link>
          )}

          <Link
            href="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
              padding: "0.45rem 0.95rem",
              borderRadius: "0.55rem",
              background: "rgba(255,255,255,0.16)",
              color: "#ffffff",
              fontSize: "0.85rem",
              fontWeight: 700,
            }}
          >
            <ArrowLeft size={15} /> {vi ? "Trang chủ" : "Website"}
          </Link>

          {user && (
            <button
              type="button"
              onClick={handleLogout}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
                padding: "0.45rem 0.9rem",
                borderRadius: "0.55rem",
                background: "#ffffff",
                color: "rgb(185, 28, 28)",
                border: "none",
                fontSize: "0.85rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <LogOut size={15} /> {vi ? "Đăng xuất" : "Log out"}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
