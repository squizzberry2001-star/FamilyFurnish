"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Armchair,
  Calculator,
  Cloud,
  Database,
  FileSpreadsheet,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import { cn } from "@/lib/format";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", shortLabel: "Ringkasan", icon: LayoutDashboard },
  { href: "/kalkulator", label: "Kalkulator & AI 3D", shortLabel: "Kalkulator", icon: Calculator, badge: "AI 3D" },
  { href: "/pengajuan", label: "Pengajuan & Proyek", shortLabel: "Proyek", icon: FolderKanban },
  { href: "/keuangan", label: "Manajemen Keuangan", shortLabel: "Keuangan", icon: Wallet },
  { href: "/excel", label: "Tarik Data Excel", shortLabel: "Excel", icon: FileSpreadsheet },
  { href: "/pengaturan", label: "Katalog & Sistem", shortLabel: "Sistem", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dbMode, setDbMode] = useState<string>("local-sqlite");
  const [authEnabled, setAuthEnabled] = useState(false);
  const [businessName, setBusinessName] = useState("FamilyFurnish");

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        if (d.system?.dbMode) setDbMode(d.system.dbMode);
        if (d.system?.authEnabled !== undefined) setAuthEnabled(Boolean(d.system.authEnabled));
        if (d.settings?.business_name) setBusinessName(d.settings.business_name);
      })
      .catch(() => {});
  }, []);

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    window.location.reload();
  }

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const isCloudflare = dbMode === "cloudflare-d1-api" || dbMode === "cloudflare-worker";

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F7F5F0]">
      {/* ================================================================= */}
      {/* DESKTOP SIDEBAR                                                   */}
      {/* ================================================================= */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#241D19] text-[#EFE9E1] border-r border-[#352B25] z-30">
        {/* Brand */}
        <div className="px-5 pt-6 pb-5 border-b border-white/10">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#C68553] to-[#8C4E27] text-white flex items-center justify-center shadow-md shadow-black/25 group-hover:scale-105 transition-transform">
              <Armchair className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-serif text-[17px] font-semibold leading-tight text-white truncate">
                {businessName}
              </div>
              <div className="text-[11px] text-[#B8ABA0] tracking-wide">
                Custom Furniture ERP
              </div>
            </div>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8E8176]">
            Menu Utama
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all",
                  active
                    ? "bg-[#9A5B32] text-white shadow-sm shadow-black/20"
                    : "text-[#D4C9BE] hover:bg-white/[0.06] hover:text-white"
                )}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className={cn("w-[18px] h-[18px] shrink-0", active ? "text-white" : "text-[#B89F89]")} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge && (
                  <span
                    className={cn(
                      "px-1.5 py-0.5 text-[10px] font-bold rounded-md flex items-center gap-0.5 shrink-0",
                      active
                        ? "bg-white/20 text-white"
                        : "bg-[#C68553]/20 text-[#E8B78C]"
                    )}
                  >
                    <Sparkles className="w-2.5 h-2.5" />
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Quick Export & DB Status Footer */}
        <div className="p-4 border-t border-white/10 space-y-2.5">
          <a
            href="/api/export/excel?scope=all"
            className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#265C4B] hover:bg-[#1E4B3D] text-white text-xs font-semibold transition shadow-sm"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Unduh Excel Lengkap</span>
          </a>

          <Link
            href="/pengaturan#database"
            className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] transition text-xs"
          >
            <span className="flex items-center gap-2 text-[#CFC3B7]">
              {isCloudflare ? (
                <Cloud className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Database className="w-3.5 h-3.5 text-amber-300" />
              )}
              <span>{isCloudflare ? "Cloudflare D1" : "SQLite Lokal"}</span>
            </span>
            <span
              className={cn(
                "w-2 h-2 rounded-full",
                isCloudflare ? "bg-emerald-400" : "bg-amber-300"
              )}
            />
          </Link>

          {authEnabled && (
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs text-[#C7B9AC] hover:text-white hover:bg-white/[0.06] transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Kunci Studio</span>
            </button>
          )}
        </div>
      </aside>

      {/* ================================================================= */}
      {/* MOBILE / TABLET TOP HEADER                                        */}
      {/* ================================================================= */}
      <header className="no-print lg:hidden sticky top-0 z-30 bg-[#241D19]/95 backdrop-blur-md text-white border-b border-white/10">
        <div className="flex items-center justify-between px-4 h-14">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#C68553] to-[#8C4E27] flex items-center justify-center">
              <Armchair className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="font-serif text-base font-semibold leading-none block">
                {businessName}
              </span>
              <span className="text-[10px] text-[#C4B7AA]">Mebel Custom & Keuangan</span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <a
              href="/api/export/excel?scope=all"
              title="Tarik Excel Lengkap"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#265C4B] text-white text-xs font-semibold"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Excel</span>
            </a>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu"
              className="p-2 rounded-lg hover:bg-white/10 transition cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* MOBILE SLIDE-OVER DRAWER */}
      {drawerOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#241D19] text-white flex flex-col h-full shadow-2xl">
            <div className="flex items-center justify-between px-5 h-16 border-b border-white/10">
              <span className="font-serif text-lg font-semibold">{businessName}</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={cn(
                      "flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-medium",
                      active ? "bg-[#9A5B32] text-white" : "text-[#D4C9BE] hover:bg-white/5"
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {item.badge && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/15">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
            <div className="p-4 border-t border-white/10 text-xs text-[#B8ABA0] flex items-center justify-between">
              <span className="flex items-center gap-2">
                {isCloudflare ? (
                  <Cloud className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Database className="w-4 h-4 text-amber-300" />
                )}
                {isCloudflare ? "Cloudflare D1 Aktif" : "Mode SQLite Lokal"}
              </span>
              {authEnabled && (
                <button onClick={handleLogout} className="text-rose-300 underline cursor-pointer">
                  Kunci
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MAIN CONTENT AREA                                                 */}
      {/* ================================================================= */}
      <main className="flex-1 lg:pl-64 min-w-0 pb-20 lg:pb-10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
          {children}
        </div>
      </main>

      {/* ================================================================= */}
      {/* MOBILE BOTTOM NAVIGATION                                          */}
      {/* ================================================================= */}
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6DFD4] pb-safe shadow-[0_-4px_20px_rgba(30,25,22,0.06)]">
        <div className="grid grid-cols-5 max-w-lg mx-auto">
          {NAV_ITEMS.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center py-2 px-1 gap-0.5 text-[10px] font-semibold transition",
                  active ? "text-[#9A5B32]" : "text-[#7A7168]"
                )}
              >
                <span
                  className={cn(
                    "p-1.5 rounded-xl transition",
                    active ? "bg-[#9A5B32]/12 text-[#9A5B32]" : ""
                  )}
                >
                  <Icon className="w-[18px] h-[18px]" />
                </span>
                <span className="truncate">{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
