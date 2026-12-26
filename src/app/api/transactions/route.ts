import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { createTransaction, listTransactions } from "@/lib/db/repository";

export async function GET(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(req.url);
    const transactions = await listTransactions({
      type: searchParams.get("type") ?? undefined,
      project_id: searchParams.get("project_id") ?? undefined,
      category: searchParams.get("category") ?? undefined,
      from: searchParams.get("from") ?? undefined,
      to: searchParams.get("to") ?? undefined,
      search: searchParams.get("search") ?? undefined,
    });
    return NextResponse.json({ transactions });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat transaksi" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await req.json();
    if (!body.type || !["income", "expense"].includes(body.type)) {
      return NextResponse.json({ error: "Tipe transaksi harus income atau expense." }, { status: 400 });
    }
    if (!body.category?.trim()) {
      return NextResponse.json({ error: "Kategori transaksi wajib diisi." }, { status: 400 });
    }
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "Nominal transaksi harus lebih dari 0." }, { status: 400 });
    }

    const trx = await createTransaction({
      project_id: body.project_id || null,
      date: body.date,
      type: body.type,
      category: body.category,
      payment_method: body.payment_method || "Transfer BCA",
      amount,
      status: body.status || "lunas",
      counterparty: body.counterparty || "",
      description: body.description || "",
      reference_no: body.reference_no || "",
    });
    return NextResponse.json({ transaction: trx }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyimpan transaksi" },
      { status: 500 }
    );
  }
}
