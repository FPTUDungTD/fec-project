import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/context/LanguageContext";
import { AuthProvider } from "@/context/AuthContext";
import PageEntrance from "@/components/ui/PageEntrance";
import AiNavigator from "@/components/ui/AiNavigator";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-be-vietnam-pro",
  display: "swap",
});

export const metadata: Metadata = {
  title: "FEC - FPTU English Club",
  description:
    "FEC - FPTU English Club (Est. 2016) — Be Nice, Be Kind, Be Smart. Môi trường học thuật năng động cho sinh viên yêu thích Tiếng Anh tại Đại học FPT.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={beVietnamPro.variable} suppressHydrationWarning>
      <body className={beVietnamPro.className} suppressHydrationWarning>
        <LanguageProvider>
          <AuthProvider>
            <PageEntrance>{children}</PageEntrance>
            <AiNavigator />
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
