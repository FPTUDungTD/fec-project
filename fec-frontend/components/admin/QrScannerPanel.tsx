"use client";

import React, { useEffect, useRef, useState } from "react";
import { apiFetch, extractTicketCode } from "@/lib/api";
import { useLanguage } from "@/context/LanguageContext";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  QrCode,
  RefreshCw,
  ImageUp,
} from "lucide-react";

interface CheckinLog {
  id: number;
  code: string;
  status: "CHECKED_IN" | "ALREADY_CHECKED_IN" | "ERROR";
  message: string;
  attendeeName?: string;
  eventTitle?: string;
  time: string;
}

interface CameraOption {
  id: string;
  label: string;
}

interface Html5QrcodeInstance {
  start: (
    cameraIdOrConfig: string | MediaTrackConstraints,
    configuration: {
      fps?: number;
      qrbox?: number | { width: number; height: number } | ((w: number, h: number) => { width: number; height: number });
      aspectRatio?: number;
    },
    qrCodeSuccessCallback: (decodedText: string) => void,
    qrCodeErrorCallback?: (errorMessage: string) => void
  ) => Promise<unknown>;
  stop: () => Promise<void>;
  clear: () => void;
  scanFile: (imageFile: File, showImage?: boolean) => Promise<string>;
}

const READER_ELEMENT_ID = "fec-qr-reader";

