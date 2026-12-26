import ExcelJS from "exceljs";
import { PROJECT_STATUS_META } from "@/lib/format";
import type {
  MaterialItem,
  ProjectRecord,
  TransactionRecord,
  WorkshopSettings,
} from "@/types";

const IDR_FORMAT = '"Rp "#,##0;("Rp "#,##0);"-"';
const PCT_FORMAT = '0.0"%"';

const HEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF2C221E" },
};
const SUBHEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFF4EFE8" },
};
const ZEBRA_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFFAF8F5" },
};
const TOTAL_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFEDE6DC" },
};
const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFE2D9CE" } },
  bottom: { style: "thin", color: { argb: "FFE2D9CE" } },
  left: { style: "thin", color: { argb: "FFE2D9CE" } },
  right: { style: "thin", color: { argb: "FFE2D9CE" } },
};

function styleTitleBanner(
  sheet: ExcelJS.Worksheet,
  colCount: number,
  title: string,
  subtitle: string
) {
  sheet.mergeCells(1, 1, 1, colCount);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = title;
  titleCell.font = { name: "Calibri", size: 15, bold: true, color: { argb: "FFFFFFFF" } };
  titleCell.fill = HEADER_FILL;
  titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  sheet.getRow(1).height = 30;

  sheet.mergeCells(2, 1, 2, colCount);
  const subCell = sheet.getCell(2, 1);
  subCell.value = subtitle;
  subCell.font = { name: "Calibri", size: 10, italic: true, color: { argb: "FF574E47" } };
  subCell.fill = SUBHEADER_FILL;
  subCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  sheet.getRow(2).height = 20;
}

function styleTableHeader(row: ExcelJS.Row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF6E4730" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = THIN_BORDER;
  });
}

function styleDataRow(row: ExcelJS.Row, isZebra: boolean) {
  row.height = 20;
  row.eachCell((cell) => {
    cell.font = { name: "Calibri", size: 10, color: { argb: "FF1C1917" } };
    if (isZebra) cell.fill = ZEBRA_FILL;
    cell.border = THIN_BORDER;
    if (!cell.alignment) {
      cell.alignment = { vertical: "middle" };
    }
  });
}

function styleTotalRow(row: ExcelJS.Row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: "FF1C1917" } };
    cell.fill = TOTAL_FILL;
    cell.border = {
      top: { style: "medium", color: { argb: "FF6E4730" } },
      bottom: { style: "double", color: { argb: "FF2C221E" } },
      left: { style: "thin", color: { argb: "FFE2D9CE" } },
      right: { style: "thin", color: { argb: "FFE2D9CE" } },
    };
  });
}

