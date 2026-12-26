"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  FileSpreadsheet,
  Plus,
  Search,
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
  todayISO,
} from "@/lib/format";
import type { ProjectRecord, TransactionRecord } from "@/types";

export default function KeuanganPage() {
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [typeFilter, setTypeFilter] = useState("all");
  const [projectFilter, setProjectFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [search, setSearch] = useState("");

  // Add modal
  const [modalOpen, setModalOpen] = useState(false);
  const [trxType, setTrxType] = useState<"income" | "expense">("income");
  const [projectId, setProjectId] = useState("");
  const [date, setDate] = useState(todayISO());
  const [category, setCategory] = useState(INCOME_CATEGORIES[0]);
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);
  const [amount, setAmount] = useState("");
  const [counterparty, setCounterparty] = useState("");
  const [description, setDescription] = useState("");
  const [referenceNo, setReferenceNo] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (typeFilter !== "all") qs.set("type", typeFilter);
      if (projectFilter !== "all") qs.set("project_id", projectFilter);
      if (fromDate) qs.set("from", fromDate);
      if (toDate) qs.set("to", toDate);
      if (search.trim()) qs.set("search", search.trim());

      const [tRes, pRes] = await Promise.all([
        fetch(`/api/transactions?${qs.toString()}`).then((r) => r.json()),
        fetch("/api/projects").then((r) => r.json()),
      ]);
      if (Array.isArray(tRes.transactions)) setTransactions(tRes.transactions);
      if (Array.isArray(pRes.projects)) setProjects(pRes.projects);
    } finally {
      setLoading(false);
    }
  }, [typeFilter, projectFilter, fromDate, toDate, search]);

  useEffect(() => {
    const t = setTimeout(() => {
      loadData();
    }, 180);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleOpenModal = (defaultType: "income" | "expense") => {
    setTrxType(defaultType);
    setCategory(defaultType === "income" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
    setDate(todayISO());
    setAmount("");
    setCounterparty("");
    setDescription("");
    setReferenceNo("");
    setProjectId("");
    setModalOpen(true);
  };

  const handleProjectSelectInModal = (pid: string) => {
    setProjectId(pid);
    const p = projects.find((x) => x.id === pid);
    if (p && trxType === "income" && !counterparty) {
      setCounterparty(p.customer_name);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: projectId || null,
          date,
          type: trxType,
          category,
          payment_method: paymentMethod,
          amount: Number(amount),
          status: "lunas",
          counterparty,
          description,
          reference_no: referenceNo,
        }),
      });
      if (res.ok) {
        setModalOpen(false);
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, code: string) => {
    if (!window.confirm(`Hapus transaksi ${code}?`)) return;
    await fetch(`/api/transactions/${id}`, { method: "DELETE" });
    await loadData();
  };

  const totalIn = transactions
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + t.amount, 0);
  const totalOut = transactions
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + t.amount, 0);
  const net = totalIn - totalOut;

  const excelQuery = new URLSearchParams({ scope: "finance" });
  if (fromDate) excelQuery.set("from", fromDate);
  if (toDate) excelQuery.set("to", toDate);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1E1916]">
            Manajemen Keuangan & Buku Kas
          </h1>
          <p className="text-sm text-[#685F57] mt-1">
            Catat seluruh pemasukan (DP, termin, pelunasan) dan pengeluaran bahan baku, upah tukang, serta operasional workshop.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleOpenModal("income")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#265C4B] hover:bg-[#1E4A3C] text-white text-xs sm:text-sm font-semibold cursor-pointer transition"
          >
            <Plus className="w-4 h-4" />
            <span>Pemasukan</span>
          </button>
          <button
            type="button"
            onClick={() => handleOpenModal("expense")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#B54534] hover:bg-[#993829] text-white text-xs sm:text-sm font-semibold cursor-pointer transition"
          >
            <Plus className="w-4 h-4" />
            <span>Pengeluaran</span>
          </button>
          <a
            href={`/api/export/excel?${excelQuery.toString()}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#241D19] hover:bg-[#3A2F28] text-white text-xs sm:text-sm font-semibold transition"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#E8B78C]" />
            <span>Tarik Excel</span>
          </a>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E6DFD4] rounded-2xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#685F57]">
            Total Pemasukan (Filter)
          </div>
          <div className="font-mono tabular-nums text-xl font-bold text-[#265C4B] mt-1">
            +{formatIDR(totalIn)}
          </div>
        </div>
        <div className="bg-white border border-[#E6DFD4] rounded-2xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#685F57]">
            Total Pengeluaran (Filter)
          </div>
          <div className="font-mono tabular-nums text-xl font-bold text-[#B54534] mt-1">
            -{formatIDR(totalOut)}
          </div>
        </div>
        <div className="bg-[#241D19] text-white rounded-2xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#C7B9AC]">
            Saldo Bersih (Filter)
          </div>
          <div
            className={cn(
              "font-mono tabular-nums text-xl font-bold mt-1",
              net >= 0 ? "text-emerald-300" : "text-rose-300"
            )}
          >
            {formatIDR(net)}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E6DFD4] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-[#8C8278] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari keterangan, customer, supplier, kode…"
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-xs sm:text-sm focus:outline-none focus:border-[#9A5B32]"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-xs sm:text-sm"
        >
          <option value="all">Semua Tipe</option>
          <option value="income">Pemasukan Saja</option>
          <option value="expense">Pengeluaran Saja</option>
        </select>

        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-xs sm:text-sm"
        >
          <option value="all">Semua Proyek</option>
          <option value="none">Operasional Umum (Non-Proyek)</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code} — {p.customer_name}
            </option>
          ))}
        </select>

        <div className="grid grid-cols-2 gap-1.5">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            title="Dari tanggal"
            className="px-2 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-[11px]"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            title="Sampai tanggal"
            className="px-2 py-2 rounded-xl border border-[#DDD4C7] bg-[#FAF9F7] text-[11px]"
          />
        </div>
      </div>

      {/* Ledger Table (Desktop) & Cards (Mobile) */}
      <div className="bg-white border border-[#E6DFD4] rounded-2xl shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#685F57]">Memuat mutasi kas…</div>
        ) : transactions.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#685F57]">
            Belum ada transaksi yang cocok dengan filter ini.
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF8F4] border-b border-[#E6DFD4] text-[11px] font-bold uppercase tracking-wider text-[#685F57]">
                    <th className="py-3 px-4">Tanggal & Kode</th>
                    <th className="py-3 px-4">Kategori & Keterangan</th>
                    <th className="py-3 px-4">Proyek</th>
                    <th className="py-3 px-4">Pihak / Metode</th>
                    <th className="py-3 px-4 text-right">Nominal</th>
                    <th className="py-3 px-4 text-right w-12">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EAE1] text-xs">
                  {transactions.map((t) => {
                    const isIn = t.type === "income";
                    return (
                      <tr key={t.id} className="hover:bg-[#FCFBF9] transition">
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-semibold text-[#1E1916]">
                            {formatDateID(t.date)}
                          </div>
                          <div className="font-mono text-[10px] text-[#8C8278]">{t.code}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "w-6 h-6 rounded-lg flex items-center justify-center shrink-0",
                                isIn
                                  ? "bg-[#E9F4F0] text-[#265C4B]"
                                  : "bg-[#FDEEEB] text-[#B54534]"
                              )}
                            >
                              {isIn ? (
                                <ArrowDownLeft className="w-3.5 h-3.5" />
                              ) : (
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              )}
                            </span>
                            <div>
                              <div className="font-bold text-[#1E1916]">{t.category}</div>
                              <div className="text-[11px] text-[#685F57]">
                                {t.description || "-"}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {t.project_id ? (
                            <Link
                              href={`/pengajuan/${t.project_id}`}
                              className="font-mono text-[11px] font-bold text-[#9A5B32] hover:underline"
                            >
                              {t.project_code}
                            </Link>
                          ) : (
                            <span className="text-[11px] text-[#8C8278]">Umum Workshop</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#1E1916]">
                            {t.counterparty || "-"}
                          </div>
                          <div className="text-[11px] text-[#685F57]">
                            {t.payment_method}
                            {t.reference_no ? ` • ${t.reference_no}` : ""}
                          </div>
                        </td>
                        <td
                          className={cn(
                            "py-3 px-4 text-right font-mono tabular-nums font-bold text-sm whitespace-nowrap",
                            isIn ? "text-[#265C4B]" : "text-[#B54534]"
                          )}
                        >
                          {isIn ? "+" : "-"}
                          {formatIDR(t.amount)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDelete(t.id, t.code)}
                            className="p-1.5 rounded-lg text-[#8C8278] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-[#F0EAE1]">
              {transactions.map((t) => {
                const isIn = t.type === "income";
                return (
                  <div key={t.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#1E1916]">{t.category}</div>
                        <div className="text-[11px] text-[#685F57]">
                          {formatDateID(t.date)} • {t.payment_method}
                        </div>
                      </div>
                      <div
                        className={cn(
                          "font-mono tabular-nums text-sm font-bold shrink-0",
                          isIn ? "text-[#265C4B]" : "text-[#B54534]"
                        )}
                      >
                        {isIn ? "+" : "-"}
                        {formatIDR(t.amount)}
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#685F57]">
                      <span className="truncate">
                        {t.counterparty} {t.project_code ? `• ${t.project_code}` : ""}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDelete(t.id, t.code)}
                        className="text-rose-600 font-semibold ml-2 cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Add Transaction Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-[#E6DFD4] shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="px-5 py-4 bg-[#FAF8F4] border-b border-[#E6DFD4] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1E1916]">Catat Transaksi Keuangan Baru</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg hover:bg-[#EFE9E0] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-3.5 text-xs">
              {/* Type toggle */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F3EDE5]">
                <button
                  type="button"
                  onClick={() => {
                    setTrxType("income");
                    setCategory(INCOME_CATEGORIES[0]);
                  }}
                  className={cn(
                    "py-2 rounded-lg font-bold transition cursor-pointer",
                    trxType === "income" ? "bg-[#265C4B] text-white" : "text-[#5E544C]"
                  )}
                >
                  Pemasukan (Kas Masuk)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTrxType("expense");
                    setCategory(EXPENSE_CATEGORIES[0]);
                  }}
                  className={cn(
                    "py-2 rounded-lg font-bold transition cursor-pointer",
                    trxType === "expense" ? "bg-[#B54534] text-white" : "text-[#5E544C]"
                  )}
                >
                  Pengeluaran (Kas Keluar)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#685F57] mb-1">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#685F57] mb-1">Metode Pembayaran</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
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
                <label className="block font-semibold text-[#685F57] mb-1">
                  Hubungkan ke Proyek (Opsional)
                </label>
                <select
                  value={projectId}
                  onChange={(e) => handleProjectSelectInModal(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
                >
                  <option value="">— Operasional Umum / Non-Proyek —</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.title} ({p.customer_name})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#685F57] mb-1">Kategori</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
                  >
                    {(trxType === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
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
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Contoh: 4500000"
                    className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7] font-mono font-bold text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#685F57] mb-1">
                    {trxType === "income" ? "Nama Customer" : "Toko / Supplier / Tukang"}
                  </label>
                  <input
                    type="text"
                    value={counterparty}
                    onChange={(e) => setCounterparty(e.target.value)}
                    placeholder={trxType === "income" ? "Ibu / Bpk. …" : "TB Kayu / Pak Tukang"}
                    className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#685F57] mb-1">No. Ref / Nota</label>
                  <input
                    type="text"
                    value={referenceNo}
                    onChange={(e) => setReferenceNo(e.target.value)}
                    placeholder="Opsional"
                    className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#685F57] mb-1">Keterangan</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detail singkat pembayaran atau belanja…"
                  className="w-full px-3 py-2 rounded-xl border border-[#DDD4C7]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#DDD4C7] font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={cn(
                    "px-5 py-2.5 rounded-xl text-white font-bold cursor-pointer disabled:opacity-60",
                    trxType === "income" ? "bg-[#265C4B]" : "bg-[#B54534]"
                  )}
                >
                  {saving ? "Menyimpan…" : "Simpan ke Buku Kas"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
