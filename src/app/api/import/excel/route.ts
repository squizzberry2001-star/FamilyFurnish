import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { createTransaction, listProjects } from "@/lib/db/repository";
import { parseTransactionsExcel } from "@/lib/excel";

export async function POST(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "File Excel (.xlsx) wajib dipilih." }, { status: 400 });
    }

    const arrayBuf = await file.arrayBuffer();
    const rows = await parseTransactionsExcel(Buffer.from(arrayBuf));
    if (rows.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada baris transaksi valid yang ditemukan di file Excel." },
        { status: 400 }
      );
    }

    const projects = await listProjects();
    const projectByCode = new Map(projects.map((p) => [p.code.toUpperCase(), p.id]));

    let imported = 0;
    for (const r of rows) {
      const pid = r.project_code ? projectByCode.get(r.project_code.toUpperCase()) ?? null : null;
      await createTransaction({
        project_id: pid,
        date: r.date,
        type: r.type,
        category: r.category,
        payment_method: r.payment_method,
        amount: r.amount,
        status: "lunas",
        counterparty: r.counterparty,
        description: r.description,
        reference_no: r.reference_no,
      });
      imported++;
    }

    return NextResponse.json({ ok: true, imported });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mengimpor file Excel" },
      { status: 500 }
    );
  }
}
