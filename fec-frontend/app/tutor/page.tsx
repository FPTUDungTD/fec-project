import Navbar from "@/components/ui/narbar";
import SubNav from "@/components/ui/subnav";
import Footer from "@/components/ui/footer";
import TutorView from "@/components/ui/tutor";

export const metadata = {
  title: "Gia sư AI 24/7 & Sửa bài viết | FEC - FPTU English Club",
};

export default function TutorPage() {
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", width: "100%", overflowX: "hidden" }}>
      <Navbar />
      <SubNav />
      <main style={{ flex: 1 }}>
        <TutorView />
      </main>
      <Footer />
    </div>
  );
}
