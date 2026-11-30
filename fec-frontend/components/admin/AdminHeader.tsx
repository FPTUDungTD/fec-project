"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ArrowLeft, LogOut, ShieldCheck } from "lucide-react";

export default function AdminHeader() {
  const { user, recruitment, logout } = useAuth();
  const router = useRouter();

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
              <span>FEC Admin Operations Console</span>
            </div>
            <div style={{ fontSize: "0.78rem", opacity: 0.9 }}>
              Cổng tuyển quân:{" "}
              <strong>{recruitment.recruitmentOpen ? "ĐANG MỞ (ON)" : "ĐANG ĐÓNG (OFF)"}</strong>
              {user ? ` • ${user.fullName || user.email} (${user.role})` : ""}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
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
            <ArrowLeft size={15} /> Website FEC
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
              <LogOut size={15} /> Đăng xuất
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
