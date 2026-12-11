"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Home } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import Navbar from "@/components/ui/narbar";
import Footer from "@/components/ui/footer";
import "@/components/ui/fec-modules.css";

export default function NotFound() {
  const router = useRouter();
  const { locale } = useLanguage();
  const vi = locale === "vi";

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", background: "#fafafa" }}>
      <Navbar />
      <main style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "3rem 1.5rem" }}>
        <div className="fec-card" style={{ maxWidth: 480, width: "100%", textAlign: "center", padding: "2.75rem 2rem" }}>
          <div style={{ fontSize: "3.25rem", fontWeight: 900, color: "rgb(221, 43, 43)", lineHeight: 1, marginBottom: "0.75rem" }}>
            404
          </div>
          <h1 style={{ fontSize: "1.45rem", fontWeight: 800, color: "#111827", marginBottom: "0.5rem" }}>
            {vi ? "Không tìm thấy trang" : "Page not found"}
          </h1>
          <p style={{ fontSize: "0.92rem", color: "#6b7280", marginBottom: "1.75rem", lineHeight: 1.55 }}>
            {vi
              ? "Đường dẫn bạn truy cập không tồn tại hoặc đã được thay đổi."
              : "The page you are looking for doesn't exist or has been moved."}
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: "0.65rem", flexWrap: "wrap" }}>
            <button type="button" className="fec-btn-secondary" onClick={() => router.back()}>
              <ArrowLeft size={16} strokeWidth={2.2} />
              <span>{vi ? "Quay lại" : "Go back"}</span>
            </button>
            <Link href="/" className="fec-btn-primary">
              <Home size={16} strokeWidth={2.2} />
              <span>{vi ? "Trang chủ" : "Home"}</span>
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
