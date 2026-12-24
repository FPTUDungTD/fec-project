"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, AuthUser, BACKEND_ORIGIN } from "@/lib/api";
import UserAvatar from "@/components/ui/UserAvatar";
import QrScannerPanel from "./QrScannerPanel";
import {
  ArrowLeft,
  Users,
  FileCheck2,
  Calendar,
  QrCode,
  BookOpen,
  ToggleLeft,
  ToggleRight,
  CheckCircle2,
  XCircle,
  Plus,
  Pencil,
  Trash2,
  Compass,
  Award,
  Mail,
  ExternalLink,
  Download,
  Upload,
  Lock,
  Unlock,
  Shield,
  Copy,
  Check,
  X,
} from "lucide-react";
import "@/components/ui/fec-modules.css";

interface AdminOverview {
  totalUsers: number;
  pendingApplications: number;
  totalApplications: number;
  totalEvents: number;
  totalActivities?: number;
  totalMaterials: number;
  totalQuizzes: number;
  totalCertificates: number;
  recruitmentOpen: boolean;
}

interface ActivityAdminItem {
  id: number;
  slug?: string | null;
  category: string;
  icon: string;
  title: string;
  tagline: string;
  schedule: string;
  location: string;
  description: string;
  highlights: string[];
  displayOrder: number;
  active: boolean;
}

interface ApplicationItem {
  id: number;
  fullName: string;
  studentId: string;
  email: string;
  phone: string;
  major: string;
  department: string;
  englishLevel: string;
  cvUrl?: string;
  introduction: string;
  status: string;
  reviewNote?: string;
  createdAt: string;
}

interface EventAdminItem {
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
  checkedInCount: number;
  status: string;
}

interface CertItem {
  id: number;
  verifyCode: string;
  recipientName: string;
  recipientEmail: string;
  eventTitle: string;
  pdfUrl: string;
  verifyUrl: string;
}

interface MaterialItem {
  id: number;
  title: string;
  description?: string;
  category: string;
  department: string;
  format: string;
  level: string;
  size?: string;
  fileName?: string | null;
  hasFile?: boolean;
  contentMarkdown?: string;
  tags?: string[];
  topicKey?: string;
  memberOnly?: boolean;
  downloads: number;
}

interface ManualMailDraft {
  recipientName: string;
  recipientEmail: string;
  subject: string;
  body: string;
  kind: "APPROVED" | "REJECTED";
}

type AdminTab = "recruitment" | "users" | "activities" | "events" | "checkin" | "materials";

const EMPTY_ACTIVITY_FORM = {
  title: "",
  category: "regular",
  icon: "esc",
  tagline: "",
  schedule: "",
  location: "Beta Building, FPTU Hòa Lạc",
  description: "",
  highlightsText: "",
  displayOrder: 0,
  active: true,
};

const EMPTY_EVENT_FORM = {
  title: "",
  category: "Workshop",
  description: "",
  speaker: "",
  eventDate: "2026-12-20",
  timeRange: "14:00 - 17:00",
  location: "Hội trường Beta, FPTU Hòa Lạc",
  maxCapacity: 100,
  status: "UPCOMING",
};

const EMPTY_MATERIAL_FORM = {
  title: "",
  description: "",
  category: "grammar",
  department: "ACADEMIC",
  format: "PDF",
  level: "Trung cấp",
  fileSize: "2.0 MB",
  topicKey: "tenses",
  tags: "Grammar, FEC",
  contentMarkdown: "",
  memberOnly: false,
};

