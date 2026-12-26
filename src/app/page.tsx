"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Calculator,
  CalendarClock,
  FileSpreadsheet,
  FolderKanban,
  Plus,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  cn,
  formatDateID,
  formatIDR,
  formatIDRCompact,
  PROJECT_STATUS_META,
} from "@/lib/format";
import type { DashboardSummary } from "@/types";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(d.error);
        else setData(d);
      })
      .catch(() => setError("Gagal memuat data ringkasan."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-16 bg-white/80 rounded-2xl border border-[#E6DFD4]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-white/80 rounded-2xl border border-[#E6DFD4]" />
          ))}
        </div>
        <div className="h-80 bg-white/80 rounded-2xl border border-[#E6DFD4]" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white border border-rose-200 rounded-2xl p-6 text-rose-800 text-sm">
        {error || "Data belum tersedia."}
      </div>
    );
  }

  const { kpis } = data;
  const maxExpenseCat = Math.max(
    1,
    ...data.expenseCategories.map((c) => c.amount)
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EFE8DF] text-[#7D4724] text-[11px] font-semibold mb-2">
            <Sparkles className="w-3 h-3" />
            Studio Manajemen Keuangan & Mebel Custom
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1E1916] tracking-tight">
            Ringkasan Eksekutif
          </h1>
          <p className="text-sm text-[#685F57] mt-1">
            Pantau arus kas, piutang proyek, margin RAB, dan progres produksi mebel custom Anda secara real-time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/kalkulator"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#241D19] hover:bg-[#3A2F28] text-white text-xs sm:text-sm font-semibold shadow-xs transition"
          >
            <Calculator className="w-4 h-4 text-[#E8B78C]" />
            <span>Kalkulator & AI 3D</span>
          </Link>
          <Link
            href="/keuangan?new=1"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#DDD4C7] text-[#1E1916] text-xs sm:text-sm font-semibold transition"
          >
            <Plus className="w-4 h-4 text-[#9A5B32]" />
            <span>Catat Kas</span>
          </Link>
          <a
            href="/api/export/excel?scope=all"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#265C4B] hover:bg-[#1E4A3C] text-white text-xs sm:text-sm font-semibold transition"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span className="hidden sm:inline">Tarik Excel</span>
          </a>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Total Kontrak */}
        <div className="bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs hover:border-[#D4C6B4] transition">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#685F57]">
              Nilai Kontrak Deal
            </span>
            <span className="w-9 h-9 rounded-xl bg-[#F7EDE5] text-[#9A5B32] flex items-center justify-center">
              <FolderKanban className="w-4 h-4" />
            </span>
          </div>
          <div className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-[#1E1916]">
            {formatIDR(kpis.totalContractValue)}
          </div>
          <div className="mt-2.5 flex items-center justify-between text-xs text-[#685F57]">
            <span>{kpis.activeProjects} aktif • {kpis.completedProjects} selesai</span>
            <span className="font-semibold text-[#9A5B32]">
              Est. Margin {kpis.avgMarginPercent}%
            </span>
          </div>
        </div>

        {/* Card 2: Total Pemasukan */}
        <div className="bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs hover:border-[#D4C6B4] transition">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#685F57]">
              Kas Masuk (Terbayar)
            </span>
            <span className="w-9 h-9 rounded-xl bg-[#E9F4F0] text-[#265C4B] flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </span>
          </div>
          <div className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-[#265C4B]">
            {formatIDR(kpis.totalIncome)}
          </div>
          <div className="mt-2.5 flex items-center justify-between text-xs text-[#685F57]">
            <span>Keluar: {formatIDRCompact(kpis.totalExpense)}</span>
            <span className="font-semibold text-[#265C4B]">
              {kpis.totalContractValue > 0
                ? `${Math.round((kpis.totalIncome / kpis.totalContractValue) * 100)}% tertagih`
                : "0%"}
            </span>
          </div>
        </div>

        {/* Card 3: Arus Kas Bersih */}
        <div className="bg-[#241D19] text-white rounded-2xl p-5 shadow-md shadow-stone-900/10">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#C7B9AC]">
              Saldo Kas Bersih
            </span>
            <span className="w-9 h-9 rounded-xl bg-white/10 text-[#E8B78C] flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-white">
            {formatIDR(kpis.netCashflow)}
          </div>
          <div className="mt-2.5 flex items-center justify-between text-xs text-[#C7B9AC]">
            <span>Pemasukan − Pengeluaran</span>
            <span className="font-semibold text-emerald-300">
              {kpis.totalIncome > 0
                ? `${Math.round((kpis.netCashflow / kpis.totalIncome) * 100)}% rasio`
                : "0%"}
            </span>
          </div>
        </div>

        {/* Card 4: Piutang & Pipeline */}
        <div className="bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs hover:border-[#D4C6B4] transition">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#685F57]">
              Sisa Piutang Proyek
            </span>
            <span className="w-9 h-9 rounded-xl bg-[#FEF5E7] text-[#B8731E] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <div className="font-mono tabular-nums text-xl sm:text-2xl font-bold text-[#B8731E]">
            {formatIDR(kpis.totalReceivable)}
          </div>
          <div className="mt-2.5 flex items-center justify-between text-xs text-[#685F57]">
            <span>{kpis.pendingProposals} pengajuan baru</span>
            <span className="font-semibold text-[#1E1916]">
              Pipeline {formatIDRCompact(kpis.activePipelineValue)}
            </span>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Monthly Cashflow Bar Chart */}
        <div className="lg:col-span-8 bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-bold text-[#1E1916]">
                Arus Kas 6 Bulan Terakhir
              </h2>
              <p className="text-xs text-[#685F57]">
                Perbandingan pemasukan (DP/Termin/Pelunasan) vs pengeluaran produksi & bengkel
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium text-[#685F57]">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#265C4B]" />
                Pemasukan
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#C86D4A]" />
                Pengeluaran
              </span>
            </div>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.monthlyCashflow}
                margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
                barGap={6}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EFEAE2" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#685F57", fontSize: 12 }}
                  axisLine={{ stroke: "#E6DFD4" }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatIDRCompact(Number(v))}
                  tick={{ fill: "#685F57", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={76}
                />
                <Tooltip
                  formatter={(value) => formatIDR(Number(value))}
                  contentStyle={{
                    backgroundColor: "#241D19",
                    border: "none",
                    borderRadius: "12px",
                    color: "#FFFFFF",
                    fontSize: "12px",
                  }}
                  itemStyle={{ color: "#F7EDE5" }}
                  labelStyle={{ color: "#E8B78C", fontWeight: 700, marginBottom: 4 }}
                />
                <Bar
                  dataKey="income"
                  name="Pemasukan"
                  fill="#265C4B"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={32}
                />
                <Bar
                  dataKey="expense"
                  name="Pengeluaran"
                  fill="#C86D4A"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Expense Breakdown & Pipeline */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs">
            <h2 className="text-base font-bold text-[#1E1916] mb-1">
              Alokasi Pengeluaran
            </h2>
            <p className="text-xs text-[#685F57] mb-4">
              Kategori biaya produksi mebel terbesar
            </p>
            {data.expenseCategories.length === 0 ? (
              <p className="text-xs text-[#8C8278] py-6 text-center">
                Belum ada transaksi pengeluaran.
              </p>
            ) : (
              <div className="space-y-3">
                {data.expenseCategories.map((c) => {
                  const pct = Math.round((c.amount / maxExpenseCat) * 100);
                  return (
                    <div key={c.category}>
                      <div className="flex items-center justify-between text-xs mb-1 gap-2">
                        <span className="font-medium text-[#1E1916] truncate">
                          {c.category}
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-[#5E544C] shrink-0">
                          {formatIDRCompact(c.amount)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#F1ECE4] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#9A5B32] to-[#C88252]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Deadlines */}
          <div className="bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[#1E1916] flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#9A5B32]" />
                Target Instalasi Aktif
              </h2>
              <Link href="/pengajuan" className="text-xs font-semibold text-[#9A5B32] hover:underline">
                Lihat Semua
              </Link>
            </div>
            {data.upcomingDeadlines.length === 0 ? (
              <p className="text-xs text-[#8C8278] py-3">Tidak ada jadwal aktif saat ini.</p>
            ) : (
              <div className="space-y-2.5">
                {data.upcomingDeadlines.map((p) => (
                  <Link
                    key={p.id}
                    href={`/pengajuan/${p.id}`}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF8F4] hover:bg-[#F3ECE2] border border-[#EFE9E0] transition"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#1E1916] truncate">
                        {p.title}
                      </div>
                      <div className="text-[11px] text-[#685F57] truncate">
                        {p.customer_name} • {PROJECT_STATUS_META[p.status]?.label}
                      </div>
                    </div>
                    <span className="text-[11px] font-mono font-semibold text-[#9A5B32] bg-white px-2 py-1 rounded-lg border border-[#E6DFD4] shrink-0">
                      {formatDateID(p.target_date)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Operational Tables */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Recent Projects */}
        <div className="xl:col-span-7 bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#1E1916]">
                Pengajuan & Proyek Mebel Terbaru
              </h2>
              <p className="text-xs text-[#685F57]">
                Status pembayaran & realisasi biaya produksi per proyek
              </p>
            </div>
            <Link
              href="/pengajuan"
              className="text-xs font-semibold text-[#9A5B32] hover:underline flex items-center gap-1"
            >
              Semua Proyek <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {data.recentProjects.map((p) => {
              const meta = PROJECT_STATUS_META[p.status] ?? PROJECT_STATUS_META.draft;
              const paidPct =
                p.total_contract > 0
                  ? Math.min(100, Math.round(((p.total_paid ?? 0) / p.total_contract) * 100))
                  : 0;
              return (
                <Link
                  key={p.id}
                  href={`/pengajuan/${p.id}`}
                  className="block p-3.5 rounded-xl border border-[#ECE5DA] hover:border-[#C8B8A4] hover:bg-[#FCFBF9] transition"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-semibold text-[#7D4724]">
                          {p.code}
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border",
                            meta.bg,
                            meta.color,
                            meta.border
                          )}
                        >
                          <span className={cn("w-1.5 h-1.5 rounded-full", meta.dot)} />
                          {meta.label}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-[#1E1916] mt-1 truncate">
                        {p.title}
                      </h3>
                      <p className="text-xs text-[#685F57]">{p.customer_name}</p>
                    </div>

                    <div className="text-right">
                      <div className="font-mono tabular-nums text-sm font-bold text-[#1E1916]">
                        {formatIDR(p.total_contract)}
                      </div>
                      <div className="text-[11px] text-[#685F57]">
                        Terbayar {paidPct}% ({formatIDRCompact(p.total_paid ?? 0)})
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 h-1.5 rounded-full bg-[#F1ECE4] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#265C4B] transition-all"
                      style={{ width: `${paidPct}%` }}
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="xl:col-span-5 bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#1E1916]">
                Mutasi Keuangan Terbaru
              </h2>
              <p className="text-xs text-[#685F57]">Catatan buku kas workshop terkini</p>
            </div>
            <Link
              href="/keuangan"
              className="text-xs font-semibold text-[#9A5B32] hover:underline flex items-center gap-1"
            >
              Buku Kas <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-[#F0EAE1]">
            {data.recentTransactions.map((t) => {
              const isIn = t.type === "income";
              return (
                <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={cn(
                        "w-9 h-9 rounded-xl flex items-center justify-center shrink-0",
                        isIn
                          ? "bg-[#E9F4F0] text-[#265C4B]"
                          : "bg-[#FDEEEB] text-[#B54534]"
                      )}
                    >
                      {isIn ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#1E1916] truncate">
                        {t.category}
                      </div>
                      <div className="text-[11px] text-[#685F57] truncate">
                        {t.counterparty || t.description || "-"} • {formatDateID(t.date)}
                      </div>
                    </div>
                  </div>
                  <div
                    className={cn(
                      "font-mono tabular-nums text-xs sm:text-sm font-bold shrink-0",
                      isIn ? "text-[#265C4B]" : "text-[#B54534]"
                    )}
                  >
                    {isIn ? "+" : "-"}
                    {formatIDR(t.amount)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
