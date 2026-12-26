import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { dbQuery, getDbMode, initializeSchemaAndSeed } from "@/lib/db";

export async function POST(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await req.json().catch(() => ({}))) as { seedSample?: boolean };
    const result = await initializeSchemaAndSeed({
      forceSeedSample: Boolean(body.seedSample),
    });
    const ping = await dbQuery<{ ok: number }>("SELECT 1 as ok");
    return NextResponse.json({
      ok: true,
      dbMode: getDbMode(),
      ping: ping[0]?.ok === 1,
      ...result,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        dbMode: getDbMode(),
        error: err instanceof Error ? err.message : "Koneksi database gagal",
      },
      { status: 500 }
    );
  }
}
