import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ProjectStatus } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatIDR(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(Math.round(safe));
}

export function formatIDRCompact(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? "-" : "";
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2).replace(".", ",")} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace(".", ",")} Jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${(abs / 1_000).toFixed(0)} Rb`;
  }
  return formatIDR(safe);
}

export function formatNumber(val: number, decimals = 1): string {
  const safe = Number.isFinite(val) ? val : 0;
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatDateID(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatMonthShort(ym: string): string {
  const [year, month] = ym.split("-");
  if (!year || !month) return ym;
  const d = new Date(Number(year), Number(month) - 1, 1);
  return new Intl.DateTimeFormat("id-ID", {
    month: "short",
    year: "2-digit",
  }).format(d);
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { label: string; color: string; bg: string; border: string; dot: string }
> = {
  draft: {
    label: "Draft",
    color: "text-stone-700",
    bg: "bg-stone-100",
    border: "border-stone-200",
    dot: "bg-stone-400",
  },
  diajukan: {
    label: "Diajukan",
    color: "text-sky-800",
    bg: "bg-sky-50",
    border: "border-sky-200",
    dot: "bg-sky-500",
  },
  negosiasi: {
    label: "Negosiasi",
    color: "text-amber-800",
    bg: "bg-amber-50",
    border: "border-amber-200",
    dot: "bg-amber-500",
  },
  disetujui: {
    label: "Disetujui (Deal)",
    color: "text-emerald-800",
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    dot: "bg-emerald-500",
  },
  produksi: {
    label: "Produksi",
    color: "text-orange-800",
    bg: "bg-orange-50",
    border: "border-orange-200",
    dot: "bg-orange-500",
  },
  finishing: {
    label: "Finishing & QC",
    color: "text-violet-800",
    bg: "bg-violet-50",
    border: "border-violet-200",
    dot: "bg-violet-500",
  },
  instalasi: {
    label: "Instalasi",
    color: "text-teal-800",
    bg: "bg-teal-50",
    border: "border-teal-200",
    dot: "bg-teal-500",
  },
  selesai: {
    label: "Selesai",
    color: "text-[#224B3E]",
    bg: "bg-[#E7F3EE]",
    border: "border-[#B8DEC9]",
    dot: "bg-[#2F5D50]",
  },
  dibatalkan: {
    label: "Dibatalkan",
    color: "text-rose-800",
    bg: "bg-rose-50",
    border: "border-rose-200",
    dot: "bg-rose-500",
  },
};

export const INCOME_CATEGORIES = [
  "DP Proyek",
  "Termin Pembayaran",
  "Pelunasan Proyek",
  "Biaya Survey & Desain 3D",
  "Addendum / Tambahan Item",
  "Penjualan Ready Stock",
  "Pemasukan Lainnya",
];

export const EXPENSE_CATEGORIES = [
  "Bahan Baku (Multipleks/Kayu)",
  "Finishing (HPL/Duco/Edging)",
  "Hardware & Aksesoris",
  "Upah Tukang & Subkon",
  "Transport & Instalasi",
  "Top Table (Granit/Marmer/Solid Surface)",
  "Kaca, Cermin & LED",
  "Operasional Workshop",
  "Alat & Perlengkapan Kerja",
  "Pengeluaran Lainnya",
];

export const PAYMENT_METHODS = [
  "Transfer BCA",
  "Transfer Mandiri",
  "Transfer BRI",
  "Transfer BNI",
  "QRIS",
  "Tunai",
  "Lainnya",
];
