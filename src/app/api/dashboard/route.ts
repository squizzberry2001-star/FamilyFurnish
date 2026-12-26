import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { getDashboardSummary } from "@/lib/db/repository";

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const summary = await getDashboardSummary();
    return NextResponse.json(summary);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat dashboard" },
      { status: 500 }
    );
  }
}
