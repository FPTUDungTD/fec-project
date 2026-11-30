import Navbar from "@/components/ui/narbar";
import SubNav from "@/components/ui/subnav";
import Footer from "@/components/ui/footer";
import VerifyCertificateView from "@/components/ui/verify";

export default async function VerifyCodePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", width: "100%", overflowX: "hidden" }}>
      <Navbar />
      <SubNav />
      <main style={{ flex: 1 }}>
        <VerifyCertificateView initialCode={code} />
      </main>
      <Footer />
    </div>
  );
}
