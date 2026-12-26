"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  FileSpreadsheet,
  Layers,
  MapPin,
  Phone,
  Plus,
  Printer,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  cn,
  EXPENSE_CATEGORIES,
  formatDateID,
  formatIDR,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  PROJECT_STATUS_META,
  todayISO,
} from "@/lib/format";
import type {
  ProjectMilestone,
  ProjectRecord,
  ProjectStatus,
  TransactionRecord,
  WorkshopSettings,
} from "@/types";

export default function ProjectDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [project, setProject] = useState<ProjectRecord | null>(null);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [settings, setSettings] = useState<WorkshopSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedWa, setCopiedWa] = useState(false);

  // Quick Transaction Modal
  const [trxModal, setTrxModal] = useState<null | "income" | "expense">(null);
  const [trxAmount, setTrxAmount] = useState("");
  const [trxCategory, setTrxCategory] = useState("");
  const [trxMethod, setTrxMethod] = useState("Transfer BCA");
  const [trxDate, setTrxDate] = useState(todayISO());
  const [trxCounterparty, setTrxCounterparty] = useState("");
  const [trxDesc, setTrxDesc] = useState("");
  const [trxRef, setTrxRef] = useState("");
  const [submittingTrx, setSubmittingTrx] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!params?.id) return;
    setLoading(true);
    try {
      const [pRes, sRes] = await Promise.all([
        fetch(`/api/projects/${params.id}`).then((r) => r.json()),
        fetch("/api/settings").then((r) => r.json()),
      ]);
      if (pRes.project) setProject(pRes.project);
      if (Array.isArray(pRes.transactions)) setTransactions(pRes.transactions);
      if (sRes.settings) setSettings(sRes.settings);
    } finally {
      setLoading(false);
    }
  }, [params?.id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleStatusChange = async (nextStatus: ProjectStatus) => {
    if (!project) return;
    setProject({ ...project, status: nextStatus });
    await fetch(`/api/projects/${project.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
  };

  const handleToggleMilestone = async (key: string) => {
    if (!project) return;
    const nextMilestones: ProjectMilestone[] = project.milestones.map((m) =>
      m.key === key
        ? { ...m, done: !m.done, date: !m.done ? todayISO() : "" }
        : m
    );
    setProject({ ...project, milestones: nextMilestones });
    await fetch(`/api/projects/${project.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ milestones: nextMilestones }),
    });
  };

  const openQuickTrx = (type: "income" | "expense", presetAmount?: number, presetCat?: string) => {
    if (!project) return;
    setTrxModal(type);
    setTrxCategory(presetCat || (type === "income" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]));
    setTrxAmount(presetAmount ? String(Math.round(presetAmount)) : "");
    setTrxCounterparty(type === "income" ? project.customer_name : "");
    setTrxDesc(
      type === "income"
        ? `${presetCat || "Pembayaran"} ${project.code} — ${project.title}`
        : `Biaya produksi ${project.code}`
    );
    setTrxDate(todayISO());
    setTrxRef("");
  };

  const handleSaveQuickTrx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !trxModal) return;
    setSubmittingTrx(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: project.id,
          date: trxDate,
          type: trxModal,
          category: trxCategory,
          payment_method: trxMethod,
          amount: Number(trxAmount),
          status: "lunas",
          counterparty: trxCounterparty,
          description: trxDesc,
          reference_no: trxRef,
        }),
      });
      if (res.ok) {
        setTrxModal(null);
        await loadDetail();
      }
    } finally {
      setSubmittingTrx(false);
    }
  };

  const handleDeleteProject = async () => {
    if (!project) return;
    if (!window.confirm(`Hapus pengajuan ${project.code} (${project.title})? Transaksi keuangan tetap aman di buku kas.`)) {
      return;
    }
    await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
    router.push("/pengajuan");
  };

  const handleCopyWhatsApp = () => {
    if (!project) return;
    const biz = settings?.business_name || "FamilyFurnish Studio";
    const lines = [
      `*PENAWARAN MEBEL CUSTOM — ${biz.toUpperCase()}*`,
      `No. Dokumen: ${project.code}`,
      `Kepada Yth: ${project.customer_name}`,
      `Proyek: ${project.title}`,
      `─────────────────────`,
      ...(project.items ?? []).map(
        (it, idx) =>
          `${idx + 1}. *${it.name}* (${it.quantity} unit)\n` +
          `   • Ukuran: ${it.length_cm} × ${it.height_cm} × ${it.depth_cm} cm\n` +
          `   • Material: ${it.material_name} | ${it.finishing_name} (${it.color_tone})\n` +
          `   • Harga: *${formatIDR(it.total_sell)}*`
      ),
      `─────────────────────`,
      project.discount_amount > 0 ? `Diskon: -${formatIDR(project.discount_amount)}` : "",
      `*TOTAL KONTRAK: ${formatIDR(project.total_contract)}*`,
      `DP (${project.dp_percent}%): ${formatIDR((project.total_contract * project.dp_percent) / 100)}`,
      `Termin 2 (${project.termin2_percent}%): ${formatIDR((project.total_contract * project.termin2_percent) / 100)}`,
      `Pelunasan (${project.pelunasan_percent}%): ${formatIDR((project.total_contract * project.pelunasan_percent) / 100)}`,
      settings?.bank_name
        ? `\nPembayaran Transfer: ${settings.bank_name} ${settings.bank_account_no} a.n. ${settings.bank_account_holder}`
        : "",
    ].filter(Boolean);
    navigator.clipboard.writeText(lines.join("\n"));
    setCopiedWa(true);
    setTimeout(() => setCopiedWa(false), 2400);
  };

  if (loading) {
    return <div className="h-96 bg-white/80 rounded-2xl animate-pulse border border-[#E6DFD4]" />;
  }

  if (!project) {
    return (
      <div className="bg-white border border-[#E6DFD4] rounded-2xl p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-[#1E1916]">Proyek tidak ditemukan.</p>
        <Link href="/pengajuan" className="text-xs text-[#9A5B32] font-bold underline">
          ← Kembali ke Daftar Pengajuan
        </Link>
      </div>
    );
  }

  const dpAmount = Math.round((project.total_contract * project.dp_percent) / 100);
  const termin2Amount = Math.round((project.total_contract * project.termin2_percent) / 100);
  const pelunasanAmount = Math.max(0, project.total_contract - dpAmount - termin2Amount);
  const rabUsagePct =
    project.subtotal_cost > 0
      ? Math.round(((project.total_expense ?? 0) / project.subtotal_cost) * 100)
      : 0;
  const totalSheets = (project.items ?? []).reduce((s, i) => s + i.sheets_estimate, 0);
  const totalHpl = (project.items ?? []).reduce((s, i) => s + i.hpl_sheets_estimate, 0);

  return (
    <div className="space-y-6">
      {/* ================================================================= */}
      {/* INTERACTIVE SCREEN VIEW (Hidden when printing A4 quotation)       */}
      {/* ================================================================= */}
      <div className="no-print space-y-6">
        {/* Top Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <Link
              href="/pengajuan"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#685F57] hover:text-[#1E1916] mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Pengajuan & Proyek
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-xs font-bold text-[#7D4724] bg-[#F7EDE5] px-2.5 py-1 rounded-lg">
                {project.code}
              </span>
              <h1 className="font-serif text-xl sm:text-2xl font-semibold text-[#1E1916]">
                {project.title}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#685F57] mt-1.5">
              <span className="font-semibold text-[#1E1916]">{project.customer_name}</span>
              {project.customer_phone && (
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-[#9A5B32]" />
                  {project.customer_phone}
                </span>
              )}
              {project.customer_address && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#9A5B32]" />
                  {project.customer_address}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={project.status}
              onChange={(e) => handleStatusChange(e.target.value as ProjectStatus)}
              className="px-3 py-2 rounded-xl border border-[#DDD4C7] bg-white text-xs font-bold text-[#1E1916] cursor-pointer"
            >
              {(Object.keys(PROJECT_STATUS_META) as ProjectStatus[]).map((st) => (
                <option key={st} value={st}>
                  Status: {PROJECT_STATUS_META[st].label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#DDD4C7] text-xs font-semibold cursor-pointer"
            >
              {copiedWa ? <Check className="w-3.5 h-3.5 text-[#265C4B]" /> : <Copy className="w-3.5 h-3.5 text-[#9A5B32]" />}
              <span>{copiedWa ? "Tersalin!" : "Salin WA"}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#241D19] hover:bg-[#3A2F28] text-white text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[#E8B78C]" />
              <span>Cetak / PDF Penawaran</span>
            </button>

            <a
              href={`/api/export/excel?scope=project&projectId=${project.id}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#265C4B] hover:bg-[#1E4A3C] text-white text-xs font-semibold"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Excel RAB</span>
            </a>

            <button
              type="button"
              onClick={handleDeleteProject}
              title="Hapus Proyek"
              className="p-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 4 Financial Health Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E6DFD4] rounded-2xl p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#685F57]">
              Nilai Kontrak Final
            </div>
            <div className="font-mono tabular-nums text-xl font-bold text-[#1E1916] mt-1">
              {formatIDR(project.total_contract)}
            </div>
            <div className="text-[11px] text-[#7A7168] mt-1">
              Est. Laba RAB: {formatIDR(project.estimated_profit ?? 0)}
            </div>
          </div>

          <div className="bg-white border border-[#E6DFD4] rounded-2xl p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#685F57]">
              Pembayaran Diterima
            </div>
            <div className="font-mono tabular-nums text-xl font-bold text-[#265C4B] mt-1">
              {formatIDR(project.total_paid ?? 0)}
            </div>
            <div className="text-[11px] text-[#B8731E] font-semibold mt-1">
              Sisa Piutang: {formatIDR(project.remaining_receivable ?? 0)}
            </div>
          </div>

          <div className="bg-white border border-[#E6DFD4] rounded-2xl p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#685F57]">
              Realisasi Biaya vs RAB
            </div>
            <div className="font-mono tabular-nums text-xl font-bold text-[#1E1916] mt-1">
              {formatIDR(project.total_expense ?? 0)}
            </div>
            <div className="text-[11px] text-[#685F57] mt-1 flex items-center justify-between">
              <span>RAB: {formatIDR(project.subtotal_cost)}</span>
              <span
                className={cn(
                  "font-bold font-mono",
                  rabUsagePct > 100 ? "text-rose-600" : "text-[#265C4B]"
                )}
              >
                {rabUsagePct}% terpakai
              </span>
            </div>
          </div>

          <div className="bg-[#241D19] text-white rounded-2xl p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#C7B9AC]">
              Arus Kas Bersih Proyek
            </div>
            <div className="font-mono tabular-nums text-xl font-bold text-emerald-300 mt-1">
              {formatIDR(project.actual_profit ?? 0)}
            </div>
            <div className="text-[11px] text-[#D4C7BA] mt-1 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#E8B78C]" />
              Est. {totalSheets.toFixed(1)} lbr Multipleks • {totalHpl.toFixed(1)} lbr HPL
            </div>
          </div>
        </div>

        {/* Production Milestones & Quick Payment Schedule */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Milestones */}
          <div className="lg:col-span-7 bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-[#1E1916]">
                  Checklist Perencanaan & Produksi
                </h2>
                <p className="text-xs text-[#685F57]">
                  Klik tahapan untuk menandai selesai secara real-time
                </p>
              </div>
              {project.target_date && (
                <span className="text-xs font-mono font-semibold text-[#9A5B32] bg-[#F7EDE5] px-2.5 py-1 rounded-lg">
                  Target: {formatDateID(project.target_date)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {project.milestones.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => handleToggleMilestone(m.key)}
                  className={cn(
                    "p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition cursor-pointer",
                    m.done
                      ? "bg-[#EFF7F3] border-[#B8DEC9] text-[#1F4A3B]"
                      : "bg-[#FAF8F4] border-[#ECE4D8] text-[#5E544C] hover:border-[#C9B9A6]"
                  )}
                >
                  <span className="flex items-center gap-2.5 text-xs font-semibold">
                    {m.done ? (
                      <CheckCircle2 className="w-4 h-4 text-[#265C4B] shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-[#B5A89A] shrink-0" />
                    )}
                    <span>{m.label}</span>
                  </span>
                  {m.date && (
                    <span className="text-[10px] font-mono opacity-80 shrink-0">
                      {formatDateID(m.date)}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Payment Terms Quick Logger */}
          <div className="lg:col-span-5 bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#1E1916]">
                Jadwal Termin & Catat Kas Cepat
              </h2>
            </div>

            <div className="space-y-2">
              {[
                { label: `DP (${project.dp_percent}%)`, cat: "DP Proyek", amt: dpAmount },
                { label: `Termin 2 (${project.termin2_percent}%)`, cat: "Termin Pembayaran", amt: termin2Amount },
                { label: `Pelunasan (${project.pelunasan_percent}%)`, cat: "Pelunasan Proyek", amt: pelunasanAmount },
              ].map((term) => (
                <div
                  key={term.label}
                  className="p-2.5 rounded-xl bg-[#FAF8F4] border border-[#ECE4D8] flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-semibold text-[#1E1916]">{term.label}</div>
                    <div className="font-mono text-xs font-bold text-[#265C4B]">
                      {formatIDR(term.amt)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openQuickTrx("income", term.amt, term.cat)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#E9F4F0] hover:bg-[#D4ECE3] text-[#1F4A3B] text-[11px] font-bold cursor-pointer transition"
                  >
                    + Terima Kas
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => openQuickTrx("expense")}
              className="w-full py-2.5 px-3 rounded-xl border border-[#E4C2B9] bg-[#FDF5F3] hover:bg-[#FBEAE5] text-[#A23B2B] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Catat Belanja Bahan / Upah Tukang Proyek Ini</span>
            </button>
          </div>
        </div>

        {/* Attached AI 3D Renders */}
        {project.renders && project.renders.length > 0 && (
          <div className="bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-[#1E1916] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#9A5B32]" />
              Visualisasi 3D Lampiran Proyek ({project.renders.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {project.renders.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl overflow-hidden border border-[#E6DFD4] bg-[#FAF8F4]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={r.image_data}
                    alt={r.title}
                    className="w-full h-48 object-cover"
                  />
                  <div className="p-3">
                    <div className="text-xs font-bold text-[#1E1916] truncate">{r.title}</div>
                    <div className="text-[11px] text-[#685F57] font-mono mt-0.5">
                      {r.dimensions_label} • {r.style}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Itemized RAB Table */}
        <div className="bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs space-y-4">
          <h2 className="text-sm font-bold text-[#1E1916]">
            Rincian Item Mebel Custom & RAB ({project.items?.length ?? 0} Item)
          </h2>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-[#E6DFD4] text-[11px] font-bold uppercase tracking-wider text-[#685F57]">
                  <th className="py-2.5 pr-3">Item & Spesifikasi</th>
                  <th className="py-2.5 px-3">Dimensi (cm)</th>
                  <th className="py-2.5 px-3">Bahan & Finishing</th>
                  <th className="py-2.5 px-3 text-right">Est. Bahan</th>
                  <th className="py-2.5 px-3 text-right">Total HPP</th>
                  <th className="py-2.5 pl-3 text-right">Total Jual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE1] text-xs">
                {(project.items ?? []).map((it) => (
                  <tr key={it.id}>
                    <td className="py-3 pr-3">
                      <div className="font-bold text-[#1E1916]">
                        {it.name} <span className="text-[#9A5B32]">({it.quantity}×)</span>
                      </div>
                      <div className="text-[11px] text-[#685F57] mt-0.5">
                        Pintu {it.specs.doors} • Laci {it.specs.drawers} • Ambalan {it.specs.shelves}
                        {it.specs.includeLed ? " • LED 3000K" : ""}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-[#1E1916]">
                      {it.length_cm}×{it.height_cm}×{it.depth_cm}
                      <div className="text-[10px] text-[#7A7168]">Vol: {it.volume_metric}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-[#1E1916]">{it.material_name}</div>
                      <div className="text-[11px] text-[#685F57]">
                        {it.finishing_name} • {it.color_tone}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#5E544C]">
                      <div>{it.sheets_estimate} lbr Ply</div>
                      <div className="text-[10px]">{it.hpl_sheets_estimate} lbr HPL</div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-[#685F57]">
                      {formatIDR(it.total_cost)}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono tabular-nums font-bold text-[#1E1916]">
                      {formatIDR(it.total_sell)}
                      <div className="text-[10px] text-[#265C4B] font-semibold">
                        Margin {it.margin_percent}%
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Project Linked Financial Transactions */}
        <div className="bg-white border border-[#E6DFD4] rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#1E1916]">
              Riwayat Keuangan Proyek ({transactions.length} Transaksi)
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openQuickTrx("income")}
                className="px-3 py-1.5 rounded-xl bg-[#265C4B] text-white text-xs font-semibold cursor-pointer"
              >
                + Pemasukan
              </button>
              <button
                type="button"
                onClick={() => openQuickTrx("expense")}
                className="px-3 py-1.5 rounded-xl bg-[#B54534] text-white text-xs font-semibold cursor-pointer"
              >
                + Pengeluaran
              </button>
            </div>
          </div>

          {transactions.length === 0 ? (
            <p className="text-xs text-[#7A7168] py-4 text-center">
              Belum ada mutasi kas untuk proyek ini. Catat DP atau belanja bahan dari tombol di atas.
            </p>
          ) : (
            <div className="divide-y divide-[#F0EAE1]">
              {transactions.map((t) => {
                const isIn = t.type === "income";
                return (
                  <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={cn(
                          "w-8 h-8 rounded-xl flex items-center justify-center shrink-0",
                          isIn ? "bg-[#E9F4F0] text-[#265C4B]" : "bg-[#FDEEEB] text-[#B54534]"
                        )}
                      >
                        {isIn ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#1E1916]">
                          {t.category}{" "}
                          <span className="font-mono text-[10px] font-normal text-[#8C8278]">
                            ({t.code})
                          </span>
                        </div>
                        <div className="text-[11px] text-[#685F57] truncate">
                          {formatDateID(t.date)} • {t.payment_method} • {t.description || t.counterparty}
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
          )}
        </div>
      </div>

      {/* ================================================================= */}
      {/* PRINT-READY LUXURY A4 QUOTATION DOCUMENT (Visible on Print)       */}
      {/* ================================================================= */}
      <div className="hidden print-only print-container bg-white text-[#1E1916] space-y-6">
        <div className="flex items-start justify-between border-b-2 border-[#241D19] pb-4">
          <div>
            <h1 className="font-serif text-2xl font-bold text-[#241D19]">
              {settings?.business_name || "FamilyFurnish Studio"}
            </h1>
            <p className="text-xs text-[#685F57]">{settings?.tagline}</p>
            <p className="text-xs text-[#5E544C] mt-1">
              {settings?.address} • Telp/WA: {settings?.phone}
            </p>
          </div>
          <div className="text-right">
            <div className="text-xs font-bold uppercase tracking-widest text-[#9A5B32]">
              PENAWARAN HARGA / QUOTATION
            </div>
            <div className="font-mono text-base font-bold">{project.code}</div>
            <div className="text-xs text-[#685F57]">
              Tanggal: {formatDateID(project.proposal_date)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 text-xs">
          <div>
            <div className="font-bold uppercase text-[10px] text-[#7A7168] mb-1">
              Kepada Yth.
            </div>
            <div className="font-bold text-sm">{project.customer_name}</div>
            <div>{project.customer_phone}</div>
            <div>{project.customer_address}</div>
          </div>
          <div className="text-right">
            <div className="font-bold uppercase text-[10px] text-[#7A7168] mb-1">
              Proyek Mebel Custom
            </div>
            <div className="font-bold text-sm">{project.title}</div>
            {project.target_date && <div>Estimasi Selesai: {formatDateID(project.target_date)}</div>}
          </div>
        </div>

        {project.renders && project.renders.length > 0 && (
          <div className="border border-[#DDD4C7] rounded-xl overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={project.renders[0].image_data}
              alt="Visual 3D Penawaran"
              className="w-full max-h-64 object-cover"
            />
            <div className="px-3 py-1.5 bg-[#F7F5F0] text-[10px] text-[#5E544C]">
              Visualisasi Konsep 3D — {project.renders[0].title} ({project.renders[0].dimensions_label})
            </div>
          </div>
        )}

        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#241D19] text-white">
              <th className="p-2.5">No</th>
              <th className="p-2.5">Deskripsi Furniture Custom</th>
              <th className="p-2.5">Dimensi (cm)</th>
              <th className="p-2.5 text-center">Qty</th>
              <th className="p-2.5 text-right">Total Harga</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E6DFD4]">
            {(project.items ?? []).map((it, idx) => (
              <tr key={it.id}>
                <td className="p-2.5">{idx + 1}</td>
                <td className="p-2.5">
                  <div className="font-bold">{it.name}</div>
                  <div className="text-[10px] text-[#5E544C]">
                    Material: {it.material_name} | Finishing: {it.finishing_name} ({it.color_tone})
                  </div>
                </td>
                <td className="p-2.5 font-mono">
                  {it.length_cm}×{it.height_cm}×{it.depth_cm}
                </td>
                <td className="p-2.5 text-center font-mono">{it.quantity}</td>
                <td className="p-2.5 text-right font-mono font-bold">
                  {formatIDR(it.total_sell)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end">
          <div className="w-72 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-mono">{formatIDR(project.subtotal_sell)}</span>
            </div>
            {project.discount_amount > 0 && (
              <div className="flex justify-between text-emerald-800">
                <span>Diskon Khusus</span>
                <span className="font-mono">-{formatIDR(project.discount_amount)}</span>
              </div>
            )}
            {project.tax_percent > 0 && (
              <div className="flex justify-between">
                <span>PPN ({project.tax_percent}%)</span>
                <span className="font-mono">
                  {formatIDR(((project.subtotal_sell - project.discount_amount) * project.tax_percent) / 100)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t-2 border-[#241D19] pt-2 text-sm font-bold">
              <span>TOTAL PENAWARAN</span>
              <span className="font-mono">{formatIDR(project.total_contract)}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 pt-4 border-t border-[#E6DFD4] text-[11px]">
          <div className="space-y-1">
            <div className="font-bold uppercase text-[#241D19]">Skema Pembayaran & Rekening</div>
            <div>DP {project.dp_percent}%: {formatIDR(dpAmount)}</div>
            <div>Termin 2 ({project.termin2_percent}%): {formatIDR(termin2Amount)}</div>
            <div>Pelunasan ({project.pelunasan_percent}%): {formatIDR(pelunasanAmount)}</div>
            <div className="pt-1 font-semibold">
              Transfer: {settings?.bank_name} {settings?.bank_account_no} a.n. {settings?.bank_account_holder}
            </div>
          </div>
          <div className="space-y-1 whitespace-pre-line text-[#5E544C]">
            <div className="font-bold uppercase text-[#241D19]">Syarat & Ketentuan</div>
            <div>{settings?.quotation_notes}</div>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* QUICK TRANSACTION MODAL                                           */}
      {/* ================================================================= */}
      {trxModal && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl border border-[#E6DFD4] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#FAF8F4] border-b border-[#E6DFD4] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1E1916]">
                {trxModal === "income"
                  ? "Catat Pembayaran Customer (Pemasukan)"
                  : "Catat Biaya Produksi Proyek (Pengeluaran)"}
              </h3>
              <button
                type="button"
                onClick={() => setTrxModal(null)}
                className="p-1 rounded-lg hover:bg-[#EFE9E0] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveQuickTrx} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#685F57] mb-1">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={trxDate}
                    onChange={(e) => setTrxDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#685F57] mb-1">Metode</label>
                  <select
                    value={trxMethod}
                    onChange={(e) => setTrxMethod(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#685F57] mb-1">Kategori</label>
                <select
                  value={trxCategory}
                  onChange={(e) => setTrxCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
                >
                  {(trxModal === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#685F57] mb-1">Nominal (Rp) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={trxAmount}
                  onChange={(e) => setTrxAmount(e.target.value)}
                  placeholder="Contoh: 5000000"
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DDD4C7] font-mono font-bold text-sm"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#685F57] mb-1">
                  {trxModal === "income" ? "Nama Pembayar" : "Supplier / Tukang"}
                </label>
                <input
                  type="text"
                  value={trxCounterparty}
                  onChange={(e) => setTrxCounterparty(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#685F57] mb-1">Keterangan</label>
                <input
                  type="text"
                  value={trxDesc}
                  onChange={(e) => setTrxDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#685F57] mb-1">No. Bukti / Nota (Opsional)</label>
                <input
                  type="text"
                  value={trxRef}
                  onChange={(e) => setTrxRef(e.target.value)}
                  placeholder="BCA-xxxx / INV-xxxx"
                  className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTrxModal(null)}
                  className="px-4 py-2 rounded-xl border border-[#DDD4C7] font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingTrx}
                  className={cn(
                    "px-4 py-2 rounded-xl text-white font-bold cursor-pointer disabled:opacity-60",
                    trxModal === "income" ? "bg-[#265C4B]" : "bg-[#B54534]"
                  )}
                >
                  {submittingTrx ? "Menyimpan…" : "Simpan Transaksi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
