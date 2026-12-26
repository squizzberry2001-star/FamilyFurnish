import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { createProject, listProjects } from "@/lib/db/repository";

export async function GET(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") ?? undefined;
    const search = searchParams.get("search") ?? undefined;
    const includeItems = searchParams.get("includeItems") === "1";

    const projects = await listProjects({ status, search, includeItems });
    return NextResponse.json({ projects });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat proyek" },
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
    if (!body.title?.trim() || !body.customer_name?.trim()) {
      return NextResponse.json(
        { error: "Judul proyek dan nama customer wajib diisi." },
        { status: 400 }
      );
    }
    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        { error: "Minimal tambahkan 1 item mebel custom pada pengajuan." },
        { status: 400 }
      );
    }

    const created = await createProject(body);
    return NextResponse.json({ project: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal membuat pengajuan proyek" },
      { status: 500 }
    );
  }
}