export default function QrScannerPanel({ onCheckinSuccess }: { onCheckinSuccess?: () => void }) {
  const { locale } = useLanguage();
  const vi = locale === "vi";
  const [cameraActive, setCameraActive] = useState(false);
  const [startingCamera, setStartingCamera] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [cameras, setCameras] = useState<CameraOption[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
  const [manualCode, setManualCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [logs, setLogs] = useState<CheckinLog[]>([]);
  const scannerRef = useRef<Html5QrcodeInstance | null>(null);
  const lastScannedRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
          time: new Date().toLocaleTimeString(vi ? "vi-VN" : "en-US"),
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
          message: err instanceof Error ? err.message : vi ? "Mã vé không hợp lệ." : "Invalid ticket code.",
          time: new Date().toLocaleTimeString(vi ? "vi-VN" : "en-US"),
        },
        ...prev,
      ]);
    } finally {
      setSubmitting(false);
    }
  };

  const formatCameraError = (err: unknown): string => {
    const raw =
      err instanceof Error
        ? `${err.name}: ${err.message}`
        : typeof err === "string"
          ? err
          : "";
    const lower = raw.toLowerCase();

    if (lower.includes("notallowed") || lower.includes("permission")) {
      return vi
        ? "Trình duyệt đang chặn quyền truy cập Camera. Hãy bấm biểu tượng ổ khóa trên thanh địa chỉ → Cho phép Camera rồi thử lại."
        : "Camera permission was denied. Click the lock icon in the address bar, allow Camera access, and try again.";
    }
    if (lower.includes("notreadable") || lower.includes("trackstart") || lower.includes("in use")) {
      return vi
        ? "Camera đang được ứng dụng khác sử dụng (ví dụ OBS, Zoom, Teams...). Hãy đóng ứng dụng đó rồi bật lại camera."
        : "Your camera is currently in use by another app (e.g., OBS, Zoom, Teams). Close it and try again.";
    }
    if (lower.includes("notfound") || lower.includes("overconstrained") || lower.includes("no camera")) {
      return vi
        ? "Không tìm thấy webcam/camera trên thiết bị. Bạn vẫn có thể chọn 'Quét từ ảnh' hoặc dán mã vé bên dưới."
        : "No camera found on this device. You can still scan from an image or paste the ticket code below.";
    }
    return vi
      ? `Không thể mở camera web${raw ? ` (${raw})` : ""}. Bạn vẫn có thể dùng 'Quét từ ảnh' hoặc dán mã vé bên dưới.`
      : `Could not open web camera${raw ? ` (${raw})` : ""}. You can scan from an image or paste the ticket code below.`;
  };

  const stopCamera = async () => {
    const current = scannerRef.current;
    scannerRef.current = null;
    if (current) {
      try {
        await current.stop();
      } catch {
        // ignore if already stopped
      }
      try {
        current.clear();
      } catch {
        // ignore clear error
      }
    }
    const container = document.getElementById(READER_ELEMENT_ID);
    if (container) {
      container.innerHTML = "";
    }
    setCameraActive(false);
  };

  const startCamera = async (preferredCameraId?: string) => {
    if (startingCamera) return;
    setCameraError("");

    if (typeof window === "undefined") return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      const msg = vi
        ? "Trình duyệt chỉ cho phép mở Camera qua kết nối HTTPS hoặc http://localhost. Nếu bạn đang mở qua địa chỉ IP mạng LAN (http://192.168...), hãy đổi sang HTTPS hoặc localhost."
        : "Browsers only allow camera access over HTTPS or http://localhost.";
      setCameraError(msg);
      return;
    }

    setStartingCamera(true);
    try {
      await stopCamera();
      const { Html5Qrcode } = await import("html5-qrcode");

      let availableCameras: CameraOption[] = [];
      try {
        const list = await Html5Qrcode.getCameras();
        availableCameras = (list || []).map((c, idx) => ({
          id: c.id,
          label: c.label || (vi ? `Camera ${idx + 1}` : `Camera ${idx + 1}`),
        }));
        setCameras(availableCameras);
      } catch {
        // getCameras may fail before permission is granted; fall back to facingMode constraints below
      }

      const scanConfig = {
        fps: 10,
        qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
          const edge = Math.max(150, Math.min(240, Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.72)));
          return { width: edge, height: edge };
        },
      };

      const candidates: Array<string | MediaTrackConstraints> = [];
      const explicitId = preferredCameraId || selectedCameraId;
      if (explicitId && availableCameras.some((c) => c.id === explicitId)) {
        candidates.push(explicitId);
      }
      if (availableCameras.length > 0) {
        // Prefer rear/back camera on phones, otherwise default to the first available webcam on laptops
        const rear = availableCameras.find((c) => /back|rear|environment/i.test(c.label));
        const ordered = rear
          ? [rear, ...availableCameras.filter((c) => c.id !== rear.id)]
          : availableCameras;
        for (const cam of ordered) {
          if (!candidates.includes(cam.id)) {
            candidates.push(cam.id);
          }
        }
      }
      // Generic fallbacks if getCameras() didn't return ids yet
      candidates.push({ facingMode: "environment" });
      candidates.push({ facingMode: "user" });

      let lastErr: unknown = null;
      let started = false;
      let usedCameraId = "";

      for (const candidate of candidates) {
        const container = document.getElementById(READER_ELEMENT_ID);
        if (container) container.innerHTML = "";
        const qr = new Html5Qrcode(READER_ELEMENT_ID) as unknown as Html5QrcodeInstance;
        try {
          await qr.start(
            candidate,
            scanConfig,
            (decodedText) => {
              performCheckin(decodedText);
            },
            () => {
              // ignore per-frame decode misses
            }
          );
          scannerRef.current = qr;
          started = true;
          if (typeof candidate === "string") {
            usedCameraId = candidate;
          }
          break;
        } catch (err) {
          lastErr = err;
          try {
            qr.clear();
          } catch {
            // ignore
          }
          // If user denied camera permission, don't keep prompting on fallback candidates
          const errStr = err instanceof Error ? `${err.name} ${err.message}`.toLowerCase() : String(err).toLowerCase();
          if (errStr.includes("notallowed") || errStr.includes("permission")) {
            break;
          }
        }
      }

      if (!started) {
        throw lastErr ?? new Error("No camera available");
      }

      // Refresh camera list now that permission has been granted (so labels become readable)
      try {
        const refreshed = await Html5Qrcode.getCameras();
        if (refreshed && refreshed.length > 0) {
          const mapped = refreshed.map((c, idx) => ({
            id: c.id,
            label: c.label || (vi ? `Camera ${idx + 1}` : `Camera ${idx + 1}`),
          }));
          setCameras(mapped);
          if (usedCameraId) {
            setSelectedCameraId(usedCameraId);
          } else if (!selectedCameraId) {
            setSelectedCameraId(mapped[0].id);
          }
        }
      } catch {
        // ignore
      }

      setCameraActive(true);
    } catch (err) {
      const friendly = formatCameraError(err);
      setCameraError(friendly);
      setLogs((prev) => [
        {
          id: Date.now(),
          code: "CAMERA",
          status: "ERROR",
          message: friendly,
          time: new Date().toLocaleTimeString(vi ? "vi-VN" : "en-US"),
        },
        ...prev,
      ]);
    } finally {
      setStartingCamera(false);
    }
  };

  const handleSwitchCamera = async (nextCameraId: string) => {
    setSelectedCameraId(nextCameraId);
    if (cameraActive) {
      await startCamera(nextCameraId);
    }
  };

  const handleScanImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCameraError("");
    try {
      const wasActive = cameraActive;
      if (wasActive) {
        await stopCamera();
      }
      const { Html5Qrcode } = await import("html5-qrcode");
      const qr = new Html5Qrcode(READER_ELEMENT_ID) as unknown as Html5QrcodeInstance;
      const decoded = await qr.scanFile(file, false);
      try {
        qr.clear();
      } catch {
        // ignore
      }
      await performCheckin(decoded);
    } catch {
      setCameraError(
        vi
          ? "Không đọc được mã QR từ ảnh này. Hãy chọn ảnh rõ mã QR hơn hoặc dán mã vé thủ công."
          : "Could not detect a QR code in this image. Try a clearer image or paste the ticket code."
      );
    }
  };

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
        scannerRef.current = null;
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
          <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className="fec-btn-secondary"
              style={{ padding: "0.45rem 0.75rem", fontSize: "0.82rem" }}
              onClick={() => fileInputRef.current?.click()}
              disabled={submitting}
            >
              <ImageUp size={15} /> {vi ? "Quét từ ảnh" : "Scan image"}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleScanImageFile}
              style={{ display: "none" }}
            />
            {cameraActive ? (
              <button type="button" className="fec-btn-secondary" onClick={stopCamera}>
                <CameraOff size={15} /> {vi ? "Tắt camera" : "Stop camera"}
              </button>
            ) : (
              <button
                type="button"
                className="fec-btn-primary"
                onClick={() => startCamera()}
                disabled={startingCamera}
              >
                <Camera size={15} />{" "}
                {startingCamera
                  ? vi
                    ? "Đang mở..."
                    : "Starting..."
                  : vi
                    ? "Bật camera"
                    : "Start camera"}
              </button>
            )}
          </div>
        </div>

        {cameras.length > 1 && (
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <RefreshCw size={14} color="#6b7280" />
            <select
              className="fec-select"
              style={{ padding: "0.4rem 0.65rem", fontSize: "0.84rem" }}
              value={selectedCameraId}
              onChange={(e) => handleSwitchCamera(e.target.value)}
            >
              {cameras.map((cam) => (
                <option key={cam.id} value={cam.id}>
                  {cam.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {cameraError && (
          <div className="fec-alert error" style={{ marginBottom: 0, fontSize: "0.85rem" }}>
            {cameraError}
          </div>
        )}

        {/* Keep #fec-qr-reader completely empty of React children to prevent DOM conflicts with html5-qrcode */}
        <div
          style={{
            position: "relative",
            width: "100%",
            minHeight: 260,
            borderRadius: "0.85rem",
            background: "#111827",
            overflow: "hidden",
          }}
        >
          <div id={READER_ELEMENT_ID} style={{ width: "100%", minHeight: 260 }} />
          {!cameraActive && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#9ca3af",
                fontSize: "0.88rem",
                padding: "1rem",
                textAlign: "center",
                pointerEvents: "none",
              }}
            >
              {startingCamera
                ? vi
                  ? "Đang xin quyền truy cập camera..."
                  : "Requesting camera access..."
                : vi
                  ? "Bấm 'Bật camera' để quét vé QR (hỗ trợ cả webcam laptop và điện thoại)."
                  : "Click 'Start camera' to scan QR tickets (works on laptop webcams and phones)."}
            </div>
          )}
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
                    {vi ? "Sự kiện:" : "Event:"} {log.eventTitle}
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
