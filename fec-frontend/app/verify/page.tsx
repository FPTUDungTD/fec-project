import Navbar from "@/components/ui/narbar";
import SubNav from "@/components/ui/subnav";
import Footer from "@/components/ui/footer";
import VerifyCertificateView from "@/components/ui/verify";

export const metadata = {
  title: "Tra cứu Chứng chỉ | FEC - FPTU English Club",
};

export default function VerifyPage() {
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", width: "100%", overflowX: "hidden" }}>
      <Navbar />
      <SubNav />
      <main style={{ flex: 1 }}>
        <VerifyCertificateView />
      </main>
      <Footer />
    </div>
  );
}