export async function buildFullExcelReport(params: {
  scope: "all" | "finance" | "projects";
  settings: WorkshopSettings;
  projects: ProjectRecord[];
  transactions: TransactionRecord[];
  materials: MaterialItem[];
  periodLabel: string;
}): Promise<Buffer> {
  const { scope, settings, projects, transactions, materials, periodLabel } = params;
  const wb = new ExcelJS.Workbook();
  wb.creator = settings.business_name;
  wb.created = new Date();

  const generatedAt = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date());

  // -------------------------------------------------------------------------
  // SHEET 1: RINGKASAN KEUANGAN
  // -------------------------------------------------------------------------
  if (scope === "all" || scope === "finance") {
    const wsSummary = wb.addWorksheet("Ringkasan Keuangan", {
      views: [{ showGridLines: true }],
    });
    wsSummary.columns = [
      { width: 32 },
      { width: 24 },
      { width: 22 },
      { width: 28 },
    ];
    styleTitleBanner(
      wsSummary,
      4,
      `${settings.business_name.toUpperCase()} — LAPORAN KEUANGAN & MEBEL CUSTOM`,
      `Periode: ${periodLabel} | Dicetak: ${generatedAt}`
    );

    const dealStatuses = new Set(["disetujui", "produksi", "finishing", "instalasi", "selesai"]);
    const dealProjects = projects.filter((p) => dealStatuses.has(p.status));
    const totalContract = dealProjects.reduce((s, p) => s + p.total_contract, 0);
    const totalEstHpp = dealProjects.reduce((s, p) => s + p.subtotal_cost, 0);
    const lunasTrx = transactions.filter((t) => t.status === "lunas");
    const totalIn = lunasTrx.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
    const totalOut = lunasTrx.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
    const netCash = totalIn - totalOut;
    const totalPiutang = dealProjects.reduce(
      (s, p) => s + Math.max(0, p.total_contract - (p.total_paid ?? 0)),
      0
    );

    wsSummary.addRow([]);
    const kpiHead = wsSummary.addRow(["INDIKATOR UTAMA (KPI)", "NILAI (IDR)", "JUMLAH / RASIO", "KETERANGAN"]);
    styleTableHeader(kpiHead);

    const kpiRows: Array<[string, number | string, number | string, string, boolean]> = [
      ["Total Nilai Kontrak (Deal)", totalContract, `${dealProjects.length} Proyek`, "Proyek disetujui hingga selesai", true],
      ["Total Estimasi HPP / RAB", totalEstHpp, totalContract > 0 ? Number(((totalEstHpp / totalContract) * 100).toFixed(1)) : 0, "% HPP terhadap Nilai Kontrak", false],
      ["Total Pemasukan Kas (Lunas)", totalIn, `${lunasTrx.filter((t) => t.type === "income").length} Transaksi`, "DP, Termin, Pelunasan & Lainnya", true],
      ["Total Pengeluaran Kas (Lunas)", totalOut, `${lunasTrx.filter((t) => t.type === "expense").length} Transaksi`, "Bahan, HPL, Tukang & Operasional", true],
      ["Arus Kas Bersih (Net Cashflow)", netCash, totalIn > 0 ? Number(((netCash / totalIn) * 100).toFixed(1)) : 0, "Margin Kas Aktual (%)", false],
      ["Total Sisa Piutang Customer", totalPiutang, `${dealProjects.filter((p) => (p.remaining_receivable ?? 0) > 0).length} Proyek`, "Tagihan belum dibayar lunas", true],
    ];

    kpiRows.forEach((r, idx) => {
      const row = wsSummary.addRow([r[0], r[1], r[2], r[3]]);
      styleDataRow(row, idx % 2 === 1);
      row.getCell(2).numFmt = IDR_FORMAT;
      row.getCell(2).alignment = { horizontal: "right", vertical: "middle" };
      if (!r[4] && typeof r[2] === "number") {
        row.getCell(3).numFmt = PCT_FORMAT;
      }
      row.getCell(3).alignment = { horizontal: "center", vertical: "middle" };
    });

    // Monthly recap table
    wsSummary.addRow([]);
    const monthHead = wsSummary.addRow(["REKAP BULANAN (YYYY-MM)", "PEMASUKAN", "PENGELUARAN", "LABA BERSIH KAS"]);
    styleTableHeader(monthHead);

    const byMonth = new Map<string, { inc: number; exp: number }>();
    for (const t of lunasTrx) {
      const ym = t.date.slice(0, 7);
      const cur = byMonth.get(ym) ?? { inc: 0, exp: 0 };
      if (t.type === "income") cur.inc += t.amount;
      else cur.exp += t.amount;
      byMonth.set(ym, cur);
    }

    const sortedMonths = Array.from(byMonth.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    const monthStartRow = wsSummary.rowCount + 1;
    sortedMonths.forEach(([ym, val], idx) => {
      const row = wsSummary.addRow([ym, val.inc, val.exp, { formula: `B${wsSummary.rowCount + 1}-C${wsSummary.rowCount + 1}` }]);
      styleDataRow(row, idx % 2 === 1);
      [2, 3, 4].forEach((c) => {
        row.getCell(c).numFmt = IDR_FORMAT;
        row.getCell(c).alignment = { horizontal: "right", vertical: "middle" };
      });
    });

    if (sortedMonths.length > 0) {
      const monthEndRow = wsSummary.rowCount;
      const totRow = wsSummary.addRow([
        "TOTAL KESELURUHAN",
        { formula: `SUM(B${monthStartRow}:B${monthEndRow})` },
        { formula: `SUM(C${monthStartRow}:C${monthEndRow})` },
        { formula: `SUM(D${monthStartRow}:D${monthEndRow})` },
      ]);
      styleTotalRow(totRow);
      [2, 3, 4].forEach((c) => {
        totRow.getCell(c).numFmt = IDR_FORMAT;
        totRow.getCell(c).alignment = { horizontal: "right", vertical: "middle" };
      });
    }
  }

  // -------------------------------------------------------------------------
  // SHEET 2: TRANSAKSI KEUANGAN (BUKU KAS)
  // -------------------------------------------------------------------------
  if (scope === "all" || scope === "finance") {
    const wsTrx = wb.addWorksheet("Transaksi Keuangan", {
      views: [{ state: "frozen", ySplit: 4 }],
    });
    wsTrx.columns = [
      { width: 16 },
      { width: 13 },
      { width: 13 },
      { width: 26 },
      { width: 15 },
      { width: 24 },
      { width: 16 },
      { width: 11 },
      { width: 18 },
      { width: 18 },
      { width: 34 },
      { width: 16 },
    ];

    styleTitleBanner(
      wsTrx,
      12,
      `${settings.business_name.toUpperCase()} — BUKU KAS & TRANSAKSI KEUANGAN`,
      `Periode: ${periodLabel} | Total ${transactions.length} Transaksi | Dicetak: ${generatedAt}`
    );
    wsTrx.addRow([]);
    const trxHead = wsTrx.addRow([
      "Kode",
      "Tanggal",
      "Tipe",
      "Kategori",
      "Kode Proyek",
      "Customer / Supplier",
      "Metode Bayar",
      "Status",
      "Pemasukan (Rp)",
      "Pengeluaran (Rp)",
      "Keterangan",
      "No. Referensi",
    ]);
    styleTableHeader(trxHead);

    const startRow = wsTrx.rowCount + 1;
    transactions.forEach((t, idx) => {
      const row = wsTrx.addRow([
        t.code,
        t.date,
        t.type === "income" ? "Pemasukan" : "Pengeluaran",
        t.category,
        t.project_code || "Umum",
        t.counterparty || "-",
        t.payment_method,
        t.status === "lunas" ? "Lunas" : "Pending",
        t.type === "income" ? t.amount : 0,
        t.type === "expense" ? t.amount : 0,
        t.description || "-",
        t.reference_no || "-",
      ]);
      styleDataRow(row, idx % 2 === 1);
      row.getCell(9).numFmt = IDR_FORMAT;
      row.getCell(10).numFmt = IDR_FORMAT;
      row.getCell(9).alignment = { horizontal: "right", vertical: "middle" };
      row.getCell(10).alignment = { horizontal: "right", vertical: "middle" };
    });

    if (transactions.length > 0) {
      const endRow = wsTrx.rowCount;
      const totRow = wsTrx.addRow([
        "TOTAL",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        { formula: `SUM(I${startRow}:I${endRow})` },
        { formula: `SUM(J${startRow}:J${endRow})` },
        { formula: `"Saldo Bersih: "&TEXT(I${endRow + 1}-J${endRow + 1},"#,##0")` },
        "",
      ]);
      styleTotalRow(totRow);
      totRow.getCell(9).numFmt = IDR_FORMAT;
      totRow.getCell(10).numFmt = IDR_FORMAT;
      totRow.getCell(9).alignment = { horizontal: "right", vertical: "middle" };
      totRow.getCell(10).alignment = { horizontal: "right", vertical: "middle" };
      wsTrx.autoFilter = { from: "A4", to: `L${endRow}` };
    }
  }

  // -------------------------------------------------------------------------
  // SHEET 3: PENGAJUAN & PERENCANAAN PROYEK
  // -------------------------------------------------------------------------
  if (scope === "all" || scope === "projects") {
    const wsPrj = wb.addWorksheet("Pengajuan & Proyek", {
      views: [{ state: "frozen", ySplit: 4 }],
    });
    wsPrj.columns = [
      { width: 14 },
      { width: 32 },
      { width: 22 },
      { width: 16 },
      { width: 16 },
      { width: 13 },
      { width: 13 },
      { width: 18 },
      { width: 18 },
      { width: 18 },
      { width: 18 },
      { width: 18 },
      { width: 18 },
      { width: 11 },
      { width: 30 },
    ];

    styleTitleBanner(
      wsPrj,
      15,
      `${settings.business_name.toUpperCase()} — PENGAJUAN & PERENCANAAN MEBEL CUSTOM`,
      `Total ${projects.length} Pengajuan/Proyek | Dicetak: ${generatedAt}`
    );
    wsPrj.addRow([]);
    const prjHead = wsPrj.addRow([
      "Kode",
      "Judul Proyek",
      "Customer",
      "No. WhatsApp",
      "Status",
      "Tgl Pengajuan",
      "Target Selesai",
      "Nilai Kontrak",
      "Estimasi HPP (RAB)",
      "Realisasi Biaya",
      "Sudah Dibayar",
      "Sisa Piutang",
      "Laba Aktual",
      "Est. Margin",
      "Catatan",
    ]);
    styleTableHeader(prjHead);

    const startRow = wsPrj.rowCount + 1;
    projects.forEach((p, idx) => {
      const margin = p.total_contract > 0 ? ((p.total_contract - p.subtotal_cost) / p.total_contract) * 100 : 0;
      const row = wsPrj.addRow([
        p.code,
        p.title,
        p.customer_name,
        p.customer_phone || "-",
        PROJECT_STATUS_META[p.status]?.label ?? p.status,
        p.proposal_date,
        p.target_date || "-",
        p.total_contract,
        p.subtotal_cost,
        p.total_expense ?? 0,
        p.total_paid ?? 0,
        p.remaining_receivable ?? 0,
        p.actual_profit ?? 0,
        Number(margin.toFixed(1)),
        p.notes || "-",
      ]);
      styleDataRow(row, idx % 2 === 1);
      [8, 9, 10, 11, 12, 13].forEach((c) => {
        row.getCell(c).numFmt = IDR_FORMAT;
        row.getCell(c).alignment = { horizontal: "right", vertical: "middle" };
      });
      row.getCell(14).numFmt = PCT_FORMAT;
      row.getCell(14).alignment = { horizontal: "center", vertical: "middle" };
    });

    if (projects.length > 0) {
      const endRow = wsPrj.rowCount;
      const totRow = wsPrj.addRow([
        "TOTAL",
        "",
        "",
        "",
        "",
        "",
        "",
        { formula: `SUM(H${startRow}:H${endRow})` },
        { formula: `SUM(I${startRow}:I${endRow})` },
        { formula: `SUM(J${startRow}:J${endRow})` },
        { formula: `SUM(K${startRow}:K${endRow})` },
        { formula: `SUM(L${startRow}:L${endRow})` },
        { formula: `SUM(M${startRow}:M${endRow})` },
        "",
        "",
      ]);
      styleTotalRow(totRow);
      [8, 9, 10, 11, 12, 13].forEach((c) => {
        totRow.getCell(c).numFmt = IDR_FORMAT;
        totRow.getCell(c).alignment = { horizontal: "right", vertical: "middle" };
      });
      wsPrj.autoFilter = { from: "A4", to: `O${endRow}` };
    }

    // -----------------------------------------------------------------------
    // SHEET 4: DETAIL ITEM & RAB MEBEL CUSTOM
    // -----------------------------------------------------------------------
    const wsItems = wb.addWorksheet("Detail Item & RAB", {
      views: [{ state: "frozen", ySplit: 4 }],
    });
    wsItems.columns = [
      { width: 14 },
      { width: 22 },
      { width: 30 },
      { width: 11 },
      { width: 11 },
      { width: 11 },
      { width: 8 },
      { width: 11 },
      { width: 26 },
      { width: 24 },
      { width: 15 },
      { width: 13 },
      { width: 13 },
      { width: 17 },
      { width: 17 },
      { width: 11 },
    ];
    styleTitleBanner(
      wsItems,
      16,
      `${settings.business_name.toUpperCase()} — DETAIL SPESIFIKASI ITEM & RAB MEBEL CUSTOM`,
      `Estimasi Dimensi, Lembar Bahan Multipleks/HPL, HPP & Harga Jual | Dicetak: ${generatedAt}`
    );
    wsItems.addRow([]);
    const itemHead = wsItems.addRow([
      "Kode Proyek",
      "Customer",
      "Nama Item Mebel",
      "Panjang (cm)",
      "Tinggi (cm)",
      "Dalam (cm)",
      "Qty",
      "Volume",
      "Material Utama",
      "Finishing",
      "Tone Warna",
      "Est. Multipleks",
      "Est. HPL",
      "Total HPP (Rp)",
      "Total Jual (Rp)",
      "Margin %",
    ]);
    styleTableHeader(itemHead);

    let itemRowIdx = 0;
    const itemStart = wsItems.rowCount + 1;
    for (const p of projects) {
      for (const it of p.items ?? []) {
        const row = wsItems.addRow([
          p.code,
          p.customer_name,
          it.name,
          it.length_cm,
          it.height_cm,
          it.depth_cm,
          it.quantity,
          it.volume_metric,
          it.material_name,
          it.finishing_name,
          it.color_tone,
          it.sheets_estimate,
          it.hpl_sheets_estimate,
          it.total_cost,
          it.total_sell,
          it.margin_percent,
        ]);
        styleDataRow(row, itemRowIdx % 2 === 1);
        [14, 15].forEach((c) => {
          row.getCell(c).numFmt = IDR_FORMAT;
          row.getCell(c).alignment = { horizontal: "right", vertical: "middle" };
        });
        row.getCell(16).numFmt = PCT_FORMAT;
        row.getCell(16).alignment = { horizontal: "center", vertical: "middle" };
        itemRowIdx++;
      }
    }

    if (itemRowIdx > 0) {
      const itemEnd = wsItems.rowCount;
      const totRow = wsItems.addRow([
        "TOTAL",
        "",
        `${itemRowIdx} Item`,
        "",
        "",
        "",
        { formula: `SUM(G${itemStart}:G${itemEnd})` },
        "",
        "",
        "",
        "",
        { formula: `SUM(L${itemStart}:L${itemEnd})` },
        { formula: `SUM(M${itemStart}:M${itemEnd})` },
        { formula: `SUM(N${itemStart}:N${itemEnd})` },
        { formula: `SUM(O${itemStart}:O${itemEnd})` },
        "",
      ]);
      styleTotalRow(totRow);
      [14, 15].forEach((c) => {
        totRow.getCell(c).numFmt = IDR_FORMAT;
        totRow.getCell(c).alignment = { horizontal: "right", vertical: "middle" };
      });
    }
  }

  // -------------------------------------------------------------------------
  // SHEET 5: MASTER HARGA BAHAN
  // -------------------------------------------------------------------------
  if (scope === "all") {
    const wsMat = wb.addWorksheet("Master Harga Bahan", {
      views: [{ state: "frozen", ySplit: 4 }],
    });
    wsMat.columns = [
      { width: 15 },
      { width: 14 },
      { width: 34 },
      { width: 12 },
      { width: 18 },
      { width: 18 },
      { width: 40 },
    ];
    styleTitleBanner(
      wsMat,
      7,
      `${settings.business_name.toUpperCase()} — KATALOG MASTER HARGA BAHAN & JASA`,
      `Digunakan sebagai acuan otomatis Kalkulator Mebel Custom`
    );
    wsMat.addRow([]);
    const matHead = wsMat.addRow([
      "Kode",
      "Kategori",
      "Nama Material / Aksesoris",
      "Satuan",
      "Harga Modal (HPP)",
      "Harga Jual Std",
      "Keterangan",
    ]);
    styleTableHeader(matHead);

    materials.forEach((m, idx) => {
      const row = wsMat.addRow([
        m.code,
        m.category,
        m.name,
        m.unit,
        m.cost_price,
        m.sell_price,
        m.description,
      ]);
      styleDataRow(row, idx % 2 === 1);
      [5, 6].forEach((c) => {
        row.getCell(c).numFmt = IDR_FORMAT;
        row.getCell(c).alignment = { horizontal: "right", vertical: "middle" };
      });
    });
  }

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export async function buildImportTemplateExcel(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Template Transaksi");
  ws.columns = [
    { width: 14 },
    { width: 14 },
    { width: 28 },
    { width: 18 },
    { width: 16 },
    { width: 24 },
    { width: 16 },
    { width: 36 },
    { width: 16 },
  ];

  styleTitleBanner(
    ws,
    9,
    "TEMPLATE IMPORT DATA KEUANGAN — FAMILYFURNISH STUDIO",
    "Isi mulai baris ke-5. Format Tanggal: YYYY-MM-DD. Tipe: Pemasukan atau Pengeluaran."
  );
  ws.addRow([]);
  const head = ws.addRow([
    "Tanggal",
    "Tipe",
    "Kategori",
    "Nominal",
    "Metode Bayar",
    "Customer / Supplier",
    "Kode Proyek",
    "Keterangan",
    "No. Referensi",
  ]);
  styleTableHeader(head);

  const sample1 = ws.addRow([
    "2026-12-27",
    "Pemasukan",
    "DP Proyek",
    10000000,
    "Transfer BCA",
    "Bpk. Contoh Customer",
    "FF-2026-005",
    "DP 50% Meja Kerja Custom",
    "BCA-123456",
  ]);
  styleDataRow(sample1, false);
  sample1.getCell(4).numFmt = IDR_FORMAT;

  const sample2 = ws.addRow([
    "2026-12-27",
    "Pengeluaran",
    "Bahan Baku (Multipleks/Kayu)",
    3200000,
    "Transfer BCA",
    "TB Sumber Kayu",
    "FF-2026-005",
    "Belanja multipleks 18mm & HPL",
    "INV-001",
  ]);
  styleDataRow(sample2, true);
  sample2.getCell(4).numFmt = IDR_FORMAT;

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

export interface ImportedTransactionRow {
  date: string;
  type: "income" | "expense";
  category: string;
  amount: number;
  payment_method: string;
  counterparty: string;
  project_code: string;
  description: string;
  reference_no: string;
}

export async function parseTransactionsExcel(buffer: Buffer): Promise<ImportedTransactionRow[]> {
  const wb = new ExcelJS.Workbook();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await wb.xlsx.load(buffer as any);
  const ws = wb.worksheets[0];
  if (!ws) return [];

  // Auto-detect header row (looks for "Tanggal" or "Nominal")
  let headerRowNum = 1;
  for (let r = 1; r <= Math.min(10, ws.rowCount); r++) {
    const rowVals = ws.getRow(r).values;
    const joined = Array.isArray(rowVals) ? rowVals.join(" ").toLowerCase() : "";
    if (joined.includes("tanggal") && (joined.includes("nominal") || joined.includes("jumlah"))) {
      headerRowNum = r;
      break;
    }
  }

  const results: ImportedTransactionRow[] = [];

  for (let r = headerRowNum + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const rawDate = row.getCell(1).value;
    const rawType = String(row.getCell(2).value ?? "").trim().toLowerCase();
    const rawCategory = String(row.getCell(3).value ?? "").trim();
    const rawAmount = row.getCell(4).value;

    if (!rawDate && !rawType && !rawAmount) continue;

    // Parse date
    let dateStr = "";
    if (rawDate instanceof Date) {
      dateStr = rawDate.toISOString().slice(0, 10);
    } else {
      const s = String(rawDate ?? "").trim();
      if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
        dateStr = s.slice(0, 10);
      } else {
        const parsed = new Date(s);
        dateStr = !Number.isNaN(parsed.getTime())
          ? parsed.toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10);
      }
    }

    const amountNum =
      typeof rawAmount === "number"
        ? Math.round(rawAmount)
        : Math.round(Number(String(rawAmount ?? "0").replace(/[^0-9.-]/g, "")) || 0);

    if (amountNum <= 0) continue;

    const isIncome =
      rawType.includes("masuk") || rawType === "income" || rawType === "in" || rawType.includes("dp");

    results.push({
      date: dateStr,
      type: isIncome ? "income" : "expense",
      category: rawCategory || (isIncome ? "Pemasukan Lainnya" : "Pengeluaran Lainnya"),
      amount: amountNum,
      payment_method: String(row.getCell(5).value ?? "Transfer BCA").trim() || "Transfer BCA",
      counterparty: String(row.getCell(6).value ?? "").trim(),
      project_code: String(row.getCell(7).value ?? "").trim(),
      description: String(row.getCell(8).value ?? "").trim(),
      reference_no: String(row.getCell(9).value ?? "").trim(),
    });
  }

  return results;
}
