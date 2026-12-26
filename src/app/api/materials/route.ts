import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { deleteMaterial, listMaterials, upsertMaterial } from "@/lib/db/repository";

export async function GET(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(req.url);
    const includeInactive = searchParams.get("all") === "1";
    const materials = await listMaterials(includeInactive);
    return NextResponse.json({ materials });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat katalog bahan" },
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
    if (!body.code?.trim() || !body.name?.trim() || !body.category) {
      return NextResponse.json(
        { error: "Kode, nama, dan kategori bahan wajib diisi." },
        { status: 400 }
      );
    }
    const material = await upsertMaterial({
      id: body.id,
      category: body.category,
      code: body.code,
      name: body.name,
      unit: body.unit || "m'/m²",
      cost_price: Number(body.cost_price) || 0,
      sell_price: Number(body.sell_price) || 0,
      swatch_color: body.swatch_color || "#B86B35",
      description: body.description || "",
      is_active: body.is_active ?? 1,
      sort_order: Number(body.sort_order) || 50,
    });
    return NextResponse.json({ material });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyimpan katalog bahan" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID bahan diperlukan" }, { status: 400 });
    }
    await deleteMaterial(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menghapus bahan" },
      { status: 500 }
    );
  }
}
