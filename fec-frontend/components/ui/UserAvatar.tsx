"use client";

import React, { useState } from "react";
import { resolveMediaUrl } from "@/lib/api";

interface UserAvatarProps {
  src?: string | null;
  name?: string | null;
  size?: number;
  border?: string;
  variant?: "primary" | "soft" | "inverse";
  twoLetters?: boolean;
}

function getInitials(name?: string | null, twoLetters = false): string {
  const clean = (name || "U").trim();
  if (!twoLetters) {
    return (clean[0] || "U").toUpperCase();
  }
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export default function UserAvatar({
  src,
  name,
  size = 32,
  border,
  variant = "primary",
  twoLetters = false,
}: UserAvatarProps) {
  const resolved = resolveMediaUrl(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const showImage = Boolean(resolved && failedSrc !== resolved);

  const palette =
    variant === "inverse"
      ? { background: "#ffffff", color: "rgb(185, 28, 28)" }
      : variant === "soft"
        ? { background: "#fee2e2", color: "#b91c1c" }
        : {
            background: "linear-gradient(135deg, rgb(221, 43, 43), rgb(185, 28, 28))",
            color: "#ffffff",
          };

  const baseStyle: React.CSSProperties = {
    width: size,
    height: size,
    minWidth: size,
    minHeight: size,
    aspectRatio: "1 / 1",
    borderRadius: "50%",
    flexShrink: 0,
    boxSizing: "border-box",
    border: border || (variant === "inverse" ? "1.5px solid rgba(255,255,255,0.7)" : "1px solid #fecaca"),
  };

  if (showImage && resolved) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={resolved}
        alt={name || "Avatar"}
        onError={() => setFailedSrc(resolved)}
        style={{
          ...baseStyle,
          objectFit: "cover",
          display: "block",
          backgroundColor: "#f3f4f6",
        }}
      />
    );
  }

  return (
    <span
      aria-label={name || "User"}
      style={{
        ...baseStyle,
        ...palette,
        fontSize: Math.max(11, Math.round(size * (twoLetters ? 0.34 : 0.42))),
        fontWeight: 800,
        lineHeight: 1,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        userSelect: "none",
      }}
    >
      {getInitials(name, twoLetters)}
    </span>
  );
}
