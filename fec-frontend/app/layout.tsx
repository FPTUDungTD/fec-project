import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/context/LanguageContext";
import { AuthProvider } from "@/context/AuthContext";
import PageEntrance from "@/components/ui/PageEntrance";
import AiNavigator from "@/components/ui/AiNavigator";

export const metadata: Metadata = {
  title: "FEC - FPTU English Club",
  description:
    "FPTU English Club - Be nice, Be kind, Be smart. Dynamic English community at FPT University.",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body suppressHydrationWarning>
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
