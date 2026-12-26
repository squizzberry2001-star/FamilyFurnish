"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderKanban,
  Loader2,
  Table2,
  Upload,
  Wallet,
} from "lucide-react";
import { formatIDR, todayISO } from "@/lib/format";
import type { ProjectRecord } from "@/types";

export default function ExcelHubPage() {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [summaryCount, setSummaryCount] = useState({ projects: 0, transactions: 0, net: 0 });

  // Import Excel state
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/projects").then((r) => r.json()),
      fetch("/api/dashboard").then((r) => r.json()),
    ]).then(([pRes, dRes]) => {
      if (Array.isArray(pRes.projects)) {
        setProjects(pRes.projects);
        if (pRes.projects.length > 0) setSelectedProjectId(pRes.projects[0].id);
      }
      if (dRes.kpis) {
        setSummaryCount({
          projects: dRes.kpis.totalProjects,
          transactions: dRes.recentTransactions?.length ?? 0,
          net: dRes.kpis.netCashflow,
        });
      }
    });
  }, []);

  const applyRangePreset = (days: number) => {
    const end = todayISO();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    const start = startDate.toISOString().slice(0, 10);
    setFromDate(start);
    setToDate(end);
  };

  const handleImportExcel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) return;
    setImporting(true);
    setImportMessage(null);
    try {
      const fd = new FormData();
      fd.append("file", importFile);
      const res = await fetch("/api/import/excel", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setImportMessage({ ok: false, text: data.error || "Gagal mengimpor file Excel." });
      } else {
        setImportMessage({
          ok: true,
          text: `Berhasil mengimpor ${data.imported} transaksi keuangan dari Excel ke database!`,
        });
        setImportFile(null);
      }
    } catch {
      setImportMessage({ ok: false, text: "Terjadi kesalahan jaringan saat mengunggah Excel." });
    } finally {
      setImporting(false);
    }
  };

  const financeUrl = () => {
    const qs = new URLSearchParams({ scope: "finance" });
    if (fromDate) qs.set("from", fromDate);
    if (toDate) qs.set("to", toDate);
    return `/api/export/excel?${qs.toString()}`;
  };

  const allUrl = () => {
    const qs = new URLSearchParams({ scope: "all" });
    if (fromDate) qs.set("from", fromDate);
    if (toDate) qs.set("to", toDate);
    return `/api/export/excel?${qs.toString()}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E9F4F0] text-[#265C4B] text-[11px] font-bold mb-2">
          <FileSpreadsheet className="w-3.5 h-3.5" />
          Integrasi Excel Multi-Sheet (.xlsx)
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1E1916]">
          Pusat Tarik & Import Data Excel
        </h1>
        <p className="text-sm text-[#685F57] mt-1">
          Tarik laporan keuangan, RAB mebel custom, rincian material, dan rekap proyek langsung dari database Cloudflare D1 ke format Excel rapi dengan rumus otomatis.
        </p>
      </div>

      {/* Period Filter Card */}
      <div className="bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#1E1916]">Filter Periode Penarikan Data</h2>
            <p className="text-xs text-[#685F57]">
              Kosongkan tanggal untuk menarik seluruh data sepanjang waktu ({summaryCount.projects} proyek • Saldo bersih {formatIDR(summaryCount.net)})
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setFromDate("");
                setToDate("");
              }}
              className="px-2.5 py-1 rounded-lg bg-[#F3EDE5] hover:bg-[#E7DDD0] text-xs font-semibold cursor-pointer"
            >
              Semua Waktu
            </button>
            <button
              type="button"
              onClick={() => applyRangePreset(30)}
              className="px-2.5 py-1 rounded-lg bg-[#F3EDE5] hover:bg-[#E7DDD0] text-xs font-semibold cursor-pointer"
            >
              30 Hari Terakhir
            </button>
            <button
              type="button"
              onClick={() => applyRangePreset(90)}
              className="px-2.5 py-1 rounded-lg bg-[#F3EDE5] hover:bg-[#E7DDD0] text-xs font-semibold cursor-pointer"
            >
              3 Bulan
            </button>
            <button
              type="button"
              onClick={() => applyRangePreset(365)}
              className="px-2.5 py-1 rounded-lg bg-[#F3EDE5] hover:bg-[#E7DDD0] text-xs font-semibold cursor-pointer"
            >
              1 Tahun
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
          <div>
            <label className="block text-[11px] font-semibold text-[#685F57] mb-1">Dari Tanggal</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#685F57] mb-1">Sampai Tanggal</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-xs"
            />
          </div>
        </div>
      </div>

      {/* 4 Export Report Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Card 1: Full 5-Sheet Master Report */}
        <div className="bg-[#241D19] text-white rounded-2xl p-5 shadow-md flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-[#9A5B32] text-white flex items-center justify-center">
              <Table2 className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold">Laporan Lengkap All-in-One (5 Sheet)</h3>
            <p className="text-xs text-[#CFC3B7] leading-relaxed">
              Paket terlengkap untuk pembukuan & arsip bulanan:
            </p>
            <ul className="text-xs text-[#E5DAD0] space-y-1 list-disc list-inside">
              <li>Sheet 1: Ringkasan KPI & Rekap Bulanan (rumus SUM aktif)</li>
              <li>Sheet 2: Buku Kas Transaksi Pemasukan & Pengeluaran</li>
              <li>Sheet 3: Daftar Pengajuan, Status, Piutang & Laba Proyek</li>
              <li>Sheet 4: Detail Item Mebel, Dimensi, Lembar Multipleks & RAB</li>
              <li>Sheet 5: Master Katalog Harga Bahan Baku & Jasa</li>
            </ul>
          </div>
          <a
            href={allUrl()}
            className="w-full py-3 px-4 rounded-xl bg-[#265C4B] hover:bg-[#1F4E3F] text-white text-xs font-bold flex items-center justify-center gap-2 transition"
          >
            <Download className="w-4 h-4" />
            <span>Tarik Laporan Lengkap (.xlsx)</span>
          </a>
        </div>

        {/* Card 2: Finance Ledger Only */}
        <div className="bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-[#E9F4F0] text-[#265C4B] flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#1E1916]">
              Laporan Buku Kas & Arus Kas (2 Sheet)
            </h3>
            <p className="text-xs text-[#685F57] leading-relaxed">
              Fokus pada data keuangan: Ringkasan KPI Bulanan + Buku Kas lengkap dengan format
              Rupiah, filter otomatis (AutoFilter), kolom Pemasukan/Pengeluaran terpisah, dan saldo akhir.
            </p>
          </div>
          <a
            href={financeUrl()}
            className="w-full py-3 px-4 rounded-xl bg-[#241D19] hover:bg-[#3A2F28] text-white text-xs font-bold flex items-center justify-center gap-2 transition"
          >
            <Download className="w-4 h-4 text-[#E8B78C]" />
            <span>Tarik Buku Kas Excel (.xlsx)</span>
          </a>
        </div>

        {/* Card 3: Projects & RAB */}
        <div className="bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-[#F7EDE5] text-[#9A5B32] flex items-center justify-center">
              <FolderKanban className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-[#1E1916]">
              Laporan Pengajuan, Proyek & Detail RAB
            </h3>
            <p className="text-xs text-[#685F57] leading-relaxed">
              Memuat seluruh daftar penawaran, status produksi, perbandingan Nilai Kontrak vs
              Estimasi HPP vs Biaya Aktual, serta kebutuhan lembar multipleks & HPL per item.
            </p>
          </div>
          <a
            href="/api/export/excel?scope=projects"
            className="w-full py-3 px-4 rounded-xl bg-[#9A5B32] hover:bg-[#824B27] text-white text-xs font-bold flex items-center justify-center gap-2 transition"
          >
            <Download className="w-4 h-4" />
            <span>Tarik Data Proyek & RAB (.xlsx)</span>
          </a>
        </div>

        {/* Card 4: Single Project RAB + Finance */}
        <div className="bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-[#FEF5E7] text-[#B8731E] flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#1E1916]">
                Tarik Excel Khusus Per Proyek
              </h3>
              <p className="text-xs text-[#685F57] mt-1">
                Pilih salah satu proyek untuk mengunduh rincian RAB, spesifikasi dimensi, dan riwayat pembayaran proyek tersebut saja.
              </p>
            </div>
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-xs font-medium"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.title} ({p.customer_name})
                </option>
              ))}
            </select>
          </div>
          <a
            href={
              selectedProjectId
                ? `/api/export/excel?scope=project&projectId=${selectedProjectId}`
                : "#"
            }
            className="w-full py-3 px-4 rounded-xl border border-[#241D19] text-[#241D19] hover:bg-[#241D19] hover:text-white text-xs font-bold flex items-center justify-center gap-2 transition"
          >
            <Download className="w-4 h-4" />
            <span>Unduh Excel Proyek Terpilih (.xlsx)</span>
          </a>
        </div>
      </div>

      {/* Import from Excel Section */}
      <div className="bg-white border border-[#E6DFD4] rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#1E1916] flex items-center gap-2">
              <Upload className="w-4 h-4 text-[#9A5B32]" />
              Import Data Transaksi dari Excel (.xlsx)
            </h2>
            <p className="text-xs text-[#685F57] mt-0.5">
              Punya catatan keuangan lama di Excel? Unduh template resmi, isi datanya, lalu unggah untuk langsung masuk ke database Cloudflare D1.
            </p>
          </div>
          <a
            href="/api/export/excel?scope=template"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F3EDE5] hover:bg-[#E7DDD0] text-[#1E1916] text-xs font-bold shrink-0 transition"
          >
            <Download className="w-3.5 h-3.5 text-[#9A5B32]" />
            <span>Unduh Template Excel</span>
          </a>
        </div>

        <form onSubmit={handleImportExcel} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <input
            type="file"
            accept=".xlsx"
            onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
            className="flex-1 text-xs file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-[#241D19] file:text-white file:font-semibold file:cursor-pointer border border-[#DDD4C7] rounded-xl p-1.5 bg-[#FAF9F7]"
          />
          <button
            type="submit"
            disabled={!importFile || importing}
            className="px-5 py-2.5 rounded-xl bg-[#265C4B] hover:bg-[#1E4A3C] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition"
          >
            {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            <span>{importing ? "Mengimpor…" : "Import ke Database"}</span>
          </button>
        </form>

        {importMessage && (
          <div
            className={`px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
              importMessage.ok
                ? "bg-[#E9F4F0] border-[#B8DEC9] text-[#1F4A3B]"
                : "bg-rose-50 border-rose-200 text-rose-800"
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{importMessage.text}</span>
          </div>
        )}
      </div>
    </div>
  );
}
