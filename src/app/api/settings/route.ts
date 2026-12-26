import { NextResponse } from "next/server";
import { isAuthenticated, isAuthEnabled } from "@/lib/auth";
import { getDbMode } from "@/lib/db";
import { getSettings, setStoredSettingValue, updateSettings } from "@/lib/db/repository";
import { getActiveAiConfig } from "@/lib/ai-3d";

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const [settings, aiConfig] = await Promise.all([getSettings(), getActiveAiConfig()]);
    return NextResponse.json({
      settings,
      system: {
        dbMode: getDbMode(),
        authEnabled: isAuthEnabled(),
        ai: aiConfig,
        cloudflareConfigured:
          Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_DATABASE_ID && process.env.CLOUDFLARE_API_TOKEN) ||
          Boolean(process.env.CLOUDFLARE_D1_WORKER_URL),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat pengaturan" },
      { status: 500 }
    );
  }
}

export async function PUT(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const { geminiApiKey, geminiImageModel, ...workshopFields } = body;

    const updated = await updateSettings(workshopFields);

    if (typeof geminiApiKey === "string") {
      await setStoredSettingValue("_gemini_api_key", geminiApiKey.trim());
    }
    if (typeof geminiImageModel === "string" && geminiImageModel.trim()) {
      await setStoredSettingValue("_gemini_image_model", geminiImageModel.trim());
    }

    const aiConfig = await getActiveAiConfig();
    return NextResponse.json({ settings: updated, ai: aiConfig });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyimpan pengaturan" },
      { status: 500 }
    );
  }
}
