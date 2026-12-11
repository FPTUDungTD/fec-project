"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Calendar,
  Clock,
  MapPin,
  User as UserIcon,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Ticket,
  ShieldCheck,
  ArrowLeft,
  LogIn,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import "./fec-modules.css";

interface PublicTicketInfo {
  ticketCode: string;
  valid: boolean;
  status: "REGISTERED" | "CHECKED_IN" | "CANCELLED" | string;
  attendeeName: string;
  attendeeEmailMasked?: string;
  studentId?: string | null;
  eventId: number;
  eventTitle: string;
  eventCategory?: string;
  eventDate?: string;
  eventTime?: string;
  eventLocation?: string;
  checkedInAt?: string | null;
}

export default function TicketCheckinView({ code }: { code: string }) {
  const { user, isStaff } = useAuth();
  const { locale } = useLanguage();
  const vi = locale === "vi";

  const [ticket, setTicket] = useState<PublicTicketInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [checkingIn, setCheckingIn] = useState(false);
  const [checkinMsg, setCheckinMsg] = useState<{
    type: "success" | "warn" | "error";
    text: string;
  } | null>(null);

  const loadTicket = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await apiFetch<PublicTicketInfo>(
        `/public/tickets/${encodeURIComponent(code)}`,
        { auth: false }
      );
      setTicket(data);
    } catch (err) {
      setTicket(null);
      setError(
        err instanceof Error
          ? err.message
          : vi
            ? "Không tìm thấy vé sự kiện hợp lệ."
            : "Valid event ticket not found."
      );
    } finally {
      setLoading(false);
    }
  }, [code, vi]);

  useEffect(() => {
    loadTicket();
  }, [loadTicket]);

  const handleStaffCheckin = async () => {
    if (!ticket) return;
    setCheckingIn(true);
    setCheckinMsg(null);
    try {
      const res = await apiFetch<{
        status: "CHECKED_IN" | "ALREADY_CHECKED_IN";
        alreadyCheckedIn: boolean;
        message: string;
        ticket: { checkedInAt?: string | null; status: string };
      }>("/checkin", {
        method: "POST",
        body: JSON.stringify({ ticketCode: ticket.ticketCode }),
      });

      setCheckinMsg({
        type: res.alreadyCheckedIn ? "warn" : "success",
        text: res.message,
      });
      setTicket((prev) =>
        prev
          ? {
              ...prev,
              status: "CHECKED_IN",
              checkedInAt: res.ticket?.checkedInAt ?? new Date().toISOString(),
            }
          : prev
      );
    } catch (err) {
      setCheckinMsg({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : vi
              ? "Check-in thất bại."
              : "Check-in failed.",
      });
    } finally {
      setCheckingIn(false);
    }
  };

  const isCheckedIn = ticket?.status === "CHECKED_IN";
  const isCancelled = ticket?.status === "CANCELLED";

  return (
    <section className="fec-section" style={{ paddingTop: "2.5rem", paddingBottom: "3.5rem" }}>
      <div className="fec-container" style={{ maxWidth: 620 }}>
        <div style={{ marginBottom: "1rem" }}>
          <Link
            href="/event"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.4rem",
              fontSize: "0.88rem",
              fontWeight: 700,
              color: "#4b5563",
              textDecoration: "none",
            }}
          >
            <ArrowLeft size={15} />
            <span>{vi ? "Quay lại Sự kiện FEC" : "Back to FEC Events"}</span>
          </Link>
        </div>

        <div className="fec-card" style={{ padding: "1.75rem" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.75rem",
              flexWrap: "wrap",
              paddingBottom: "1rem",
              marginBottom: "1.25rem",
              borderBottom: "1px solid #f1f5f9",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.55rem" }}>
              <Ticket size={22} color="#dd2b2b" />
              <div>
                <h1 style={{ fontSize: "1.2rem", fontWeight: 800, color: "#111827", margin: 0 }}>
                  {vi ? "Vé Điện Tử Sự Kiện FEC" : "FEC Digital Event Ticket"}
                </h1>
                <p style={{ fontSize: "0.8rem", color: "#6b7280", margin: "0.1rem 0 0" }}>
                  FPTU English Club • QR Pass
                </p>
              </div>
            </div>

            {ticket && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  padding: "0.35rem 0.75rem",
                  borderRadius: "999px",
                  fontSize: "0.8rem",
                  fontWeight: 800,
                  background: isCheckedIn
                    ? "#ecfdf5"
                    : isCancelled
                      ? "#fef2f2"
                      : "#eff6ff",
                  color: isCheckedIn
                    ? "#047857"
                    : isCancelled
                      ? "#b91c1c"
                      : "#1d4ed8",
                  border: `1px solid ${
                    isCheckedIn ? "#a7f3d0" : isCancelled ? "#fecaca" : "#bfdbfe"
                  }`,
                }}
              >
                {isCheckedIn ? (
                  <CheckCircle2 size={14} />
                ) : isCancelled ? (
                  <XCircle size={14} />
                ) : (
                  <ShieldCheck size={14} />
                )}
                {isCheckedIn
                  ? vi
                    ? "Đã Check-in"
                    : "Checked In"
                  : isCancelled
                    ? vi
                      ? "Vé đã hủy"
                      : "Cancelled"
                    : vi
                      ? "Vé hợp lệ • Chưa check-in"
                      : "Valid • Not Checked In"}
              </span>
            )}
          </div>

          {loading ? (
            <p style={{ textAlign: "center", color: "#6b7280", padding: "2rem 0" }}>
              {vi ? "Đang xác thực mã vé QR..." : "Verifying QR ticket..."}
            </p>
          ) : error || !ticket ? (
            <div style={{ textAlign: "center", padding: "1.5rem 0.5rem" }}>
              <XCircle size={44} color="#dc2626" style={{ margin: "0 auto 0.75rem" }} />
              <h2 style={{ fontSize: "1.08rem", fontWeight: 800, color: "#111827", marginBottom: "0.4rem" }}>
                {vi ? "Vé không hợp lệ" : "Invalid Ticket"}
              </h2>
              <p style={{ color: "#6b7280", fontSize: "0.9rem", marginBottom: "1.25rem" }}>
                {error}
              </p>
              <Link href="/event" className="fec-btn-primary" style={{ textDecoration: "none" }}>
                {vi ? "Xem danh sách sự kiện" : "Browse Events"}
              </Link>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "1.15rem" }}>
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: "0.85rem",
                  padding: "1.1rem 1.2rem",
                }}
              >
                {ticket.eventCategory && (
                  <span
                    style={{
                      display: "inline-block",
                      fontSize: "0.72rem",
                      fontWeight: 800,
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                      color: "#dd2b2b",
                      marginBottom: "0.35rem",
                    }}
                  >
                    {ticket.eventCategory}
                  </span>
                )}
                <h2 style={{ fontSize: "1.12rem", fontWeight: 800, color: "#111827", margin: "0 0 0.75rem" }}>
                  {ticket.eventTitle}
                </h2>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem", fontSize: "0.88rem", color: "#374151" }}>
                  {ticket.eventDate && (
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <Calendar size={15} color="#dd2b2b" />
                      <span>{ticket.eventDate}</span>
                    </div>
                  )}
                  {ticket.eventTime && (
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <Clock size={15} color="#dd2b2b" />
                      <span>{ticket.eventTime}</span>
                    </div>
                  )}
                  {ticket.eventLocation && (
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <MapPin size={15} color="#dd2b2b" />
                      <span>{ticket.eventLocation}</span>
                    </div>
                  )}
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: "0.85rem",
                  padding: "1rem 1.15rem",
                  borderRadius: "0.85rem",
                  border: "1px solid #f1f5f9",
                  background: "#ffffff",
                }}
              >
                <div>
                  <div style={{ fontSize: "0.75rem", color: "#6b7280", fontWeight: 600 }}>
                    {vi ? "Người tham dự" : "Attendee"}
                  </div>
                  <div style={{ fontSize: "0.95rem", fontWeight: 800, color: "#111827", marginTop: "0.15rem", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                    <UserIcon size={15} color="#6b7280" />
                    <span>{ticket.attendeeName}</span>
                  </div>
                </div>

                {ticket.studentId && (
                  <div>
                    <div style={{ fontSize: "0.75rem", color: "#6b7280", fontWeight: 600 }}>
                      {vi ? "Mã sinh viên" : "Student ID"}
                    </div>
                    <div style={{ fontSize: "0.95rem", fontWeight: 800, color: "#111827", marginTop: "0.15rem" }}>
                      {ticket.studentId}
                    </div>
                  </div>
                )}

                {ticket.attendeeEmailMasked && (
                  <div>
                    <div style={{ fontSize: "0.75rem", color: "#6b7280", fontWeight: 600 }}>Email</div>
                    <div style={{ fontSize: "0.88rem", fontWeight: 600, color: "#374151", marginTop: "0.15rem" }}>
                      {ticket.attendeeEmailMasked}
                    </div>
                  </div>
                )}

                <div>
                  <div style={{ fontSize: "0.75rem", color: "#6b7280", fontWeight: 600 }}>
                    {vi ? "Mã vé" : "Ticket Code"}
                  </div>
                  <div
                    style={{
                      fontSize: "0.78rem",
                      fontFamily: "monospace",
                      color: "#374151",
                      marginTop: "0.2rem",
                      wordBreak: "break-all",
                    }}
                  >
                    {ticket.ticketCode}
                  </div>
                </div>
              </div>

              {checkinMsg && (
                <div
                  style={{
                    padding: "0.85rem 1rem",
                    borderRadius: "0.75rem",
                    fontSize: "0.9rem",
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    background:
                      checkinMsg.type === "success"
                        ? "#ecfdf5"
                        : checkinMsg.type === "warn"
                          ? "#fffbeb"
                          : "#fef2f2",
                    color:
                      checkinMsg.type === "success"
                        ? "#047857"
                        : checkinMsg.type === "warn"
                          ? "#b45309"
                          : "#b91c1c",
                    border: `1px solid ${
                      checkinMsg.type === "success"
                        ? "#a7f3d0"
                        : checkinMsg.type === "warn"
                          ? "#fde68a"
                          : "#fecaca"
                    }`,
                  }}
                >
                  {checkinMsg.type === "success" && <CheckCircle2 size={18} />}
                  {checkinMsg.type === "warn" && <AlertTriangle size={18} />}
                  {checkinMsg.type === "error" && <XCircle size={18} />}
                  <span>{checkinMsg.text}</span>
                </div>
              )}

              {isStaff ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}>
                  {!isCancelled && (
                    <button
                      type="button"
                      className="fec-btn-emerald"
                      disabled={checkingIn || isCheckedIn}
                      onClick={handleStaffCheckin}
                      style={{ width: "100%", justifyContent: "center", padding: "0.85rem 1rem", fontSize: "0.95rem" }}
                    >
                      <CheckCircle2 size={18} />
                      {checkingIn
                        ? vi
                          ? "Đang xác nhận Check-in..."
                          : "Confirming Check-in..."
                        : isCheckedIn
                          ? vi
                            ? "Vé này đã được Check-in"
                            : "Already Checked In"
                          : vi
                            ? "Xác nhận Check-in ngay (BTC)"
                            : "Confirm Check-in Now (Staff)"}
                    </button>
                  )}
                  <Link
                    href="/admin"
                    className="fec-btn-secondary"
                    style={{ width: "100%", justifyContent: "center", textDecoration: "none" }}
                  >
                    {vi ? "Mở trang Quản trị & Máy quét QR" : "Open Admin Console & QR Scanner"}
                  </Link>
                </div>
              ) : !user ? (
                <div
                  style={{
                    padding: "0.95rem 1rem",
                    borderRadius: "0.8rem",
                    background: "#fafafa",
                    border: "1px dashed #d1d5db",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "0.75rem",
                    flexWrap: "wrap",
                  }}
                >
                  <span style={{ fontSize: "0.84rem", color: "#4b5563" }}>
                    {vi
                      ? "Bạn là Ban Tổ Chức? Đăng nhập để check-in vé này."
                      : "Event Organizer? Log in to check in this ticket."}
                  </span>
                  <Link
                    href={`/login?next=${encodeURIComponent(`/checkin/${ticket.ticketCode}`)}`}
                    className="fec-btn-primary"
                    style={{ textDecoration: "none", fontSize: "0.84rem", padding: "0.5rem 0.9rem" }}
                  >
                    <LogIn size={15} />
                    <span>{vi ? "Đăng nhập BTC" : "Staff Login"}</span>
                  </Link>
                </div>
              ) : (
                <p style={{ fontSize: "0.84rem", color: "#6b7280", textAlign: "center", margin: 0 }}>
                  {vi
                    ? "Vui lòng xuất trình mã QR này tại bàn Check-in sự kiện FEC để BTC xác nhận tham dự."
                    : "Present this QR code at the FEC event check-in desk for staff confirmation."}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