export default function AdminConsole() {
  const { user, isLoading, recruitment, refreshRecruitment } = useAuth();
  const { locale } = useLanguage();
  const vi = locale === "vi";
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>("recruitment");
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [applications, setApplications] = useState<ApplicationItem[]>([]);
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [activities, setActivities] = useState<ActivityAdminItem[]>([]);
  const [events, setEvents] = useState<EventAdminItem[]>([]);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [manualMailDraft, setManualMailDraft] = useState<ManualMailDraft | null>(null);
  const [copiedMail, setCopiedMail] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  // Recruitment config inputs
  const [recTitle, setRecTitle] = useState(recruitment.recruitmentTitle);
  const [recDeadline, setRecDeadline] = useState(recruitment.recruitmentDeadline);

  // Activity create/edit form
  const [showActivityForm, setShowActivityForm] = useState(false);
  const [editingActivityId, setEditingActivityId] = useState<number | null>(null);
  const [savingActivity, setSavingActivity] = useState(false);
  const [activityForm, setActivityForm] = useState(EMPTY_ACTIVITY_FORM);

  // Event create/edit form
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [savingEvent, setSavingEvent] = useState(false);
  const [newEvent, setNewEvent] = useState(EMPTY_EVENT_FORM);

  // Certificates viewer per event
  const [selectedEventCerts, setSelectedEventCerts] = useState<{
    eventId: number;
    eventTitle: string;
    certs: CertItem[];
  } | null>(null);

  // Material create/edit form
  const [showMatForm, setShowMatForm] = useState(false);
  const [editingMatId, setEditingMatId] = useState<number | null>(null);
  const [editingMatFileName, setEditingMatFileName] = useState<string | null>(null);
  const [matFile, setMatFile] = useState<File | null>(null);
  const [uploadingMat, setUploadingMat] = useState(false);
  const [matFormError, setMatFormError] = useState("");
  const [newMat, setNewMat] = useState(EMPTY_MATERIAL_FORM);

  const isAdmin = user?.role === "ADMIN";
  const isStaff = user && (user.role === "ADMIN" || user.role === "ORGANIZER");

  const loadAll = useCallback(async () => {
    if (!user || !isStaff) return;
    try {
      const evts = await apiFetch<EventAdminItem[]>("/events");
      setEvents(evts);
      const mats = await apiFetch<MaterialItem[]>("/materials", { auth: false });
      setMaterials(mats);

      if (isAdmin) {
        const [ov, apps, usrs, acts] = await Promise.all([
          apiFetch<AdminOverview>("/admin/overview"),
          apiFetch<ApplicationItem[]>("/admin/applications"),
          apiFetch<AuthUser[]>("/admin/users"),
          apiFetch<ActivityAdminItem[]>("/admin/activities"),
        ]);
        setOverview(ov);
        setApplications(apps);
        setUsers(usrs);
        setActivities(acts);
      }
    } catch {
      // ignore
    }
  }, [user, isStaff, isAdmin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    setRecTitle(recruitment.recruitmentTitle);
    setRecDeadline(recruitment.recruitmentDeadline);
  }, [recruitment]);

  const handleToggleRecruitment = async (nextOpen: boolean) => {
    setBanner(null);
    try {
      await apiFetch("/admin/settings/recruitment", {
        method: "PUT",
        body: JSON.stringify({
          recruitmentOpen: nextOpen,
          recruitmentTitle: recTitle,
          recruitmentDeadline: recDeadline,
        }),
      });
      await refreshRecruitment();
      await loadAll();
      setBanner({
        type: "success",
        text: nextOpen
          ? vi
            ? "Đã BẬT Cổng Tuyển quân! Nút Apply ngoài Landing Page đã tự động kích hoạt."
            : "Recruitment portal ENABLED! The Apply button on the landing page is now active."
          : vi
            ? "Đã TẮT Cổng Tuyển quân! Nút Apply ngoài Landing Page đã tự động vô hiệu hóa."
            : "Recruitment portal CLOSED! The Apply button on the landing page is now disabled.",
      });
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : vi ? "Lỗi cập nhật." : "Failed to update recruitment settings.",
      });
    }
  };

  const buildGmailComposeUrl = (to: string, subject: string, body: string) =>
    `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const handleCopyManualMail = async (draft: ManualMailDraft) => {
    try {
      await navigator.clipboard.writeText(
        `${vi ? "Người nhận" : "Recipient"}: ${draft.recipientEmail}\n${vi ? "Tiêu đề" : "Subject"}: ${draft.subject}\n\n${draft.body}`
      );
      setCopiedMail(true);
      window.setTimeout(() => setCopiedMail(false), 2000);
    } catch {
      // ignore clipboard permission errors
    }
  };

  const handleApproveApp = async (app: ApplicationItem) => {
    setBanner(null);
    setCopiedMail(false);
    try {
      const res = await apiFetch<{
        newlyCreatedAccount: boolean;
        temporaryPassword?: string;
        manualEmailSubject?: string;
        manualEmailBody?: string;
        user: AuthUser;
      }>(`/admin/applications/${app.id}/approve`, { method: "POST" });

      const subject =
        res.manualEmailSubject ||
        (vi
          ? "[FEC - FPTU English Club] Chúc mừng bạn chính thức trở thành Thành viên FEC!"
          : "[FEC - FPTU English Club] Congratulations! You are now an official FEC Member!");
      const body =
        res.manualEmailBody ||
        (res.newlyCreatedAccount
          ? vi
            ? `Xin chào ${app.fullName},\n\nChúc mừng bạn đã trúng tuyển vào FPTU English Club (FEC)!\n- Email đăng nhập: ${res.user.email}\n- Mật khẩu tạm thời: ${res.temporaryPassword}\n\nBe nice - Be kind - Be smart!\nBan Chủ nhiệm FPTU English Club (FEC)`
            : `Hello ${app.fullName},\n\nCongratulations on being accepted into FPTU English Club (FEC)!\n- Login email: ${res.user.email}\n- Temporary password: ${res.temporaryPassword}\n\nBe nice - Be kind - Be smart!\nFEC Executive Board`
          : vi
            ? `Xin chào ${app.fullName},\n\nChúc mừng bạn đã trúng tuyển vào FPTU English Club (FEC)! Tài khoản ${res.user.email} của bạn đã được nâng cấp lên vai trò Thành viên chính thức (MEMBER).\n\nBe nice - Be kind - Be smart!\nBan Chủ nhiệm FPTU English Club (FEC)`
            : `Hello ${app.fullName},\n\nCongratulations on being accepted into FPTU English Club (FEC)! Your account ${res.user.email} has been upgraded to official MEMBER role.\n\nBe nice - Be kind - Be smart!\nFEC Executive Board`);

      setManualMailDraft({
        recipientName: app.fullName,
        recipientEmail: app.email,
        subject,
        body,
        kind: "APPROVED",
      });

      setBanner({
        type: "success",
        text: res.newlyCreatedAccount
          ? vi
            ? `Đã duyệt ${app.fullName}! Tạo mới tài khoản MEMBER (${res.user.email} | MK tạm: ${res.temporaryPassword}). Bấm "Mở Gmail gửi ngay" bên dưới để gửi mail thủ công.`
            : `Approved ${app.fullName}! Created a new MEMBER account (${res.user.email} | Temp password: ${res.temporaryPassword}). Click "Open in Gmail" below to send the email manually.`
          : vi
            ? `Đã duyệt ${app.fullName}! Đã nâng cấp tài khoản ${res.user.email} lên role MEMBER. Bấm "Mở Gmail gửi ngay" bên dưới để gửi mail thủ công.`
            : `Approved ${app.fullName}! Upgraded ${res.user.email} to MEMBER role. Click "Open in Gmail" below to send the email manually.`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : vi ? "Lỗi duyệt đơn." : "Failed to approve application.",
      });
    }
  };

  const handleRejectApp = async (app: ApplicationItem) => {
    setBanner(null);
    setCopiedMail(false);
    try {
      const note = vi
        ? "Hẹn gặp lại bạn ở đợt tuyển tiếp theo của FEC!"
        : "Hope to see you in the next FEC recruitment!";
      await apiFetch(`/admin/applications/${app.id}/reject`, {
        method: "POST",
        body: JSON.stringify({ reviewNote: note }),
      });
      setManualMailDraft({
        recipientName: app.fullName,
        recipientEmail: app.email,
        subject: vi
          ? "[FEC - FPTU English Club] Thông báo kết quả ứng tuyển thành viên"
          : "[FEC - FPTU English Club] Membership Application Result",
        body: vi
          ? `Xin chào ${app.fullName},\n\nCảm ơn bạn đã dành thời gian ứng tuyển vào FPTU English Club (FEC).\nRất tiếc trong đợt tuyển lần này chúng mình chưa thể đồng hành cùng bạn.\nGhi chú: ${note}\n\nBạn vẫn luôn được chào đón tham gia các buổi Weekly ESC và Workshop công khai của FEC!\nTrân trọng,\nFPTU English Club (FEC)`
          : `Hello ${app.fullName},\n\nThank you for taking the time to apply to FPTU English Club (FEC).\nUnfortunately, we are unable to move forward with your application in this cycle.\nNote: ${note}\n\nYou are always welcome to join our public Weekly ESC sessions and Workshops!\nBest regards,\nFPTU English Club (FEC)`,
        kind: "REJECTED",
      });
      setBanner({
        type: "info",
        text: vi
          ? `Đã từ chối đơn của ${app.fullName}. Bạn có thể bấm "Mở Gmail gửi ngay" bên dưới để gửi thông báo thủ công.`
          : `Rejected ${app.fullName}'s application. Click "Open in Gmail" below to send the notification manually.`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : vi ? "Lỗi từ chối đơn." : "Failed to reject application.",
      });
    }
  };

  const handleChangeRole = async (userId: number, role: string) => {
    try {
      await apiFetch(`/admin/users/${userId}/role`, {
        method: "PUT",
        body: JSON.stringify({ role }),
      });
      setBanner({
        type: "success",
        text: vi
          ? `Đã cập nhật vai trò người dùng #${userId} thành ${role}.`
          : `Updated user #${userId} role to ${role}.`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : vi ? "Lỗi đổi vai trò." : "Failed to update user role.",
      });
    }
  };

  const handleToggleUserState = async (u: AuthUser) => {
    const isTargetAdmin = u.role?.toUpperCase() === "ADMIN";
    const isSelf = user?.userId === u.userId;
    if (u.state && (isTargetAdmin || isSelf)) {
      setBanner({
        type: "error",
        text: isSelf
          ? vi
            ? "Không thể tự khóa tài khoản của chính mình."
            : "You cannot lock your own account."
          : vi
            ? "Không thể khóa tài khoản Quản trị viên (ADMIN)."
            : "Cannot lock an Administrator (ADMIN) account.",
      });
      return;
    }
    try {
      await apiFetch(`/admin/users/${u.userId}/state`, {
        method: "PUT",
        body: JSON.stringify({ state: !u.state }),
      });
      setBanner({
        type: "success",
        text: u.state
          ? vi
            ? `Đã khóa tài khoản ${u.email}.`
            : `Locked account ${u.email}.`
          : vi
            ? `Đã mở khóa tài khoản ${u.email}.`
            : `Unlocked account ${u.email}.`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : vi ? "Lỗi cập nhật trạng thái." : "Failed to update account status.",
      });
    }
  };

  const openCreateActivityForm = () => {
    setEditingActivityId(null);
    setActivityForm({
      ...EMPTY_ACTIVITY_FORM,
      displayOrder: activities.length + 1,
    });
    setShowActivityForm(true);
  };

  const openEditActivityForm = (act: ActivityAdminItem) => {
    setEditingActivityId(act.id);
    setActivityForm({
      title: act.title || "",
      category: act.category || "regular",
      icon: act.icon || "esc",
      tagline: act.tagline || "",
      schedule: act.schedule || "",
      location: act.location || "",
      description: act.description || "",
      highlightsText: (act.highlights || []).join("\n"),
      displayOrder: act.displayOrder ?? 1,
      active: act.active !== false,
    });
    setShowActivityForm(true);
  };

  const closeActivityForm = () => {
    setShowActivityForm(false);
    setEditingActivityId(null);
    setActivityForm(EMPTY_ACTIVITY_FORM);
  };

  const handleSaveActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    setSavingActivity(true);
    try {
      const payload = {
        title: activityForm.title.trim(),
        category: activityForm.category,
        icon: activityForm.icon,
        tagline: activityForm.tagline.trim(),
        schedule: activityForm.schedule.trim(),
        location: activityForm.location.trim(),
        description: activityForm.description.trim(),
        highlights: activityForm.highlightsText
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        displayOrder: Number(activityForm.displayOrder) || 0,
        active: activityForm.active,
      };
      if (editingActivityId !== null) {
        await apiFetch(`/admin/activities/${editingActivityId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setBanner({
          type: "success",
          text: vi ? "Đã cập nhật hoạt động thành công!" : "Activity updated successfully!",
        });
      } else {
        await apiFetch("/admin/activities", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setBanner({
          type: "success",
          text: vi ? "Đã thêm hoạt động mới thành công!" : "Activity created successfully!",
        });
      }
      closeActivityForm();
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : vi ? "Lỗi lưu hoạt động." : "Failed to save activity.",
      });
    } finally {
      setSavingActivity(false);
    }
  };

  const handleDeleteActivity = async (act: ActivityAdminItem) => {
    if (
      !confirm(
        vi
          ? `Xác nhận xóa hoạt động "${act.title}"?`
          : `Are you sure you want to delete activity "${act.title}"?`
      )
    ) {
      return;
    }
    setBanner(null);
    try {
      await apiFetch(`/admin/activities/${act.id}`, { method: "DELETE" });
      if (editingActivityId === act.id) {
        closeActivityForm();
      }
      setBanner({
        type: "success",
        text: vi ? `Đã xóa hoạt động "${act.title}".` : `Deleted activity "${act.title}".`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : vi ? "Lỗi xóa hoạt động." : "Failed to delete activity.",
      });
    }
  };

  const openCreateEventForm = () => {
    setEditingEventId(null);
    setNewEvent(EMPTY_EVENT_FORM);
    setShowEventForm(true);
  };

  const openEditEventForm = (evt: EventAdminItem) => {
    setEditingEventId(evt.id);
    setNewEvent({
      title: evt.title || "",
      category: evt.category || "Workshop",
      description: evt.description || "",
      speaker: evt.speaker || "",
      eventDate: evt.eventDate || "2026-12-20",
      timeRange: evt.timeRange || "14:00 - 17:00",
      location: evt.location || "",
      maxCapacity: evt.maxCapacity || 100,
      status: evt.status || "UPCOMING",
    });
    setShowEventForm(true);
  };

  const closeEventForm = () => {
    setShowEventForm(false);
    setEditingEventId(null);
    setNewEvent(EMPTY_EVENT_FORM);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    setSavingEvent(true);
    try {
      const payload = {
        ...newEvent,
        title: newEvent.title.trim(),
        location: newEvent.location.trim(),
        speaker: newEvent.speaker.trim(),
        description: newEvent.description.trim(),
        timeRange: newEvent.timeRange.trim() || "08:00 - 17:00",
        maxCapacity: newEvent.maxCapacity > 0 ? newEvent.maxCapacity : 100,
      };
      if (editingEventId !== null) {
        await apiFetch(`/admin/events/${editingEventId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setBanner({
          type: "success",
          text: vi ? "Đã cập nhật sự kiện thành công!" : "Event updated successfully!",
        });
      } else {
        await apiFetch("/admin/events", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setBanner({
          type: "success",
          text: vi ? "Đã tạo sự kiện mới thành công!" : "Event created successfully!",
        });
      }
      closeEventForm();
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : vi ? "Lỗi lưu sự kiện." : "Failed to save event.",
      });
    } finally {
      setSavingEvent(false);
    }
  };

  const handleDeleteEvent = async (id: number) => {
    if (!confirm(vi ? "Xác nhận xóa sự kiện này?" : "Are you sure you want to delete this event?")) return;
    try {
      await apiFetch(`/admin/events/${id}`, { method: "DELETE" });
      if (editingEventId === id) {
        closeEventForm();
      }
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : vi ? "Lỗi xóa sự kiện." : "Failed to delete event.",
      });
    }
  };

  const handleGenerateCertificates = async (evt: EventAdminItem) => {
    setBanner({
      type: "info",
      text: vi
        ? `Đang đưa tác vụ xuất PDF chứng chỉ hàng loạt cho "${evt.title}" vào hàng đợi Async...`
        : `Queuing batch PDF certificate generation for "${evt.title}"...`,
    });
    try {
      const job = await apiFetch<{ jobId: string; status: string; totalCount: number }>(
        `/admin/events/${evt.id}/certificates/generate`,
        { method: "POST" }
      );
      // Poll job briefly to show completion
      for (let i = 0; i < 12; i++) {
        await new Promise((r) => setTimeout(r, 350));
        const status = await apiFetch<{ status: string; processedCount: number; totalCount: number }>(
          `/admin/certificate-jobs/${job.jobId}`
        );
        if (status.status === "COMPLETED") {
          const certs = await apiFetch<CertItem[]>(`/admin/events/${evt.id}/certificates`);
          setSelectedEventCerts({ eventId: evt.id, eventTitle: evt.title, certs });
          setBanner({
            type: "success",
            text: vi
              ? `Hoàn tất Job ${job.jobId}: Đã xuất ${status.processedCount}/${status.totalCount} chứng chỉ PDF cho những người đã Check-in!`
              : `Completed Job ${job.jobId}: Generated ${status.processedCount}/${status.totalCount} PDF certificates for checked-in attendees!`,
          });
          await loadAll();
          return;
        }
      }
      setBanner({
        type: "info",
        text: vi
          ? `Job ${job.jobId} đang xử lý nền (Async Queue).`
          : `Job ${job.jobId} is still processing in the background.`,
      });
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : vi ? "Lỗi xuất chứng chỉ." : "Failed to generate certificates.",
      });
    }
  };

  const openCreateMatForm = () => {
    setEditingMatId(null);
    setEditingMatFileName(null);
    setMatFile(null);
    setMatFormError("");
    setNewMat(EMPTY_MATERIAL_FORM);
    setShowMatForm(true);
  };

  const openEditMatForm = (m: MaterialItem) => {
    setEditingMatId(m.id);
    setEditingMatFileName(m.fileName || null);
    setMatFile(null);
    setMatFormError("");
    setNewMat({
      title: m.title || "",
      description: m.description || "",
      category: m.category || "grammar",
      department: m.department || "ALL",
      format: m.format || "PDF",
      level: m.level || "Trung cấp",
      fileSize: m.size || "2.0 MB",
      topicKey: m.topicKey || "",
      tags: Array.isArray(m.tags) ? m.tags.join(", ") : "",
      contentMarkdown: m.contentMarkdown || "",
      memberOnly: Boolean(m.memberOnly),
    });
    setShowMatForm(true);
  };

  const closeMatForm = () => {
    setShowMatForm(false);
    setEditingMatId(null);
    setEditingMatFileName(null);
    setMatFile(null);
    setMatFormError("");
    setNewMat(EMPTY_MATERIAL_FORM);
  };

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    setMatFormError("");
    setBanner(null);

    if (!newMat.title.trim()) {
      setMatFormError(vi ? "Vui lòng nhập tiêu đề tài liệu." : "Please enter a material title.");
      return;
    }
    if (matFile && matFile.size > 10 * 1024 * 1024) {
      setMatFormError(vi ? "Dung lượng file tối đa 10MB." : "Maximum file size is 10MB.");
      return;
    }

    setUploadingMat(true);
    try {
      if (editingMatId !== null) {
        if (matFile) {
          const fd = new FormData();
          fd.append("title", newMat.title.trim());
          fd.append("description", newMat.description.trim());
          fd.append("category", newMat.category);
          fd.append("department", newMat.department);
          fd.append("format", newMat.format);
          fd.append("level", newMat.level.trim() || (vi ? "Mọi trình độ" : "All levels"));
          fd.append("topicKey", newMat.topicKey.trim());
          fd.append("tags", newMat.tags.trim());
          fd.append("contentMarkdown", newMat.contentMarkdown);
          fd.append("memberOnly", String(newMat.memberOnly));
          fd.append("file", matFile);
          await apiFetch(`/admin/materials/${editingMatId}/upload`, {
            method: "PUT",
            body: fd,
          });
        } else {
          await apiFetch(`/admin/materials/${editingMatId}`, {
            method: "PUT",
            body: JSON.stringify({
              ...newMat,
              title: newMat.title.trim(),
              description: newMat.description.trim(),
              level: newMat.level.trim() || (vi ? "Mọi trình độ" : "All levels"),
              topicKey: newMat.topicKey.trim(),
              tags: newMat.tags.trim(),
            }),
          });
        }
        setBanner({
          type: "success",
          text: vi ? "Đã cập nhật tài liệu thành công!" : "Material updated successfully!",
        });
      } else if (matFile) {
        const fd = new FormData();
        fd.append("title", newMat.title.trim());
        fd.append("description", newMat.description.trim());
        fd.append("category", newMat.category);
        fd.append("department", newMat.department);
        fd.append("format", newMat.format);
        fd.append("level", newMat.level.trim() || (vi ? "Mọi trình độ" : "All levels"));
        fd.append("topicKey", newMat.topicKey.trim());
        fd.append("tags", newMat.tags.trim());
        fd.append("contentMarkdown", newMat.contentMarkdown);
        fd.append("memberOnly", String(newMat.memberOnly));
        fd.append("file", matFile);
        await apiFetch("/admin/materials/upload", {
          method: "POST",
          body: fd,
        });
        setBanner({
          type: "success",
          text: vi ? "Đã thêm tài liệu mới vào kho học liệu." : "New material uploaded.",
        });
      } else {
        await apiFetch("/admin/materials", {
          method: "POST",
          body: JSON.stringify({
            ...newMat,
            title: newMat.title.trim(),
            description: newMat.description.trim(),
            level: newMat.level.trim() || (vi ? "Mọi trình độ" : "All levels"),
            topicKey: newMat.topicKey.trim(),
            tags: newMat.tags.trim(),
          }),
        });
        setBanner({
          type: "success",
          text: vi ? "Đã thêm tài liệu mới vào kho học liệu." : "New material uploaded.",
        });
      }
      closeMatForm();
      await loadAll();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : vi ? "Lỗi lưu tài liệu." : "Could not save material.";
      setMatFormError(msg);
      setBanner({ type: "error", text: msg });
    } finally {
      setUploadingMat(false);
    }
  };

  const handleDeleteMaterial = async (id: number, title: string) => {
    if (!confirm(vi ? `Xác nhận xóa tài liệu "${title}"?` : `Are you sure you want to delete "${title}"?`)) return;
    setBanner(null);
    try {
      await apiFetch(`/admin/materials/${id}`, { method: "DELETE" });
      if (editingMatId === id) {
        closeMatForm();
      }
      setBanner({
        type: "success",
        text: vi
          ? `Đã xóa tài liệu "${title}" khỏi kho học liệu.`
          : `Deleted "${title}" from the materials library.`,
      });
      await loadAll();
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : vi ? "Lỗi xóa tài liệu." : "Failed to delete material.",
      });
    }
  };

  if (isLoading) {
    return (
      <section className="fec-section">
        <div className="fec-container">
          <div className="fec-card" style={{ textAlign: "center", padding: "3rem" }}>
            {vi ? "Đang kiểm tra quyền truy cập..." : "Checking permissions..."}
          </div>
        </div>
      </section>
    );
  }

  if (!user || !isStaff) {
    return (
      <section className="fec-section">
        <div className="fec-container" style={{ maxWidth: 580 }}>
          <div className="fec-card" style={{ textAlign: "center", padding: "3rem" }}>
            <h2 style={{ fontWeight: 900, color: "#b91c1c", marginBottom: "0.5rem" }}>
              {vi ? "Không có quyền truy cập" : "Access restricted"}
            </h2>
            <p style={{ color: "#6b7280", marginBottom: "1.35rem", fontSize: "0.92rem" }}>
              {vi
                ? "Khu vực này chỉ dành cho Ban Quản trị (ADMIN / ORGANIZER)."
                : "This area is restricted to Club Admins and Organizers."}
            </p>
            <div style={{ display: "flex", justifyContent: "center", gap: "0.65rem", flexWrap: "wrap" }}>
              <button type="button" className="fec-btn-secondary" onClick={() => router.back()}>
                <ArrowLeft size={15} />
                <span>{vi ? "Quay lại" : "Go back"}</span>
              </button>
              <Link href="/login" className="fec-btn-primary">
                {vi ? "Đăng nhập" : "Log in"}
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="fec-section">
      <div className="fec-container" style={{ maxWidth: 1240 }}>
        {/* Overview KPI Row */}
        {overview && (
          <div className="fec-grid-4" style={{ marginBottom: "1.5rem" }}>
            <div className="fec-stat-card">
              <div>
                <div className="fec-stat-label">{vi ? "Đơn chờ duyệt" : "Pending Applications"}</div>
                <div className="fec-stat-value">{overview.pendingApplications}</div>
              </div>
              <div className="fec-stat-icon">
                <FileCheck2 size={22} />
              </div>
            </div>
            <div className="fec-stat-card">
              <div>
                <div className="fec-stat-label">{vi ? "Tài khoản" : "Total Users"}</div>
                <div className="fec-stat-value">{overview.totalUsers}</div>
              </div>
              <div className="fec-stat-icon">
                <Users size={22} />
              </div>
            </div>
            <div className="fec-stat-card">
              <div>
                <div className="fec-stat-label">{vi ? "Sự kiện" : "Events"}</div>
                <div className="fec-stat-value">{overview.totalEvents}</div>
              </div>
              <div className="fec-stat-icon">
                <Calendar size={22} />
              </div>
            </div>
            <div className="fec-stat-card">
              <div>
                <div className="fec-stat-label">{vi ? "Chứng chỉ" : "Certificates"}</div>
                <div className="fec-stat-value">{overview.totalCertificates}</div>
              </div>
              <div className="fec-stat-icon">
                <Award size={22} />
              </div>
            </div>
          </div>
        )}

        {banner && <div className={`fec-alert ${banner.type}`}>{banner.text}</div>}

        {/* Navigation Tabs */}
        <div className="fec-tabs">
          {isAdmin && (
            <button
              type="button"
              className={`fec-tab-btn ${tab === "recruitment" ? "active" : ""}`}
              onClick={() => setTab("recruitment")}
            >
              <FileCheck2 size={16} /> {vi ? "Tuyển thành viên" : "Recruitment"} (
              {applications.filter((a) => a.status === "PENDING").length})
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              className={`fec-tab-btn ${tab === "users" ? "active" : ""}`}
              onClick={() => setTab("users")}
            >
              <Users size={16} /> {vi ? "Thành viên" : "Users"} ({users.length})
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              className={`fec-tab-btn ${tab === "activities" ? "active" : ""}`}
              onClick={() => setTab("activities")}
            >
              <Compass size={16} /> {vi ? "Hoạt động" : "Activities"} ({activities.length})
            </button>
          )}
          <button
            type="button"
            className={`fec-tab-btn ${tab === "events" ? "active" : ""}`}
            onClick={() => setTab("events")}
          >
            <Calendar size={16} /> {vi ? "Sự kiện" : "Events"} ({events.length})
          </button>
          <button
            type="button"
            className={`fec-tab-btn ${tab === "checkin" ? "active" : ""}`}
            onClick={() => setTab("checkin")}
          >
            <QrCode size={16} /> {vi ? "Quét QR" : "QR Check-in"}
          </button>
          {isAdmin && (
            <button
              type="button"
              className={`fec-tab-btn ${tab === "materials" ? "active" : ""}`}
              onClick={() => setTab("materials")}
            >
              <BookOpen size={16} /> {vi ? "Tài liệu" : "Materials"} ({materials.length})
            </button>
          )}
        </div>

        {/* TAB 1: RECRUITMENT TOGGLE + APPLICATIONS */}
        {tab === "recruitment" && isAdmin && (
          <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
            <div className="fec-card" style={{ borderLeft: "4px solid rgb(221, 43, 43)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
                <div>
                  <h2 style={{ fontSize: "1.15rem", fontWeight: 800 }}>
                    {vi ? "Cấu Hình Cổng Tuyển Quân (Recruitment Toggle)" : "Recruitment Portal Settings"}
                  </h2>
                  <p style={{ fontSize: "0.88rem", color: "#4b5563" }}>
                    {vi ? (
                      <>
                        Bật/tắt đợt tuyển thành viên — nút <strong>Apply</strong> trên Landing Page sẽ tự động kích hoạt hoặc vô hiệu hóa theo cờ này.
                      </>
                    ) : (
                      <>
                        Toggle member recruitment — the <strong>Apply</strong> button on the landing page automatically enables or disables based on this switch.
                      </>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  className={recruitment.recruitmentOpen ? "fec-btn-emerald" : "fec-btn-primary"}
                  onClick={() => handleToggleRecruitment(!recruitment.recruitmentOpen)}
                >
                  {recruitment.recruitmentOpen ? <ToggleRight size={20} /> : <ToggleLeft size={20} />}
                  <span>
                    {recruitment.recruitmentOpen
                      ? vi
                        ? "ĐANG MỞ — Bấm để Đóng"
                        : "OPEN — Click to Close"
                      : vi
                        ? "ĐANG ĐÓNG — Bấm để Mở"
                        : "CLOSED — Click to Open"}
                  </span>
                </button>
              </div>
              <div className="fec-grid-2" style={{ marginTop: "1rem" }}>
                <input
                  className="fec-input"
                  value={recTitle}
                  onChange={(e) => setRecTitle(e.target.value)}
                  placeholder={vi ? "Tên đợt tuyển quân..." : "Recruitment cycle title..."}
                />
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <input
                    className="fec-input"
                    value={recDeadline}
                    onChange={(e) => setRecDeadline(e.target.value)}
                    placeholder={vi ? "Hạn chót (VD: 31/12/2026)" : "Deadline (e.g., Dec 31, 2026)"}
                  />
                  <button
                    type="button"
                    className="fec-btn-secondary"
                    onClick={() => handleToggleRecruitment(recruitment.recruitmentOpen)}
                  >
                    {vi ? "Lưu thông tin" : "Save settings"}
                  </button>
                </div>
              </div>
            </div>

            <div className="fec-card">
              <h3 style={{ fontSize: "1.1rem", fontWeight: 800, marginBottom: "1rem" }}>
                {vi ? "Danh Sách Đơn Ứng Tuyển Thành Viên" : "Member Applications"} ({applications.length})
              </h3>
              <div className="fec-table-wrap">
                <table className="fec-table">
                  <thead>
                    <tr>
                      <th>{vi ? "Ứng viên" : "Applicant"}</th>
                      <th>{vi ? "Ban nguyện vọng" : "Department"}</th>
                      <th>{vi ? "Trình độ & CV" : "Level & CV"}</th>
                      <th>{vi ? "Giới thiệu" : "Introduction"}</th>
                      <th>{vi ? "Trạng thái" : "Status"}</th>
                      <th>{vi ? "Thao tác" : "Actions"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {applications.map((app) => (
                      <tr key={app.id}>
                        <td>
                          <div style={{ fontWeight: 800 }}>{app.fullName}</div>
                          <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>
                            {app.studentId} • {app.email}
                          </div>
                        </td>
                        <td>
                          <span className="fec-pill blue">{app.department}</span>
                        </td>
                        <td>
                          <div style={{ fontSize: "0.82rem", fontWeight: 600 }}>{app.englishLevel}</div>
                          {app.cvUrl && (
                            <a
                              href={app.cvUrl.startsWith("/api") ? `${BACKEND_ORIGIN}${app.cvUrl}` : app.cvUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ fontSize: "0.78rem", color: "#dd2b2b", fontWeight: 700 }}
                            >
                              {vi ? "Xem CV" : "View CV"} <ExternalLink size={12} style={{ display: "inline" }} />
                            </a>
                          )}
                        </td>
                        <td style={{ maxWidth: 260, fontSize: "0.82rem", color: "#4b5563" }}>
                          {app.introduction}
                        </td>
                        <td>
                          <span
                            className={`fec-pill ${
                              app.status === "APPROVED"
                                ? "green"
                                : app.status === "REJECTED"
                                ? "red"
                                : "amber"
                            }`}
                          >
                            {app.status}
                          </span>
                        </td>
                        <td>
                          {app.status === "PENDING" ? (
                            <div style={{ display: "flex", gap: "0.4rem" }}>
                              <button
                                type="button"
                                className="fec-btn-emerald"
                                style={{ padding: "0.4rem 0.7rem", fontSize: "0.78rem" }}
                                onClick={() => handleApproveApp(app)}
                              >
                                <CheckCircle2 size={14} /> {vi ? "Duyệt" : "Approve"}
                              </button>
                              <button
                                type="button"
                                className="fec-btn-secondary"
                                style={{ padding: "0.4rem 0.7rem", fontSize: "0.78rem" }}
                                onClick={() => handleRejectApp(app)}
                              >
                                <XCircle size={14} /> {vi ? "Từ chối" : "Reject"}
                              </button>
                            </div>
                          ) : (
                            <a
                              href={buildGmailComposeUrl(
                                app.email,
                                app.status === "APPROVED"
                                  ? vi
                                    ? "[FEC - FPTU English Club] Chúc mừng bạn chính thức trở thành Thành viên FEC!"
                                    : "[FEC - FPTU English Club] Congratulations! You are now an official FEC Member!"
                                  : vi
                                    ? "[FEC - FPTU English Club] Thông báo kết quả ứng tuyển thành viên"
                                    : "[FEC - FPTU English Club] Membership Application Result",
                                app.status === "APPROVED"
                                  ? vi
                                    ? `Xin chào ${app.fullName},\n\nChúc mừng bạn đã trúng tuyển vào Ban ${app.department.toUpperCase()} của FPTU English Club (FEC)!\n\nBe nice - Be kind - Be smart!\nBan Chủ nhiệm FPTU English Club (FEC)`
                                    : `Hello ${app.fullName},\n\nCongratulations on being accepted into the ${app.department.toUpperCase()} department of FPTU English Club (FEC)!\n\nBe nice - Be kind - Be smart!\nFEC Executive Board`
                                  : vi
                                    ? `Xin chào ${app.fullName},\n\nCảm ơn bạn đã dành thời gian ứng tuyển vào FPTU English Club (FEC). Hẹn gặp lại bạn ở đợt tuyển tiếp theo!\n\nTrân trọng,\nFPTU English Club (FEC)`
                                    : `Hello ${app.fullName},\n\nThank you for applying to FPTU English Club (FEC). We hope to see you in the next recruitment cycle!\n\nBest regards,\nFPTU English Club (FEC)`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="fec-btn-secondary"
                              style={{ padding: "0.35rem 0.65rem", fontSize: "0.78rem" }}
                            >
                              <Mail size={13} /> {vi ? "Gửi mail" : "Send email"}
                            </a>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {manualMailDraft && (
              <div
                className="fec-card"
                style={{
                  borderLeft: `4px solid ${manualMailDraft.kind === "APPROVED" ? "#059669" : "#6b7280"}`,
                  background: manualMailDraft.kind === "APPROVED" ? "#f0fdf4" : "#f9fafb",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", marginBottom: "0.75rem", flexWrap: "wrap" }}>
                  <h3 style={{ fontSize: "1rem", fontWeight: 800, display: "flex", alignItems: "center", gap: "0.45rem" }}>
                    <Mail size={16} color={manualMailDraft.kind === "APPROVED" ? "#059669" : "#dd2b2b"} />
                    {vi ? "Gửi Email Thông Báo Thủ Công" : "Send Manual Notification Email"} — {manualMailDraft.recipientName}
                  </h3>
                  <button
                    type="button"
                    className="fec-btn-secondary"
                    style={{ padding: "0.3rem 0.55rem", fontSize: "0.78rem" }}
                    onClick={() => setManualMailDraft(null)}
                  >
                    <X size={14} /> {vi ? "Đóng" : "Close"}
                  </button>
                </div>
                <div style={{ fontSize: "0.84rem", color: "#374151", marginBottom: "0.6rem" }}>
                  <div><strong>{vi ? "Người nhận:" : "Recipient:"}</strong> {manualMailDraft.recipientEmail}</div>
                  <div><strong>{vi ? "Tiêu đề:" : "Subject:"}</strong> {manualMailDraft.subject}</div>
                </div>
                <textarea
                  className="fec-textarea"
                  rows={6}
                  readOnly
                  value={manualMailDraft.body}
                  style={{ background: "#ffffff", fontSize: "0.84rem", marginBottom: "0.85rem" }}
                />
                <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
                  <a
                    href={buildGmailComposeUrl(
                      manualMailDraft.recipientEmail,
                      manualMailDraft.subject,
                      manualMailDraft.body
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="fec-btn-emerald"
                  >
                    <Mail size={15} /> {vi ? "Mở Gmail gửi ngay" : "Open in Gmail"}
                  </a>
                  <button
                    type="button"
                    className="fec-btn-secondary"
                    onClick={() => handleCopyManualMail(manualMailDraft)}
                  >
                    {copiedMail ? <Check size={15} color="#059669" /> : <Copy size={15} />}
                    <span>
                      {copiedMail
                        ? vi
                          ? "Đã copy nội dung!"
                          : "Copied!"
                        : vi
                          ? "Copy nội dung"
                          : "Copy content"}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: USERS & RBAC */}
        {tab === "users" && isAdmin && (
          <div className="fec-card">
            <h3 style={{ fontSize: "1.1rem", fontWeight: 800, marginBottom: "1rem" }}>
              {vi ? "Quản Lý Tài Khoản & Phân Quyền RBAC" : "User Accounts & Role Management (RBAC)"}
            </h3>
            <div className="fec-table-wrap">
              <table className="fec-table">
                <thead>
                  <tr>
                    <th>{vi ? "Thành viên" : "Member"}</th>
                    <th>{vi ? "Email / MSSV" : "Email / Student ID"}</th>
                    <th>{vi ? "Ban" : "Department"}</th>
                    <th>{vi ? "Vai trò (Role)" : "Role"}</th>
                    <th>{vi ? "Trạng thái" : "Status"}</th>
                    <th>{vi ? "Khóa / Mở" : "Lock / Unlock"}</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const isTargetAdmin = u.role?.toUpperCase() === "ADMIN";
                    const isSelf = user?.userId === u.userId;
                    const lockProtected = (isTargetAdmin || isSelf) && u.state;
                    return (
                      <tr key={u.userId}>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                            <UserAvatar
                              src={u.avatarUrl}
                              name={u.fullName || u.username}
                              size={32}
                              border="1px solid #e5e7eb"
                              variant="soft"
                            />
                            <div>
                              <div style={{ fontWeight: 800 }}>
                                {u.fullName || u.username}
                                {isSelf && (
                                  <span style={{ marginLeft: "0.4rem", fontSize: "0.72rem", color: "#dd2b2b", fontWeight: 700 }}>
                                    {vi ? "(Bạn)" : "(You)"}
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: "0.75rem", color: "#6b7280" }}>@{u.username}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div>{u.email}</div>
                          <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>{u.studentId || "—"}</div>
                        </td>
                        <td>{u.department || "—"}</td>
                        <td>
                          <select
                            className="fec-select"
                            style={{
                              width: 140,
                              padding: "0.35rem 0.6rem",
                              fontSize: "0.82rem",
                              opacity: isSelf ? 0.65 : 1,
                              cursor: isSelf ? "not-allowed" : "pointer",
                            }}
                            value={u.role}
                            disabled={isSelf}
                            title={
                              isSelf
                                ? vi
                                  ? "Không thể tự đổi vai trò của chính mình"
                                  : "You cannot change your own role"
                                : undefined
                            }
                            onChange={(e) => handleChangeRole(u.userId, e.target.value)}
                          >
                            <option value="ADMIN">ADMIN</option>
                            <option value="ORGANIZER">ORGANIZER</option>
                            <option value="MEMBER">MEMBER</option>
                            <option value="GUEST">GUEST</option>
                            <option value="PENDING">PENDING</option>
                          </select>
                        </td>
                        <td>
                          <span className={`fec-pill ${u.state ? "green" : "red"}`}>
                            {u.state ? "ACTIVE" : "LOCKED"}
                          </span>
                        </td>
                        <td>
                          {lockProtected ? (
                            <span
                              className="fec-pill blue"
                              title={
                                vi
                                  ? "Không thể khóa tài khoản Quản trị viên (ADMIN)"
                                  : "Administrator (ADMIN) accounts cannot be locked"
                              }
                              style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
                            >
                              <Shield size={13} /> {vi ? "Được bảo vệ" : "Protected"}
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="fec-btn-secondary"
                              style={{ padding: "0.35rem 0.7rem", fontSize: "0.78rem" }}
                              onClick={() => handleToggleUserState(u)}
                            >
                              {u.state ? <Lock size={13} /> : <Unlock size={13} />}
                              <span>{u.state ? (vi ? "Khóa" : "Lock") : vi ? "Mở" : "Unlock"}</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2.5: CLUB ACTIVITIES CRUD */}
        {tab === "activities" && isAdmin && (
          <div className="fec-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", flexWrap: "wrap", gap: "0.5rem" }}>
              <div>
                <h3 style={{ fontSize: "1.1rem", fontWeight: 800 }}>
                  {vi ? "Quản Lý Hoạt Động Câu Lạc Bộ (/activity)" : "Club Activities Management (/activity)"}
                </h3>
                <p style={{ fontSize: "0.84rem", color: "#6b7280", marginTop: "0.2rem" }}>
                  {vi
                    ? "Thêm, chỉnh sửa, ẩn/hiện hoặc xóa các mảng hoạt động hiển thị trên trang Hoạt động."
                    : "Create, edit, show/hide, or delete club activities displayed on the Activities page."}
                </p>
              </div>
              <button
                type="button"
                className="fec-btn-primary"
                onClick={() => (showActivityForm && editingActivityId === null ? closeActivityForm() : openCreateActivityForm())}
              >
                <Plus size={16} /> {vi ? "Thêm Hoạt Động Mới" : "Add Activity"}
              </button>
            </div>

            {showActivityForm && (
              <form
                onSubmit={handleSaveActivity}
                style={{
                  background: "#fafafa",
                  border: "1px solid #e5e7eb",
                  borderRadius: "0.85rem",
                  padding: "1.25rem",
                  marginBottom: "1.25rem",
                  display: "grid",
                  gap: "0.85rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                  <div style={{ fontWeight: 800, fontSize: "0.95rem", color: "#111827" }}>
                    {editingActivityId !== null
                      ? vi
                        ? `Đang chỉnh sửa hoạt động #${editingActivityId}`
                        : `Editing activity #${editingActivityId}`
                      : vi
                        ? "Thêm hoạt động mới"
                        : "Create new activity"}
                  </div>
                  <button
                    type="button"
                    className="fec-btn-secondary"
                    style={{ padding: "0.3rem 0.6rem", fontSize: "0.78rem" }}
                    onClick={closeActivityForm}
                  >
                    <X size={14} /> {vi ? "Hủy" : "Cancel"}
                  </button>
                </div>

                <div className="fec-grid-2">
                  <input
                    className="fec-input"
                    required
                    placeholder={vi ? "Tên hoạt động *" : "Activity title *"}
                    value={activityForm.title}
                    onChange={(e) => setActivityForm({ ...activityForm, title: e.target.value })}
                  />
                  <input
                    className="fec-input"
                    placeholder={vi ? "Khẩu hiệu / mô tả ngắn (Tagline)" : "Short tagline"}
                    value={activityForm.tagline}
                    onChange={(e) => setActivityForm({ ...activityForm, tagline: e.target.value })}
                  />
                </div>

                <div className="fec-grid-3">
                  <select
                    className="fec-select"
                    value={activityForm.category}
                    onChange={(e) => setActivityForm({ ...activityForm, category: e.target.value })}
                  >
                    <option value="regular">{vi ? "Thường niên (regular)" : "Regular"}</option>
                    <option value="academic">{vi ? "Học thuật / Workshop (academic)" : "Academic"}</option>
                    <option value="social">{vi ? "Giao lưu / Gắn kết (social)" : "Social"}</option>
                    <option value="contest">{vi ? "Cuộc thi (contest)" : "Contest"}</option>
                  </select>
                  <select
                    className="fec-select"
                    value={activityForm.icon}
                    onChange={(e) => setActivityForm({ ...activityForm, icon: e.target.value })}
                  >
                    <option value="esc">{vi ? "Icon: Giao tiếp (ESC)" : "Icon: Speaking (ESC)"}</option>
                    <option value="workshop">{vi ? "Icon: Workshop / Học thuật" : "Icon: Workshop"}</option>
                    <option value="debate">{vi ? "Icon: Tranh biện (Debate)" : "Icon: Debate"}</option>
                    <option value="bonding">{vi ? "Icon: Trò chơi / Bonding" : "Icon: Bonding"}</option>
                    <option value="contest">{vi ? "Icon: Cuộc thi (Cúp)" : "Icon: Contest"}</option>
                    <option value="community">{vi ? "Icon: Cộng đồng / Quốc tế" : "Icon: Community"}</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    className="fec-input"
                    placeholder={vi ? "Thứ tự hiển thị" : "Display order"}
                    value={activityForm.displayOrder}
                    onChange={(e) =>
                      setActivityForm({
                        ...activityForm,
                        displayOrder: Math.max(0, parseInt(e.target.value, 10) || 0),
                      })
                    }
                  />
                </div>

                <div className="fec-grid-2">
                  <input
                    className="fec-input"
                    required
                    placeholder={vi ? "Lịch sinh hoạt * (VD: Thứ 4 & Thứ 7, 18:30 - 20:30)" : "Schedule *"}
                    value={activityForm.schedule}
                    onChange={(e) => setActivityForm({ ...activityForm, schedule: e.target.value })}
                  />
                  <input
                    className="fec-input"
                    required
                    placeholder={vi ? "Địa điểm *" : "Location *"}
                    value={activityForm.location}
                    onChange={(e) => setActivityForm({ ...activityForm, location: e.target.value })}
                  />
                </div>

                <textarea
                  className="fec-textarea"
                  rows={2}
                  placeholder={vi ? "Mô tả chi tiết hoạt động..." : "Detailed description..."}
                  value={activityForm.description}
                  onChange={(e) => setActivityForm({ ...activityForm, description: e.target.value })}
                />

                <textarea
                  className="fec-textarea"
                  rows={3}
                  placeholder={
                    vi
                      ? "Điểm nổi bật (mỗi dòng 1 ý)..."
                      : "Highlights (one bullet per line)..."
                  }
                  value={activityForm.highlightsText}
                  onChange={(e) => setActivityForm({ ...activityForm, highlightsText: e.target.value })}
                />

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem", fontSize: "0.86rem", fontWeight: 600, color: "#374151", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={activityForm.active}
                      onChange={(e) => setActivityForm({ ...activityForm, active: e.target.checked })}
                    />
                    <span>{vi ? "Hiển thị công khai trên trang Hoạt động" : "Visible publicly on Activities page"}</span>
                  </label>
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button type="button" className="fec-btn-secondary" onClick={closeActivityForm}>
                      {vi ? "Hủy" : "Cancel"}
                    </button>
                    <button type="submit" className="fec-btn-primary" disabled={savingActivity}>
                      {savingActivity
                        ? vi
                          ? "Đang lưu..."
                          : "Saving..."
                        : editingActivityId !== null
                          ? vi
                            ? "Cập Nhật Hoạt Động"
                            : "Update Activity"
                          : vi
                            ? "Lưu Hoạt Động"
                            : "Save Activity"}
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="fec-table-wrap">
              <table className="fec-table">
                <thead>
                  <tr>
                    <th>{vi ? "Thứ tự" : "Order"}</th>
                    <th>{vi ? "Hoạt động" : "Activity"}</th>
                    <th>{vi ? "Danh mục" : "Category"}</th>
                    <th>{vi ? "Lịch & Địa điểm" : "Schedule & Location"}</th>
                    <th>{vi ? "Trạng thái" : "Status"}</th>
                    <th>{vi ? "Thao tác" : "Actions"}</th>
                  </tr>
                </thead>
                <tbody>
                  {activities.map((act) => (
                    <tr key={act.id}>
                      <td style={{ fontWeight: 700, color: "#6b7280" }}>#{act.displayOrder}</td>
                      <td>
                        <div style={{ fontWeight: 800 }}>{act.title}</div>
                        {act.tagline && (
                          <div style={{ fontSize: "0.78rem", color: "#6b7280", fontStyle: "italic" }}>
                            {act.tagline}
                          </div>
                        )}
                      </td>
                      <td>
                        <span
                          className={`fec-pill ${
                            act.category === "regular"
                              ? "blue"
                              : act.category === "social"
                                ? "green"
                                : act.category === "contest"
                                  ? "amber"
                                  : "red"
                          }`}
                        >
                          {act.category}
                        </span>
                      </td>
                      <td style={{ fontSize: "0.83rem" }}>
                        <div>{act.schedule}</div>
                        <div style={{ color: "#6b7280" }}>{act.location}</div>
                      </td>
                      <td>
                        <span className={`fec-pill ${act.active ? "green" : "amber"}`}>
                          {act.active ? (vi ? "HIỂN THỊ" : "VISIBLE") : vi ? "ĐANG ẨN" : "HIDDEN"}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="fec-btn-secondary"
                            style={{ padding: "0.4rem 0.65rem", fontSize: "0.78rem" }}
                            onClick={() => openEditActivityForm(act)}
                            title={vi ? "Chỉnh sửa hoạt động" : "Edit activity"}
                          >
                            <Pencil size={14} /> {vi ? "Sửa" : "Edit"}
                          </button>
                          <button
                            type="button"
                            className="fec-btn-secondary"
                            style={{ padding: "0.4rem 0.65rem", fontSize: "0.78rem", color: "#b91c1c", borderColor: "#fecaca" }}
                            onClick={() => handleDeleteActivity(act)}
                            title={vi ? "Xóa hoạt động" : "Delete activity"}
                          >
                            <Trash2 size={14} /> {vi ? "Xóa" : "Delete"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {activities.length === 0 && (
                    <tr>
                      <td colSpan={6} style={{ textAlign: "center", color: "#6b7280", padding: "1.5rem" }}>
                        {vi ? "Chưa có hoạt động nào. Bấm \"Thêm Hoạt Động Mới\" để tạo." : "No activities yet."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: EVENTS & ASYNC PDF CERTIFICATES */}
        {tab === "events" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            <div className="fec-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", flexWrap: "wrap", gap: "0.5rem" }}>
                <h3 style={{ fontSize: "1.1rem", fontWeight: 800 }}>
                  {vi
                    ? "Quản Trị Sự Kiện, Sức Chứa & Xuất Chứng Chỉ Hàng Loạt (Async PDF)"
                    : "Event Management, Capacity & Batch PDF Certificates"}
                </h3>
                {isAdmin && (
                  <button
                    type="button"
                    className="fec-btn-primary"
                    onClick={() => (showEventForm && editingEventId === null ? closeEventForm() : openCreateEventForm())}
                  >
                    <Plus size={16} /> {vi ? "Tạo Sự Kiện Mới" : "Create Event"}
                  </button>
                )}
              </div>

              {showEventForm && (
                <form
                  onSubmit={handleSaveEvent}
                  style={{
                    background: "#fafafa",
                    border: "1px solid #e5e7eb",
                    borderRadius: "0.85rem",
                    padding: "1.25rem",
                    marginBottom: "1.25rem",
                    display: "grid",
                    gap: "0.85rem",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                    <div style={{ fontWeight: 800, fontSize: "0.95rem", color: "#111827" }}>
                      {editingEventId !== null
                        ? vi
                          ? `Đang chỉnh sửa sự kiện #${editingEventId}`
                          : `Editing event #${editingEventId}`
                        : vi
                          ? "Tạo sự kiện mới"
                          : "Create new event"}
                    </div>
                    <button
                      type="button"
                      className="fec-btn-secondary"
                      style={{ padding: "0.3rem 0.6rem", fontSize: "0.78rem" }}
                      onClick={closeEventForm}
                    >
                      <X size={14} /> {vi ? "Hủy" : "Cancel"}
                    </button>
                  </div>
                  <div className="fec-grid-3">
                    <input
                      className="fec-input"
                      required
                      placeholder={vi ? "Tên sự kiện *" : "Event title *"}
                      value={newEvent.title}
                      onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                    />
                    <select
                      className="fec-select"
                      value={newEvent.category}
                      onChange={(e) => setNewEvent({ ...newEvent, category: e.target.value })}
                    >
                      <option value="Workshop">Workshop</option>
                      <option value="Talkshow">Talkshow</option>
                      <option value="Festival">Festival</option>
                      <option value="Competition">Competition</option>
                    </select>
                    <select
                      className="fec-select"
                      value={newEvent.status}
                      onChange={(e) => setNewEvent({ ...newEvent, status: e.target.value })}
                    >
                      <option value="UPCOMING">{vi ? "Sắp diễn ra (UPCOMING)" : "Upcoming (UPCOMING)"}</option>
                      <option value="CLOSED">{vi ? "Đóng đăng ký (CLOSED)" : "Closed (CLOSED)"}</option>
                      <option value="PAST">{vi ? "Đã diễn ra (PAST)" : "Past (PAST)"}</option>
                    </select>
                  </div>
                  <div className="fec-grid-3">
                    <input
                      type="date"
                      className="fec-input"
                      required
                      value={newEvent.eventDate}
                      onChange={(e) => setNewEvent({ ...newEvent, eventDate: e.target.value })}
                    />
                    <input
                      className="fec-input"
                      required
                      placeholder={vi ? "Khung giờ (VD: 14:00 - 17:00)" : "Time range (e.g., 14:00 - 17:00)"}
                      value={newEvent.timeRange}
                      onChange={(e) => setNewEvent({ ...newEvent, timeRange: e.target.value })}
                    />
                    <input
                      type="number"
                      min={1}
                      required
                      className="fec-input"
                      placeholder={vi ? "Sức chứa tối đa" : "Max capacity"}
                      value={newEvent.maxCapacity || ""}
                      onChange={(e) => {
                        const parsed = parseInt(e.target.value, 10);
                        setNewEvent({
                          ...newEvent,
                          maxCapacity: Number.isNaN(parsed) ? 0 : Math.max(1, parsed),
                        });
                      }}
                    />
                  </div>
                  <div className="fec-grid-2">
                    <input
                      className="fec-input"
                      placeholder={vi ? "Địa điểm *" : "Location *"}
                      required
                      value={newEvent.location}
                      onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })}
                    />
                    <input
                      className="fec-input"
                      placeholder={vi ? "Diễn giả khách mời" : "Guest speaker"}
                      value={newEvent.speaker}
                      onChange={(e) => setNewEvent({ ...newEvent, speaker: e.target.value })}
                    />
                  </div>
                  <textarea
                    className="fec-textarea"
                    rows={2}
                    placeholder={vi ? "Mô tả sự kiện..." : "Event description..."}
                    value={newEvent.description}
                    onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                  />
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button type="submit" className="fec-btn-primary" disabled={savingEvent}>
                      {savingEvent
                        ? vi
                          ? "Đang lưu..."
                          : "Saving..."
                        : editingEventId !== null
                          ? vi
                            ? "Cập Nhật Sự Kiện"
                            : "Update Event"
                          : vi
                            ? "Lưu Sự Kiện"
                            : "Save Event"}
                    </button>
                    {editingEventId !== null && (
                      <button type="button" className="fec-btn-secondary" onClick={closeEventForm}>
                        {vi ? "Hủy" : "Cancel"}
                      </button>
                    )}
                  </div>
                </form>
              )}

              <div className="fec-table-wrap">
                <table className="fec-table">
                  <thead>
                    <tr>
                      <th>{vi ? "Sự kiện" : "Event"}</th>
                      <th>{vi ? "Ngày & Địa điểm" : "Date & Location"}</th>
                      <th>{vi ? "Đăng ký / Sức chứa" : "Registered / Capacity"}</th>
                      <th>{vi ? "Đã Check-in" : "Checked In"}</th>
                      <th>{vi ? "Thao tác" : "Actions"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {events.map((evt) => (
                      <tr key={evt.id}>
                        <td>
                          <div style={{ fontWeight: 800 }}>{evt.title}</div>
                          <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap", marginTop: 4 }}>
                            <span className="fec-pill red">{evt.category}</span>
                            <span className={`fec-pill ${evt.status === "UPCOMING" ? "blue" : "amber"}`}>
                              {evt.status}
                            </span>
                          </div>
                        </td>
                        <td style={{ fontSize: "0.84rem" }}>
                          <div>{evt.eventDate} ({evt.timeRange})</div>
                          <div style={{ color: "#6b7280" }}>{evt.location}</div>
                        </td>
                        <td style={{ fontWeight: 700 }}>
                          {evt.registeredCount} / {evt.maxCapacity}
                        </td>
                        <td>
                          <span className="fec-pill green">
                            {evt.checkedInCount} {vi ? "người" : "attendees"}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                            {isAdmin && (
                              <button
                                type="button"
                                className="fec-btn-secondary"
                                style={{ padding: "0.4rem 0.65rem", fontSize: "0.78rem" }}
                                onClick={() => openEditEventForm(evt)}
                                title={vi ? "Sửa sự kiện" : "Edit event"}
                              >
                                <Pencil size={14} /> {vi ? "Sửa" : "Edit"}
                              </button>
                            )}
                            {isAdmin && (
                              <button
                                type="button"
                                className="fec-btn-emerald"
                                style={{ padding: "0.4rem 0.7rem", fontSize: "0.78rem" }}
                                onClick={() => handleGenerateCertificates(evt)}
                              >
                                <Award size={14} /> {vi ? "Xuất PDF Chứng Chỉ" : "Generate PDF Certificates"}
                              </button>
                            )}
                            {isAdmin && (
                              <button
                                type="button"
                                className="fec-btn-secondary"
                                style={{ padding: "0.4rem 0.6rem", color: "#b91c1c", borderColor: "#fecaca" }}
                                onClick={() => handleDeleteEvent(evt.id)}
                                title={vi ? "Xóa sự kiện" : "Delete event"}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {selectedEventCerts && (
              <div className="fec-card" style={{ borderColor: "#a7f3d0" }}>
                <h3 style={{ fontSize: "1.05rem", fontWeight: 800, marginBottom: "0.85rem", color: "#065f46" }}>
                  {vi ? "Chứng Chỉ PDF Đã Cấp" : "Issued PDF Certificates"} — {selectedEventCerts.eventTitle} ({selectedEventCerts.certs.length})
                </h3>
                <div className="fec-table-wrap">
                  <table className="fec-table">
                    <thead>
                      <tr>
                        <th>{vi ? "Người nhận" : "Recipient"}</th>
                        <th>{vi ? "Mã xác thực" : "Verify Code"}</th>
                        <th>{vi ? "Tải PDF / Tra cứu" : "Download PDF / Verify"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedEventCerts.certs.map((c) => (
                        <tr key={c.id}>
                          <td style={{ fontWeight: 700 }}>{c.recipientName}</td>
                          <td style={{ fontFamily: "monospace", fontWeight: 700 }}>{c.verifyCode}</td>
                          <td style={{ display: "flex", gap: "0.5rem" }}>
                            <a
                              href={`${BACKEND_ORIGIN}${c.pdfUrl}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="fec-btn-emerald"
                              style={{ padding: "0.35rem 0.7rem", fontSize: "0.78rem" }}
                            >
                              <Download size={13} /> PDF
                            </a>
                            <Link
                              href={`/verify/${c.verifyCode}`}
                              className="fec-btn-secondary"
                              style={{ padding: "0.35rem 0.7rem", fontSize: "0.78rem" }}
                            >
                              /verify/{c.verifyCode}
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: QR CHECK-IN SCANNER */}
        {tab === "checkin" && <QrScannerPanel onCheckinSuccess={loadAll} />}

        {/* TAB 5: MATERIALS BY DEPARTMENT */}
        {tab === "materials" && isAdmin && (
          <div className="fec-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", flexWrap: "wrap", gap: "0.5rem" }}>
              <h3 style={{ fontSize: "1.1rem", fontWeight: 800 }}>
                {vi
                  ? "Kho Học Liệu & Tài Liệu Training Theo Ban Chuyên Môn"
                  : "Learning & Training Materials by Department"}
              </h3>
              <button
                type="button"
                className="fec-btn-primary"
                onClick={() => (showMatForm && editingMatId === null ? closeMatForm() : openCreateMatForm())}
              >
                <Plus size={16} /> {vi ? "Thêm Tài Liệu Training" : "Add Training Material"}
              </button>
            </div>

            {showMatForm && (
              <form
                onSubmit={handleSaveMaterial}
                noValidate
                style={{
                  background: "#fafafa",
                  border: "1px solid #e5e7eb",
                  borderRadius: "0.85rem",
                  padding: "1.25rem",
                  marginBottom: "1.25rem",
                  display: "grid",
                  gap: "0.85rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                  <div style={{ fontWeight: 800, fontSize: "0.95rem", color: "#111827" }}>
                    {editingMatId !== null
                      ? vi
                        ? `Đang chỉnh sửa tài liệu #${editingMatId}`
                        : `Editing material #${editingMatId}`
                      : vi
                        ? "Thêm tài liệu mới"
                        : "Add new material"}
                  </div>
                  <button
                    type="button"
                    className="fec-btn-secondary"
                    style={{ padding: "0.3rem 0.6rem", fontSize: "0.78rem" }}
                    onClick={closeMatForm}
                  >
                    <X size={14} /> {vi ? "Hủy" : "Cancel"}
                  </button>
                </div>
                {matFormError && (
                  <div className="fec-alert error" style={{ marginBottom: 0 }}>
                    {matFormError}
                  </div>
                )}
                <div className="fec-grid-2">
                  <input
                    className="fec-input"
                    required
                    placeholder={vi ? "Tiêu đề tài liệu *" : "Material title *"}
                    value={newMat.title}
                    onChange={(e) => setNewMat({ ...newMat, title: e.target.value })}
                  />
                  <select
                    className="fec-select"
                    value={newMat.department}
                    onChange={(e) => setNewMat({ ...newMat, department: e.target.value })}
                  >
                    <option value="ACADEMIC">
                      {vi ? "Ban Chuyên môn (ACADEMIC)" : "Academic (ACADEMIC)"}
                    </option>
                    <option value="INTERNAL RELATIONS">
                      {vi ? "Ban Đối nội (INTERNAL RELATIONS)" : "Internal Relations (INTERNAL RELATIONS)"}
                    </option>
                    <option value="CONTENT">
                      {vi ? "Ban Nội dung (CONTENT)" : "Content (CONTENT)"}
                    </option>
                    <option value="COMUNICATION">
                      {vi ? "Ban Truyền thông (COMUNICATION)" : "Communication (COMUNICATION)"}
                    </option>
                    <option value="ALL">
                      {vi ? "Chung toàn CLB (ALL)" : "All Club (ALL)"}
                    </option>
                  </select>
                </div>
                <div className="fec-grid-3">
                  <select
                    className="fec-select"
                    value={newMat.category}
                    onChange={(e) => setNewMat({ ...newMat, category: e.target.value })}
                  >
                    <option value="grammar">Grammar</option>
                    <option value="vocab">Vocabulary</option>
                    <option value="ielts">IELTS</option>
                    <option value="speaking">Speaking</option>
                    <option value="writing">Writing</option>
                  </select>
                  <input
                    className="fec-input"
                    placeholder={
                      vi
                        ? "Topic key AI Deep-link (VD: tenses, ielts_speaking)"
                        : "AI Deep-link topic key (e.g., tenses, ielts_speaking)"
                    }
                    value={newMat.topicKey}
                    onChange={(e) => setNewMat({ ...newMat, topicKey: e.target.value })}
                  />
                  <input
                    className="fec-input"
                    placeholder={vi ? "Trình độ (VD: Trung cấp)" : "Level (e.g., Intermediate)"}
                    value={newMat.level}
                    onChange={(e) => setNewMat({ ...newMat, level: e.target.value })}
                  />
                </div>
                <div className="fec-grid-2">
                  <input
                    className="fec-input"
                    placeholder={vi ? "Thẻ tags (cách nhau bằng dấu phẩy, VD: Grammar, FEC)" : "Tags (comma-separated, e.g., Grammar, FEC)"}
                    value={newMat.tags}
                    onChange={(e) => setNewMat({ ...newMat, tags: e.target.value })}
                  />
                  <select
                    className="fec-select"
                    value={newMat.format}
                    onChange={(e) => setNewMat({ ...newMat, format: e.target.value })}
                  >
                    <option value="PDF">PDF</option>
                    <option value="DOCX">DOCX</option>
                    <option value="SLIDE">SLIDE</option>
                    <option value="AUDIO">AUDIO</option>
                    <option value="MD">MARKDOWN</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.84rem", fontWeight: 700, marginBottom: "0.35rem", color: "#374151" }}>
                    <Upload size={14} />
                    <span>
                      {editingMatId !== null
                        ? vi
                          ? "Thay thế tệp đính kèm (tùy chọn — bỏ trống nếu giữ nguyên tệp cũ)"
                          : "Replace attached file (optional — leave empty to keep existing file)"
                        : vi
                          ? "Tải tệp tài liệu từ thiết bị (PDF, DOCX, PPTX, XLSX, TXT, MD, ZIP, MP3, ảnh — tối đa 10MB)"
                          : "Upload file from device (PDF, DOCX, PPTX, XLSX, TXT, MD, ZIP, MP3, images — max 10MB)"}
                    </span>
                  </label>
                  {editingMatId !== null && editingMatFileName && !matFile && (
                    <div style={{ fontSize: "0.78rem", color: "#4b5563", marginBottom: "0.35rem" }}>
                      {vi ? "Tệp hiện tại:" : "Current file:"} <strong>{editingMatFileName}</strong>
                    </div>
                  )}
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.md,.zip,.mp3,.wav,.png,.jpg,.jpeg,.webp"
                    className="fec-input"
                    style={{ padding: "0.5rem", background: "#ffffff" }}
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setMatFile(f);
                      if (f && !newMat.title.trim()) {
                        setNewMat((prev) => ({
                          ...prev,
                          title: f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "),
                        }));
                      }
                    }}
                  />
                  {matFile && (
                    <div style={{ fontSize: "0.78rem", color: "#059669", fontWeight: 600, marginTop: "0.3rem" }}>
                      {matFile.name} ({(matFile.size / (1024 * 1024)).toFixed(2)} MB)
                    </div>
                  )}
                </div>
                <textarea
                  className="fec-textarea"
                  rows={2}
                  placeholder={vi ? "Mô tả ngắn..." : "Short description..."}
                  value={newMat.description}
                  onChange={(e) => setNewMat({ ...newMat, description: e.target.value })}
                />
                <textarea
                  className="fec-textarea"
                  rows={4}
                  placeholder={vi ? "Nội dung ghi chú / Markdown (tùy chọn nếu đã tải tệp)..." : "Study notes / Markdown (optional if file attached)..."}
                  value={newMat.contentMarkdown}
                  onChange={(e) => setNewMat({ ...newMat, contentMarkdown: e.target.value })}
                />
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button type="submit" className="fec-btn-primary" disabled={uploadingMat}>
                    <Upload size={15} />
                    <span>
                      {uploadingMat
                        ? vi
                          ? "Đang lưu..."
                          : "Saving..."
                        : editingMatId !== null
                          ? vi
                            ? "Cập Nhật Tài Liệu"
                            : "Update Material"
                          : vi
                            ? "Xuất bản tài liệu"
                            : "Publish material"}
                    </span>
                  </button>
                  {editingMatId !== null && (
                    <button type="button" className="fec-btn-secondary" onClick={closeMatForm}>
                      {vi ? "Hủy" : "Cancel"}
                    </button>
                  )}
                </div>
              </form>
            )}

            <div className="fec-table-wrap">
              <table className="fec-table">
                <thead>
                  <tr>
                    <th>{vi ? "Tài liệu" : "Material"}</th>
                    <th>{vi ? "Ban" : "Department"}</th>
                    <th>{vi ? "Danh mục" : "Category"}</th>
                    <th>AI Topic Key</th>
                    <th>{vi ? "Lượt tải" : "Downloads"}</th>
                    <th>{vi ? "Thao tác" : "Actions"}</th>
                  </tr>
                </thead>
                <tbody>
                  {materials.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <Link href={`/material/${m.id}`} style={{ fontWeight: 700, color: "#111827" }}>
                          {m.title}
                        </Link>
                      </td>
                      <td>
                        <span className="fec-pill red">{m.department}</span>
                      </td>
                      <td>{m.category}</td>
                      <td style={{ fontFamily: "monospace", fontSize: "0.82rem" }}>{m.topicKey || "—"}</td>
                      <td>{m.downloads}</td>
                      <td>
                        <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="fec-btn-secondary"
                            style={{ padding: "0.4rem 0.65rem", fontSize: "0.78rem" }}
                            onClick={() => openEditMatForm(m)}
                            title={vi ? "Sửa tài liệu" : "Edit material"}
                          >
                            <Pencil size={14} />
                            <span>{vi ? "Sửa" : "Edit"}</span>
                          </button>
                          <button
                            type="button"
                            className="fec-btn-secondary"
                            style={{ padding: "0.4rem 0.65rem", fontSize: "0.78rem", color: "#b91c1c", borderColor: "#fecaca" }}
                            onClick={() => handleDeleteMaterial(m.id, m.title)}
                            title={vi ? "Xóa tài liệu" : "Delete material"}
                          >
                            <Trash2 size={14} />
                            <span>{vi ? "Xóa" : "Delete"}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
