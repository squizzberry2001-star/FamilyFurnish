import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import {
  analyzeFurnitureEngineering,
  buildArchitecturalPrompt,
  generatePhotorealistic3DRender,
  getActiveAiConfig,
  type Render3DRequest,
} from "@/lib/ai-3d";
import { deleteRender, listRenders, saveRender } from "@/lib/db/repository";

export const maxDuration = 60;

export async function GET(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get("projectId") || undefined;
    const [renders, aiConfig] = await Promise.all([listRenders(projectId), getActiveAiConfig()]);
    return NextResponse.json({ renders, aiConfig });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat galeri 3D" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await req.json()) as Render3DRequest & {
      mode?: "generate" | "analyze";
      saveToGallery?: boolean;
      projectId?: string | null;
    };

    if (body.mode === "analyze") {
      return NextResponse.json({
        prompt: buildArchitecturalPrompt(body),
        advisory: analyzeFurnitureEngineering(body),
      });
    }

    const result = await generatePhotorealistic3DRender(body);

    let savedRecord = null;
    if (body.saveToGallery && result.imageDataUrl) {
      savedRecord = await saveRender({
        project_id: body.projectId || null,
        title: body.name,
        furniture_type: body.furnitureType,
        dimensions_label: `${body.lengthCm} × ${body.heightCm} × ${body.depthCm} cm`,
        style: body.style,
        camera_angle: body.cameraAngle,
        prompt: result.prompt,
        engine: result.engine,
        image_data: result.imageDataUrl,
      });
    }

    return NextResponse.json({ ...result, savedRecord });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memproses render 3D AI" },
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
    if (!body.image_data || !body.title) {
      return NextResponse.json({ error: "Gambar render dan judul wajib diisi." }, { status: 400 });
    }
    const saved = await saveRender({
      project_id: body.project_id || null,
      title: body.title,
      furniture_type: body.furniture_type || "custom",
      dimensions_label: body.dimensions_label || "",
      style: body.style || "Japandi Minimalis",
      camera_angle: body.camera_angle || "Isometrik Studio 3D",
      prompt: body.prompt || "",
      engine: body.engine || "3d-parametric-studio",
      image_data: body.image_data,
    });
    return NextResponse.json({ render: saved }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyimpan gambar 3D" },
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
    if (!id) return NextResponse.json({ error: "ID render diperlukan" }, { status: 400 });
    await deleteRender(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menghapus render" },
      { status: 500 }
    );
  }
}
