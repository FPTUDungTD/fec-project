"use client";

import React, { useEffect, useRef, useState } from "react";
import { apiFetch, extractTicketCode } from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";
import { Camera, CameraOff, CheckCircle2, AlertTriangle, XCircle, QrCode } from "lucide-react";

interface CheckinLog {
  id: number;
  code: string;
  status: "CHECKED_IN" | "ALREADY_CHECKED_IN" | "ERROR";
  message: string;
  attendeeName?: string;
  eventTitle?: string;
  time: string;
}

export default function QrScannerPanel({ onCheckinSuccess }: { onCheckinSuccess?: () => void }) {
  const { locale } = useLanguage();
  const vi = locale === "vi";
  const [cameraActive, setCameraActive] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [logs, setLogs] = useState<CheckinLog[]>([]);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const lastScannedRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });

  const performCheckin = async (rawCode: string) => {
    const trimmed = extractTicketCode(rawCode);
    if (!trimmed) return;

    // Prevent rapid double-firing from camera frames within 2.5 seconds
    const now = Date.now();
    if (lastScannedRef.current.code === trimmed && now - lastScannedRef.current.at < 2500) {
      return;
    }
    lastScannedRef.current = { code: trimmed, at: now };

    setSubmitting(true);
    try {
      const res = await apiFetch<{
        status: "CHECKED_IN" | "ALREADY_CHECKED_IN";
        alreadyCheckedIn: boolean;
        message: string;
        ticket: { attendeeName: string; eventTitle: string; ticketCode: string };
      }>("/checkin", {
        method: "POST",
        body: JSON.stringify({ ticketCode: trimmed }),
      });

      setLogs((prev) => [
        {
          id: Date.now(),
          code: res.ticket.ticketCode,
          status: res.status,
          message: res.message,
          attendeeName: res.ticket.attendeeName,
          eventTitle: res.ticket.eventTitle,
          time: new Date().toLocaleTimeString("vi-VN"),
        },
        ...prev,
      ]);
      onCheckinSuccess?.();
    } catch (err) {
      setLogs((prev) => [
        {
          id: Date.now(),
          code: trimmed,
          status: "ERROR",
          message: err instanceof Error ? err.message : "Mã vé không hợp lệ.",
          time: new Date().toLocaleTimeString("vi-VN"),
        },
        ...prev,
      ]);
    } finally {
      setSubmitting(false);
    }
  };

  const startCamera = async () => {
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const qr = new Html5Qrcode("fec-qr-reader");
      scannerRef.current = qr;
      await qr.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          performCheckin(decodedText);
        },
        () => {
          // ignore per-frame decode misses
        }
      );
      setCameraActive(true);
    } catch (err) {
      setLogs((prev) => [
        {
          id: Date.now(),
          code: "CAMERA",
          status: "ERROR",
          message:
            err instanceof Error
              ? `Không thể mở camera web (${err.message}). Bạn vẫn có thể nhập/dán mã vé UUID bên dưới.`
              : "Không thể mở camera web.",
          time: new Date().toLocaleTimeString("vi-VN"),
        },
        ...prev,
      ]);
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // ignore
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  return (
    <div className="fec-grid-2">
      <div className="fec-card" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
          <h3 style={{ fontSize: "1.1rem", fontWeight: 800, display: "flex", alignItems: "center", gap: "0.45rem" }}>
            <QrCode size={18} color="#dd2b2b" /> {vi ? "Quét mã QR" : "QR Scanner"}
          </h3>
          {cameraActive ? (
            <button type="button" className="fec-btn-secondary" onClick={stopCamera}>
              <CameraOff size={15} /> {vi ? "Tắt camera" : "Stop camera"}
            </button>
          ) : (
            <button type="button" className="fec-btn-primary" onClick={startCamera}>
              <Camera size={15} /> {vi ? "Bật camera" : "Start camera"}
            </button>
          )}
        </div>

        <div
          id="fec-qr-reader"
          style={{
            width: "100%",
            minHeight: 240,
            borderRadius: "0.85rem",
            background: "#111827",
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#9ca3af",
            fontSize: "0.88rem",
            padding: "1rem",
            textAlign: "center",
          }}
        >
          {!cameraActive &&
            (vi
              ? "Bấm 'Bật camera' để quét vé QR của thành viên."
              : "Click 'Start camera' to scan attendee QR tickets.")}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            performCheckin(manualCode);
            setManualCode("");
          }}
          style={{ display: "flex", gap: "0.5rem" }}
        >
          <input
            type="text"
            className="fec-input"
            placeholder={vi ? "Hoặc dán mã vé để check-in..." : "Or paste ticket code to check in..."}
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
          />
          <button type="submit" className="fec-btn-emerald" disabled={submitting || !manualCode.trim()}>
            Check-in
          </button>
        </form>
      </div>

      <div className="fec-card">
        <h3 style={{ fontSize: "1.1rem", fontWeight: 800, marginBottom: "1rem" }}>
          {vi ? "Lịch sử check-in" : "Check-in log"}
        </h3>
        {logs.length === 0 ? (
          <p style={{ color: "#6b7280", fontSize: "0.9rem" }}>
            {vi
              ? "Chưa có lượt quét nào trong phiên này."
              : "No scans recorded in this session yet."}
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem", maxHeight: 400, overflowY: "auto" }}>
            {logs.map((log) => (
              <div
                key={log.id}
                style={{
                  padding: "0.8rem 1rem",
                  borderRadius: "0.7rem",
                  border:
                    log.status === "CHECKED_IN"
                      ? "1px solid #a7f3d0"
                      : log.status === "ALREADY_CHECKED_IN"
                      ? "1px solid #fde68a"
                      : "1px solid #fecaca",
                  background:
                    log.status === "CHECKED_IN"
                      ? "#ecfdf5"
                      : log.status === "ALREADY_CHECKED_IN"
                      ? "#fffbeb"
                      : "#fef2f2",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 800, fontSize: "0.88rem" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                    {log.status === "CHECKED_IN" && <CheckCircle2 size={16} color="#059669" />}
                    {log.status === "ALREADY_CHECKED_IN" && <AlertTriangle size={16} color="#d97706" />}
                    {log.status === "ERROR" && <XCircle size={16} color="#dc2626" />}
                    {log.attendeeName || log.status}
                  </span>
                  <span style={{ fontSize: "0.75rem", color: "#6b7280" }}>{log.time}</span>
                </div>
                <div style={{ fontSize: "0.84rem", marginTop: "0.2rem" }}>{log.message}</div>
                {log.eventTitle && (
                  <div style={{ fontSize: "0.78rem", color: "#4b5563", marginTop: "0.15rem" }}>
                    Sự kiện: {log.eventTitle}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
