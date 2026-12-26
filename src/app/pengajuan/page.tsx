"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  Calendar,
  FileSpreadsheet,
  FolderKanban,
  Search,
  User,
} from "lucide-react";
import {
  cn,
  formatDateID,
  formatIDR,
  formatIDRCompact,
  PROJECT_STATUS_META,
} from "@/lib/format";
import type { ProjectRecord, ProjectStatus } from "@/types";

const STATUS_TABS: Array<{ key: string; label: string }> = [
  { key: "all", label: "Semua" },
  { key: "diajukan", label: "Diajukan" },
  { key: "negosiasi", label: "Negosiasi" },
  { key: "disetujui", label: "Deal" },
  { key: "produksi", label: "Produksi" },
  { key: "finishing", label: "Finishing" },
  { key: "instalasi", label: "Instalasi" },
  { key: "selesai", label: "Selesai" },
];

export default function PengajuanListPage() {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== "all") qs.set("status", statusFilter);
      if (search.trim()) qs.set("search", search.trim());
      const res = await fetch(`/api/projects?${qs.toString()}`);
      const data = await res.json();
      if (Array.isArray(data.projects)) setProjects(data.projects);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadProjects();
    }, 180);
    return () => clearTimeout(t);
  }, [loadProjects]);

  const handleQuickStatus = async (id: string, nextStatus: ProjectStatus) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === id ? { ...p, status: nextStatus } : p))
    );
    await fetch(`/api/projects/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
  };

  const totalNilai = projects.reduce((s, p) => s + p.total_contract, 0);
  const totalTerbayar = projects.reduce((s, p) => s + (p.total_paid ?? 0), 0);
  const totalPiutang = projects.reduce((s, p) => s + (p.remaining_receivable ?? 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1E1916]">
            Pengajuan & Perencanaan Proyek
          </h1>
          <p className="text-sm text-[#685F57] mt-1">
            Kelola penawaran custom furniture, pantau progres produksi, RAB vs realisasi, dan cetak penawaran PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/kalkulator"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#241D19] hover:bg-[#3A2F28] text-white text-xs sm:text-sm font-semibold transition"
          >
            <Calculator className="w-4 h-4 text-[#E8B78C]" />
            <span>Buat Pengajuan Baru</span>
          </Link>
          <a
            href="/api/export/excel?scope=projects"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#265C4B] hover:bg-[#1E4A3C] text-white text-xs sm:text-sm font-semibold transition"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Excel Proyek</span>
          </a>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white border border-[#E6DFD4] rounded-2xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#685F57]">
            Nilai Proyek Tampil ({projects.length})
          </div>
          <div className="font-mono tabular-nums text-lg sm:text-xl font-bold text-[#1E1916] mt-1">
            {formatIDR(totalNilai)}
          </div>
        </div>
        <div className="bg-white border border-[#E6DFD4] rounded-2xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#685F57]">
            Total Sudah Dibayar
          </div>
          <div className="font-mono tabular-nums text-lg sm:text-xl font-bold text-[#265C4B] mt-1">
            {formatIDR(totalTerbayar)}
          </div>
        </div>
        <div className="bg-white border border-[#E6DFD4] rounded-2xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#685F57]">
            Sisa Piutang / Tagihan
          </div>
          <div className="font-mono tabular-nums text-lg sm:text-xl font-bold text-[#B8731E] mt-1">
            {formatIDR(totalPiutang)}
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white border border-[#E6DFD4] rounded-2xl p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#8C8278] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode proyek, nama customer, judul mebel, atau alamat…"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-sm focus:outline-none focus:border-[#9A5B32]"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer",
                  active
                    ? "bg-[#9A5B32] text-white"
                    : "bg-[#F3EDE5] text-[#5E544C] hover:bg-[#E7DDD0]"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Project Cards */}
      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-36 bg-white/80 rounded-2xl border border-[#E6DFD4]" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="bg-white border border-[#E6DFD4] rounded-2xl p-12 text-center space-y-3">
          <FolderKanban className="w-10 h-10 text-[#C6B8A6] mx-auto" />
          <h3 className="text-base font-bold text-[#1E1916]">Belum ada proyek pada filter ini</h3>
          <p className="text-xs text-[#685F57] max-w-sm mx-auto">
            Mulai hitung ukuran custom furniture di Kalkulator & AI 3D untuk langsung membuat pengajuan penawaran baru.
          </p>
          <Link
            href="/kalkulator"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#9A5B32] text-white text-xs font-bold"
          >
            <Calculator className="w-4 h-4" />
            Buka Kalkulator Mebel
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {projects.map((p) => {
            const meta = PROJECT_STATUS_META[p.status] ?? PROJECT_STATUS_META.draft;
            const doneMilestones = p.milestones.filter((m) => m.done).length;
            const totalMilestones = Math.max(1, p.milestones.length);
            const paidPct =
              p.total_contract > 0
                ? Math.min(100, Math.round(((p.total_paid ?? 0) / p.total_contract) * 100))
                : 0;
            const rabPct =
              p.subtotal_cost > 0
                ? Math.round(((p.total_expense ?? 0) / p.subtotal_cost) * 100)
                : 0;

            return (
              <div
                key={p.id}
                className="bg-white border border-[#E6DFD4] hover:border-[#C9B9A6] rounded-2xl p-5 shadow-xs transition flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  {/* Top Meta Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#7D4724] bg-[#F7EDE5] px-2 py-0.5 rounded-md">
                        {p.code}
                      </span>
                      <span className="text-[11px] text-[#7A7168]">
                        {p.item_count ?? 0} item
                      </span>
                    </div>

                    <select
                      value={p.status}
                      onChange={(e) => handleQuickStatus(p.id, e.target.value as ProjectStatus)}
                      className={cn(
                        "text-[11px] font-bold px-2.5 py-1 rounded-full border cursor-pointer focus:outline-none",
                        meta.bg,
                        meta.color,
                        meta.border
                      )}
                    >
                      {(Object.keys(PROJECT_STATUS_META) as ProjectStatus[]).map((st) => (
                        <option key={st} value={st} className="bg-white text-[#1E1916]">
                          {PROJECT_STATUS_META[st].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Title & Customer */}
                  <div>
                    <Link
                      href={`/pengajuan/${p.id}`}
                      className="text-base font-bold text-[#1E1916] hover:text-[#9A5B32] transition block leading-snug"
                    >
                      {p.title}
                    </Link>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#685F57] mt-1.5">
                      <span className="flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-[#9A5B32]" />
                        {p.customer_name}
                      </span>
                      {p.target_date && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#9A5B32]" />
                          Target: {formatDateID(p.target_date)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Financial Grid */}
                  <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-[#FAF8F4] border border-[#EFE9E0] text-xs">
                    <div>
                      <div className="text-[10px] text-[#7A7168]">Kontrak</div>
                      <div className="font-mono tabular-nums font-bold text-[#1E1916]">
                        {formatIDRCompact(p.total_contract)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#7A7168]">Dibayar ({paidPct}%)</div>
                      <div className="font-mono tabular-nums font-bold text-[#265C4B]">
                        {formatIDRCompact(p.total_paid ?? 0)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#7A7168]">Biaya vs RAB</div>
                      <div
                        className={cn(
                          "font-mono tabular-nums font-bold",
                          rabPct > 100 ? "text-[#B54534]" : "text-[#1E1916]"
                        )}
                      >
                        {formatIDRCompact(p.total_expense ?? 0)} ({rabPct}%)
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Progress & Action */}
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#F0EAE1]">
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-[11px] text-[#685F57] mb-1">
                      <span>Progres Produksi</span>
                      <span className="font-mono font-semibold">
                        {doneMilestones}/{totalMilestones} tahap
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#EFEAE2] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#9A5B32]"
                        style={{
                          width: `${Math.round((doneMilestones / totalMilestones) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>

                  <Link
                    href={`/pengajuan/${p.id}`}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#241D19] hover:bg-[#3B3029] text-white text-xs font-semibold shrink-0 transition"
                  >
                    <span>Detail & RAB</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
