import React from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import AdminConsole from "@/components/admin/AdminConsole";

export const metadata = {
  title: "FEC Admin Console - Tuyển quân, Thành viên, Sự kiện & QR Check-in",
  description:
    "Trang quản trị toàn diện hệ thống FPTU English Club (FEC): Bật/tắt tuyển quân, duyệt đơn, phân quyền RBAC, sự kiện, quét QR check-in và cấp chứng chỉ PDF.",
};

export default function AdminPage() {
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", background: "#fafafa" }}>
      <AdminHeader />
      <main style={{ flex: 1 }}>
        <AdminConsole />
      </main>
    </div>
  );
}
