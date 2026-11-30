import Navbar from "@/components/ui/narbar";
import SubNav from "@/components/ui/subnav";
import Footer from "@/components/ui/footer";
import PracticeView from "@/components/ui/practice";

export const metadata = {
  title: "Luyện tập Quiz & Chấm điểm AI | FEC - FPTU English Club",
};

export default function PracticePage() {
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", width: "100%", overflowX: "hidden" }}>
      <Navbar />
      <SubNav />
      <main style={{ flex: 1 }}>
        <PracticeView />
      </main>
      <Footer />
    </div>
  );
}
