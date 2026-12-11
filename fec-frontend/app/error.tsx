"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, RotateCcw, Home, AlertTriangle } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import Navbar from "@/components/ui/narbar";
import Footer from "@/components/ui/footer";
import "@/components/ui/fec-modules.css";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const { locale } = useLanguage();
  const vi = locale === "vi";

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", background: "#fafafa" }}>
      <Navbar />
      <main style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "3rem 1.5rem" }}>
        <div className="fec-card" style={{ maxWidth: 480, width: "100%", textAlign: "center", padding: "2.75rem 2rem" }}>
          <AlertTriangle
            size={42}
            color="#dd2b2b"
            strokeWidth={1.8}
            style={{ margin: "0 auto 0.85rem" }}
          />
          <h1 style={{ fontSize: "1.45rem", fontWeight: 800, color: "#111827", marginBottom: "0.5rem" }}>
            {vi ? "Đã xảy ra lỗi" : "Something went wrong"}
          </h1>
          <p style={{ fontSize: "0.92rem", color: "#6b7280", marginBottom: "1.75rem", lineHeight: 1.55 }}>
            {vi
              ? "Không thể tải trang này lúc này. Bạn có thể quay lại hoặc thử tải lại."
              : "We couldn't load this page right now. You can go back or try again."}
          </p>
          <div style={{ display: "flex", justifyContent: "center", gap: "0.65rem", flexWrap: "wrap" }}>
            <button type="button" className="fec-btn-secondary" onClick={() => router.back()}>
              <ArrowLeft size={16} strokeWidth={2.2} />
              <span>{vi ? "Quay lại" : "Go back"}</span>
            </button>
            <button type="button" className="fec-btn-primary" onClick={() => reset()}>
              <RotateCcw size={15} strokeWidth={2.2} />
              <span>{vi ? "Thử lại" : "Try again"}</span>
            </button>
            <Link href="/" className="fec-btn-secondary">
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
