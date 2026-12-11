"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, buildTicketQrUrl } from "@/lib/api";
import {
  Users,
  Mic,
  Clock,
  MapPin,
  ArrowRight,
  QrCode,
  CheckCircle2,
  X,
  Ticket,
} from "lucide-react";
import "./event.css";
import "./fec-modules.css";

interface EventTicketDto {
  id: number;
  ticketCode: string;
  eventId: number;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  eventLocation: string;
  attendeeName: string;
  attendeeEmail: string;
  status: string;
  checkedInAt?: string;
}

interface EventDto {
  id: number;
  title: string;
  category: string;
  description: string;
  speaker?: string;
  eventDate: string;
  timeRange: string;
  location: string;
  maxCapacity: number;
  registeredCount: number;
  remainingSeats: number;
  status: string;
  myTicket?: EventTicketDto | null;
}

export default function Event() {
  const [activeTab, setActiveTab] = useState<"upcoming" | "past">("upcoming");
  const [events, setEvents] = useState<EventDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [registeringId, setRegisteringId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<EventTicketDto | null>(null);
  const [qrState, setQrState] = useState<{ code: string; url: string } | null>(null);

  const { t, locale } = useLanguage();
  const vi = locale === "vi";
  const { user } = useAuth();
  const router = useRouter();

  const loadEvents = useCallback(async () => {
    try {
      const data = await apiFetch<EventDto[]>("/events");
      setEvents(data);
    } catch {
      // ignore if offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch<EventDto[]>("/events")
      .then((data) => {
        if (active) setEvents(data);
      })
      .catch(() => {
        // ignore if offline
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!selectedTicket) {
      return;
    }
    let cancelled = false;
    import("qrcode")
      .then(({ default: QRCode }) =>
        QRCode.toDataURL(buildTicketQrUrl(selectedTicket.ticketCode), {
          width: 240,
          margin: 2,
          color: { dark: "#111827", light: "#ffffff" },
        })
      )
      .then((url) => {
        if (!cancelled) setQrState({ code: selectedTicket.ticketCode, url });
      })
      .catch(() => {
        if (!cancelled) setQrState(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedTicket]);

  const handleRegister = async (evt: EventDto) => {
    if (!user) {
      router.push("/login");
      return;
    }
    setFeedback(null);
    setRegisteringId(evt.id);
    try {
      const ticket = await apiFetch<EventTicketDto>(`/events/${evt.id}/register`, {
        method: "POST",
      });
      setFeedback({
        type: "success",
        text: vi
          ? `Đăng ký thành công "${evt.title}". Vé QR của bạn đã sẵn sàng.`
          : `Registered for "${evt.title}". Your QR ticket is ready.`,
      });
      setSelectedTicket(ticket);
      await loadEvents();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : vi ? "Đăng ký thất bại." : "Registration failed.",
      });
    } finally {
      setRegisteringId(null);
    }
  };

  const upcomingEvents = events.filter((e) => e.status === "UPCOMING");
  const pastEvents = events.filter((e) => e.status !== "UPCOMING");
  const filteredEvents = activeTab === "upcoming" ? upcomingEvents : pastEvents;

  const parseDateParts = (isoDate: string) => {
    const parts = (isoDate || "2026-12-01").split("-");
    const monthNum = parseInt(parts[1] || "12", 10);
    const enMonths = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    return {
      year: parts[0] || "2026",
      month: vi ? `TH${parts[1] || "12"}` : enMonths[(monthNum - 1 + 12) % 12] || "DEC",
      day: parts[2] || "01",
    };
  };

  return (
    <section className="event-page">
      <div className="event-header">
        <h1 className="event-title">
          {t.event.title} <span className="highlight-text">{t.event.titleHighlight}</span>
        </h1>
        <p className="event-subtitle">{t.event.subtitle}</p>

        <div className="event-tabs">
          <button
            type="button"
            className={`tab-btn ${activeTab === "upcoming" ? "active" : ""}`}
            onClick={() => setActiveTab("upcoming")}
          >
            {t.event.upcomingTab} ({upcomingEvents.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "past" ? "active" : ""}`}
            onClick={() => setActiveTab("past")}
          >
            {t.event.pastTab} ({pastEvents.length})
          </button>
        </div>
      </div>

      <div className="event-container">
        {feedback && (
          <div className={`fec-alert ${feedback.type}`}>{feedback.text}</div>
        )}

        {loading ? (
          <div className="fec-card" style={{ textAlign: "center", padding: "3rem" }}>
            {vi ? "Đang tải danh sách sự kiện..." : "Loading events..."}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="fec-card" style={{ textAlign: "center", padding: "3rem" }}>
            {vi ? "Chưa có sự kiện nào trong mục này." : "No events in this section."}
          </div>
        ) : (
          <div className="event-grid">
            {filteredEvents.map((evt) => {
              const d = parseDateParts(evt.eventDate);
              const pct = Math.min(
                100,
                Math.round((evt.registeredCount / Math.max(1, evt.maxCapacity)) * 100)
              );
              const isSoldOut = evt.registeredCount >= evt.maxCapacity;

              return (
                <article key={evt.id} className="event-card">
                  <div className="event-date-box">
                    <span className="event-day">{d.day}</span>
                    <span className="event-month">{d.month}</span>
                    <span className="event-year">{d.year}</span>
                  </div>

                  <div className="event-body" style={{ flex: 1 }}>
                    <div className="event-tags">
                      <span className={`event-category tag-${evt.category.toLowerCase()}`}>
                        {evt.category}
                      </span>
                      <span className="event-attendees">
                        <Users size={14} strokeWidth={2} />
                        <span>
                          {vi
                            ? `${evt.registeredCount}/${evt.maxCapacity} chỗ (${evt.remainingSeats} còn trống)`
                            : `${evt.registeredCount}/${evt.maxCapacity} seats (${evt.remainingSeats} left)`}
                        </span>
                      </span>
                    </div>

                    <h2 className="event-name">{evt.title}</h2>

                    {evt.speaker && (
                      <p className="event-speaker">
                        <Mic size={15} strokeWidth={2.2} className="speaker-icon" />
                        <strong>{evt.speaker}</strong>
                      </p>
                    )}

                    <p className="event-desc">{evt.description}</p>

                    <div style={{ margin: "0.85rem 0" }}>
                      <div className="fec-progress-track">
                        <div className="fec-progress-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </div>

                    <div className="event-info-row">
                      <div className="info-item">
                        <Clock size={15} strokeWidth={2} className="info-lucide-icon" />
                        <span>{evt.timeRange}</span>
                      </div>
                      <div className="info-item">
                        <MapPin size={15} strokeWidth={2} className="info-lucide-icon" />
                        <span>{evt.location}</span>
                      </div>
                    </div>

                    <div className="event-footer" style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                      {evt.myTicket ? (
                        <button
                          type="button"
                          className="fec-btn-emerald"
                          onClick={() => setSelectedTicket(evt.myTicket!)}
                        >
                          <QrCode size={16} />
                          <span>
                            {evt.myTicket.status === "CHECKED_IN"
                              ? vi
                                ? "Đã check-in • Xem vé QR"
                                : "Checked in • View QR"
                              : vi
                                ? "Xem vé QR"
                                : "View QR Ticket"}
                          </span>
                        </button>
                      ) : evt.status === "UPCOMING" ? (
                        <button
                          type="button"
                          className="event-action-primary"
                          style={{ border: "none", cursor: isSoldOut ? "not-allowed" : "pointer", opacity: isSoldOut ? 0.55 : 1 }}
                          disabled={isSoldOut || registeringId === evt.id}
                          onClick={() => handleRegister(evt)}
                        >
                          <span>
                            {isSoldOut
                              ? vi
                                ? "Hết chỗ"
                                : "Sold out"
                              : registeringId === evt.id
                              ? vi
                                ? "Đang đăng ký..."
                                : "Registering..."
                              : user
                              ? t.event.registerNow
                              : vi
                                ? "Đăng nhập để đăng ký"
                                : "Log in to register"}
                          </span>
                          <ArrowRight size={15} strokeWidth={2.2} />
                        </button>
                      ) : (
                        <span className="event-action-secondary">{t.event.eventEnded}</span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* QR Ticket Modal */}
      {selectedTicket && (
        <div className="fec-modal-overlay" onClick={() => setSelectedTicket(null)}>
          <div className="fec-modal" onClick={(e) => e.stopPropagation()} style={{ textAlign: "center" }}>
            <button
              type="button"
              onClick={() => setSelectedTicket(null)}
              style={{
                position: "absolute",
                top: 16,
                right: 16,
                background: "#f3f4f6",
                border: "none",
                borderRadius: "50%",
                width: 34,
                height: 34,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <X size={18} />
            </button>

            <div style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", fontSize: "0.8rem", fontWeight: 700, color: "#dd2b2b", marginBottom: "0.35rem" }}>
              <Ticket size={15} /> {vi ? "Vé tham dự sự kiện" : "Event Ticket"}
            </div>
            <h2 style={{ fontSize: "1.35rem", fontWeight: 800, color: "#111827", marginBottom: "0.35rem" }}>
              {selectedTicket.eventTitle}
            </h2>
            <p style={{ fontSize: "0.88rem", color: "#6b7280", marginBottom: "1rem" }}>
              {selectedTicket.eventDate} • {selectedTicket.eventTime} • {selectedTicket.eventLocation}
            </p>

            {qrState && qrState.code === selectedTicket.ticketCode && qrState.url && (
              <div
                style={{
                  display: "inline-block",
                  padding: "0.85rem",
                  borderRadius: "1rem",
                  border: "2px solid #fecaca",
                  background: "#ffffff",
                  marginBottom: "1rem",
                }}
              >
                <img src={qrState.url} alt="FEC Event QR Ticket" width={220} height={220} />
              </div>
            )}

            <div
              style={{
                background: "#f8fafc",
                border: "1px dashed #cbd5e1",
                borderRadius: "0.65rem",
                padding: "0.65rem 1rem",
                fontFamily: "monospace",
                fontSize: "0.85rem",
                fontWeight: 700,
                color: "#0f172a",
                marginBottom: "0.9rem",
                wordBreak: "break-all",
              }}
            >
              {selectedTicket.ticketCode}
            </div>

            <div style={{ display: "flex", justifyContent: "center", gap: "0.5rem", marginBottom: "1rem" }}>
              <span className={`fec-pill ${selectedTicket.status === "CHECKED_IN" ? "green" : "blue"}`}>
                <CheckCircle2 size={13} /> {selectedTicket.status}
              </span>
              <span className="fec-pill gray">{selectedTicket.attendeeName}</span>
            </div>

            <p style={{ fontSize: "0.82rem", color: "#6b7280" }}>
              {vi
                ? "Xuất trình mã QR này khi đến sự kiện để check-in và nhận chứng chỉ."
                : "Show this QR code at the event for check-in and your certificate."}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
