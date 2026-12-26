import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import {
  getProjectById,
  getSettings,
  listMaterials,
  listProjects,
  listTransactions,
} from "@/lib/db/repository";
import { buildFullExcelReport, buildImportTemplateExcel } from "@/lib/excel";
import { todayISO } from "@/lib/format";

export async function GET(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(req.url);
    const scope = (searchParams.get("scope") || "all") as
      | "all"
      | "finance"
      | "projects"
      | "project"
      | "template";
    const from = searchParams.get("from") || undefined;
    const to = searchParams.get("to") || undefined;
    const projectId = searchParams.get("projectId") || undefined;

    if (scope === "template") {
      const buf = await buildImportTemplateExcel();
      return new NextResponse(new Uint8Array(buf), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="FamilyFurnish-Template-Import-Keuangan.xlsx"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const settings = await getSettings();
    const materials = await listMaterials(true);

    let projects = [];
    let transactions = [];
    let periodLabel = "Semua Periode";
    let filename = `FamilyFurnish-Laporan-Lengkap-${todayISO()}.xlsx`;

    if (from || to) {
      periodLabel = `${from || "Awal"} s.d. ${to || "Sekarang"}`;
    }

    if (scope === "project" && projectId) {
      const single = await getProjectById(projectId);
      if (!single) {
        return NextResponse.json({ error: "Proyek tidak ditemukan" }, { status: 404 });
      }
      projects = [single];
      transactions = await listTransactions({ project_id: projectId });
      periodLabel = `Proyek ${single.code} — ${single.customer_name}`;
      filename = `FamilyFurnish-RAB-${single.code}.xlsx`;
    } else {
      projects = await listProjects({ includeItems: true });
      transactions = await listTransactions({ from, to });
      if (scope === "finance") {
        filename = `FamilyFurnish-Keuangan-${todayISO()}.xlsx`;
      } else if (scope === "projects") {
        filename = `FamilyFurnish-Pengajuan-Proyek-${todayISO()}.xlsx`;
      }
    }

    const buf = await buildFullExcelReport({
      scope: scope === "project" ? "all" : scope,
      settings,
      projects,
      transactions,
      materials,
      periodLabel,
    });

    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal membuat file Excel" },
      { status: 500 }
    );
  }
}
