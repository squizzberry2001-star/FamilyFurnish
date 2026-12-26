import type { Metadata, Viewport } from "next";
import { Fraunces, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  weight: ["500", "600", "700"],
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "FamilyFurnish Studio — Manajemen Keuangan, Kalkulator & AI 3D Mebel Custom",
  description:
    "Platform manajemen keuangan, pengajuan penawaran, perencanaan produksi, kalkulator RAB, AI 3D furniture visualizer, dan ekspor laporan Excel untuk bisnis mebel custom.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#241D19",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${jakarta.variable} ${fraunces.variable} ${jetbrains.variable}`}
    >
      <body className="font-sans antialiased bg-[#F7F5F0] text-[#1E1916] selection:bg-[#9A5B32]/20 selection:text-[#1E1916]">
        <AuthGate>
          <AppShell>{children}</AppShell>
        </AuthGate>
      </body>
    </html>
  );
}
