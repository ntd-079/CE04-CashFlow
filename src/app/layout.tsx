import type { Metadata } from "next";
import { IBM_Plex_Sans_Thai } from "next/font/google";
import AppShell from "@/components/AppShell";
import "./globals.css";

const ibmPlexSansThai = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-sans-thai",
  display: "swap",
});

export const metadata: Metadata = {
  title: "กองกลางรุ่น CE04",
  description:
    "ระบบจัดการเงินกองกลาง บันทึกรายรับ-รายจ่าย และติดตามการเก็บเงินรายบุคคล กองกลางรุ่น CE04",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${ibmPlexSansThai.variable} h-full`}>
      <body className="min-h-full bg-[#F6F8F7] text-gray-900 antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
