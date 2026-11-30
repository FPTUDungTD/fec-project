import Navbar from "@/components/ui/narbar";
import SubNav from "@/components/ui/subnav";
import Footer from "@/components/ui/footer";
import DashboardView from "@/components/ui/dashboard";

export const metadata = {
  title: "Sổ điểm & Tiến độ học tập | FEC - FPTU English Club",
};

export default function DashboardPage() {
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", width: "100%", overflowX: "hidden" }}>
      <Navbar />
      <SubNav />
      <main style={{ flex: 1 }}>
        <DashboardView />
      </main>
      <Footer />
    </div>
  );
}
