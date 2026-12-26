import { getStoredSettingValue } from "@/lib/db/repository";
import { FURNITURE_PRESETS } from "@/lib/calculator";
import {
  CAMERA_ANGLES,
  INTERIOR_STYLES,
  type DesignAdvisoryItem,
} from "@/lib/ai-3d-meta";
import type { FurnitureType } from "@/types";

export { CAMERA_ANGLES, INTERIOR_STYLES };
export type { DesignAdvisoryItem };

export interface Render3DRequest {
  name: string;
  furnitureType: FurnitureType;
  lengthCm: number;
  heightCm: number;
  depthCm: number;
  materialName: string;
  finishingName: string;
  colorTone: string;
  colorHex: string;
  doors: number;
  drawers: number;
  shelves: number;
  includeLed: boolean;
  includeMirror: boolean;
  addons: string[];
  style: string;
  cameraAngle: string;
  customNotes?: string;
}

export function analyzeFurnitureEngineering(req: Render3DRequest): DesignAdvisoryItem[] {
  const tips: DesignAdvisoryItem[] = [];

  if (req.doors > 0) {
    const doorWidth = req.lengthCm / req.doors;
    if (doorWidth > 62) {
      tips.push({
        level: "warning",
        title: `Lebar Daun Pintu Terlalu Lebar (${doorWidth.toFixed(0)} cm/pintu)`,
        detail: `Untuk mencegah engsel cepat turun dan pintu melengkung, idealnya lebar pintu 40–55 cm. Pertimbangkan menambah jumlah pintu menjadi ${Math.ceil(req.lengthCm / 50)} pintu atau memakai sistem pintu geser (sliding).`,
      });
    } else if (doorWidth < 28) {
      tips.push({
        level: "tip",
        title: `Daun Pintu Cukup Sempit (${doorWidth.toFixed(0)} cm/pintu)`,
        detail: `Mengurangi jumlah pintu menjadi ${Math.max(1, Math.floor(req.lengthCm / 45))} buah akan menghemat biaya engsel slow-motion dan membuat tampilan fasad lebih bersih.`,
      });
    } else {
      tips.push({
        level: "ok",
        title: `Proporsi Daun Pintu Ideal (${doorWidth.toFixed(0)} cm/pintu)`,
        detail: "Proporsi lebar daun pintu berada di rentang ideal 35–55 cm untuk ketahanan engsel slow-motion jangka panjang.",
      });
    }
  }

  if (req.furnitureType === "kitchen_lower") {
    if (req.heightCm < 78 || req.heightCm > 92) {
      tips.push({
        level: "warning",
        title: `Tinggi Meja Dapur (${req.heightCm} cm) di Luar Standar Ergonomis`,
        detail: "Standar ergonomi dapur Indonesia adalah 82–88 cm (termasuk top table 2–3 cm) agar nyaman saat memasak dan mencuci.",
      });
    }
    if (req.depthCm < 55) {
      tips.push({
        level: "tip",
        title: `Kedalaman Kitchen Bawah (${req.depthCm} cm) Terbatas untuk Kompor/Sink`,
        detail: "Pastikan kedalaman minimal 58–60 cm apabila menggunakan kompor tanam atau kitchen sink standar.",
      });
    }
  }

  if (req.furnitureType === "wardrobe" && req.depthCm < 55) {
    tips.push({
      level: "warning",
      title: `Kedalaman Wardrobe (${req.depthCm} cm) Kurang untuk Gantungan Baju`,
      detail: "Hanger baju dewasa membutuhkan ruang dalam minimal 52–55 cm (kedalaman total lemari 58–60 cm). Jika ruang sempit, gunakan rel gantungan tarik depan.",
    });
  }

  const remainder244 = req.lengthCm % 240;
  if (req.lengthCm > 240 && remainder244 > 0 && remainder244 <= 18) {
    tips.push({
      level: "tip",
      title: "Tips Efisiensi Potong Multipleks (122 × 244 cm)",
      detail: `Panjang ${req.lengthCm} cm hanya melebihi 1 modul lembar multipleks (240 cm) sebesar ${remainder244} cm. Menyesuaikan ke 240 cm bisa memangkas sisa potongan (waste) secara signifikan.`,
    });
  }

  if (!req.includeLed && (req.furnitureType === "kitchen_upper" || req.furnitureType === "backdrop_tv")) {
    tips.push({
      level: "tip",
      title: "Rekomendasi Tambahan LED Strip Warm 3000K",
      detail: "Penambahan LED strip tersembunyi pada kabinet atas / backdrop TV meningkatkan nilai jual estetika secara drastis dengan tambahan modal relatif kecil.",
    });
  }

  if (tips.length === 0) {
    tips.push({
      level: "ok",
      title: "Dimensi & Konstruksi Optimal",
      detail: `Proporsi ${req.lengthCm} × ${req.heightCm} × ${req.depthCm} cm sudah sangat proporsional untuk produksi workshop dengan finishing ${req.finishingName}.`,
    });
  }

  return tips;
}

export function buildArchitecturalPrompt(req: Render3DRequest): string {
  const preset = FURNITURE_PRESETS.find((p) => p.type === req.furnitureType);
  const typeLabel = preset?.label ?? req.name;

  const angleInstruction: Record<string, string> = {
    "Perspektif 3/4 Ruangan":
      "3/4 architectural interior perspective view inside a real stylish room, eye-level camera, 35mm architectural lens, natural depth of field",
    "Tampak Depan Simetris":
      "straight-on orthographic front elevation interior photograph, perfectly symmetrical architectural composition",
    "Isometrik Studio 3D":
      "clean 3D isometric studio product visualization on a minimalist warm light-grey studio plinth with soft studio global illumination, crisp edges, architectural model presentation",
    "Close-up Detail Material":
      "architectural close-up 3/4 shot highlighting joinery craftsmanship, wood grain texture, recessed handles, shadow gaps, and seamless edging",
  };

  const styleInstruction: Record<string, string> = {
    "Japandi Minimalis":
      "Japandi minimalist interior, warm limewash plaster walls, natural light oak parquet floor, soft morning sunlight casting gentle shadows, serene uncluttered atmosphere",
    "Modern Luxury":
      "modern luxury Indonesian residence interior, warm travertine stone floor, subtle brass/champagne accents, dramatic architectural cove lighting, magazine editorial photography",
    "Scandinavian Hangat":
      "bright warm Scandinavian home interior, airy daylight, soft neutral linen textiles, indoor olive plant, warm welcoming ambiance",
    "Industrial Contemporary":
      "contemporary industrial loft interior, refined microcement walls, matte black aluminum accents, warm tungsten accent lighting",
    "Tropical Resort Wood":
      "modern tropical villa interior, natural stone and warm teak wood tones, dappled tropical daylight through sheer curtains",
  };

  const parts = [
    `Ultra-photorealistic 3D architectural interior rendering of a bespoke custom-made ${typeLabel} ("${req.name}").`,
    `Exact custom dimensions and proportions: Length ${req.lengthCm} cm, Height ${req.heightCm} cm, Depth ${req.depthCm} cm (maintain accurate real-world scale relative to ceiling, floor, and nearby objects).`,
    `Structure & materials: crafted from ${req.materialName} finished with ${req.finishingName} in ${req.colorTone} tone (${req.colorHex}).`,
    `Cabinetry layout: ${req.doors > 0 ? `${req.doors} clean flush cabinet doors` : "handleless minimalist facade"}${req.drawers > 0 ? `, ${req.drawers} precision-aligned drawers` : ""}${req.shelves > 0 ? `, ${req.shelves} open display shelves with curated decor` : ""}.`,
    req.includeLed
      ? "Integrated recessed 3000K warm-white LED strip accent lighting softly illuminating shelves/countertop."
      : "",
    req.includeMirror
      ? "Incorporates sleek framed mirror / tinted fluted glass door accents."
      : "",
    req.addons.length > 0 ? `Special fitted components: ${req.addons.join(", ")}.` : "",
    `Interior styling: ${styleInstruction[req.style] ?? styleInstruction["Japandi Minimalis"]}.`,
    `Camera & lighting: ${angleInstruction[req.cameraAngle] ?? angleInstruction["Perspektif 3/4 Ruangan"]}.`,
    req.customNotes?.trim() ? `Additional client request: ${req.customNotes.trim()}.` : "",
    "Rendered with Corona Renderer / V-Ray photorealism, physically based wood & matte finish shaders, crisp joinery lines, no text, no watermarks, no distorted geometry.",
  ].filter(Boolean);

  return parts.join(" ");
}

export async function getActiveAiConfig(): Promise<{
  hasGemini: boolean;
  hasCloudflareAI: boolean;
  hasOpenAI: boolean;
  geminiKeySource: "env" | "settings" | "none";
  geminiModel: string;
  activeProvider: string;
}> {
  const envGemini = process.env.GEMINI_API_KEY?.trim() || "";
  const storedGemini = (await getStoredSettingValue("_gemini_api_key"))?.trim() || "";
  const hasGemini = Boolean(envGemini || storedGemini);
  const hasCloudflareWorkerAI = Boolean(
    process.env.CLOUDFLARE_D1_WORKER_URL && process.env.CLOUDFLARE_WORKER_SECRET
  );
  const hasCloudflareRestAI = Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN
  );
  const hasCloudflareAI = hasCloudflareWorkerAI || hasCloudflareRestAI;
  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY?.trim());
  const geminiModel =
    process.env.GEMINI_IMAGE_MODEL?.trim() ||
    (await getStoredSettingValue("_gemini_image_model"))?.trim() ||
    "gemini-2.5-flash-image";

  const activeProvider = hasGemini
    ? `Google Gemini (${geminiModel})`
    : hasCloudflareAI
      ? "Cloudflare Workers AI (FLUX.1 Schnell 12B)"
      : hasOpenAI
        ? "OpenAI (gpt-image-1)"
        : "3D Parametric Studio (Lokal)";

  return {
    hasGemini,
    hasCloudflareAI,
    hasOpenAI,
    geminiKeySource: envGemini ? "env" : storedGemini ? "settings" : "none",
    geminiModel,
    activeProvider,
  };
}

export async function generatePhotorealistic3DRender(req: Render3DRequest): Promise<{
  success: boolean;
  engine: "gemini-ai" | "cloudflare-flux-ai" | "openai-ai" | "3d-parametric-studio";
  modelUsed?: string;
  imageDataUrl?: string;
  prompt: string;
  advisory: DesignAdvisoryItem[];
  needsApiKey?: boolean;
  message?: string;
}> {
  const prompt = buildArchitecturalPrompt(req);
  const advisory = analyzeFurnitureEngineering(req);
  const diagnostics: string[] = [];

  const envGemini = process.env.GEMINI_API_KEY?.trim() || "";
  const storedGemini = (await getStoredSettingValue("_gemini_api_key"))?.trim() || "";
  const geminiKey = envGemini || storedGemini;
  const geminiModel =
    process.env.GEMINI_IMAGE_MODEL?.trim() ||
    (await getStoredSettingValue("_gemini_image_model"))?.trim() ||
    "gemini-2.5-flash-image";

  // 1. Tier 1: Google Gemini Image Generation API (Nano Banana / Imagen 3)
  if (geminiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        geminiModel
      )}:generateContent?key=${encodeURIComponent(geminiKey)}`;

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{
            content?: {
              parts?: Array<{
                inlineData?: { mimeType?: string; data?: string };
                inline_data?: { mime_type?: string; data?: string };
              }>;
            };
          }>;
        };

        const parts = data.candidates?.[0]?.content?.parts ?? [];
        for (const p of parts) {
          const inline =
            p.inlineData ??
            (p.inline_data ? { mimeType: p.inline_data.mime_type, data: p.inline_data.data } : undefined);
          if (inline?.data) {
            return {
              success: true,
              engine: "gemini-ai",
              modelUsed: geminiModel,
              imageDataUrl: `data:${inline.mimeType || "image/png"};base64,${inline.data}`,
              prompt,
              advisory,
            };
          }
        }
      }

      // Imagen 3 fallback on Gemini API
      const imagenUrl = `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(
        geminiKey
      )}`;
      const imagenRes = await fetch(imagenUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instances: [{ prompt }],
          parameters: { sampleCount: 1, aspectRatio: "16:9" },
        }),
      });
      if (imagenRes.ok) {
        const imgData = (await imagenRes.json()) as {
          predictions?: Array<{ bytesBase64Encoded?: string; mimeType?: string }>;
        };
        const pred = imgData.predictions?.[0];
        if (pred?.bytesBase64Encoded) {
          return {
            success: true,
            engine: "gemini-ai",
            modelUsed: "imagen-3.0-generate-002",
            imageDataUrl: `data:${pred.mimeType || "image/png"};base64,${pred.bytesBase64Encoded}`,
            prompt,
            advisory,
          };
        }
      }
      diagnostics.push(`Gemini HTTP ${res.status}`);
    } catch (err) {
      diagnostics.push(`Gemini: ${err instanceof Error ? err.message : "error"}`);
    }
  }

  // 2. Tier 2: Cloudflare Workers AI — FLUX.1 Schnell (12B) via Deployed Cloudflare Worker
  const workerUrl = process.env.CLOUDFLARE_D1_WORKER_URL?.trim();
  const workerSecret = process.env.CLOUDFLARE_WORKER_SECRET?.trim();
  if (workerUrl && workerSecret) {
    try {
      const endpoint = `${workerUrl.replace(/\/$/, "")}/ai/render-3d`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${workerSecret}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt, steps: 6 }),
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          success?: boolean;
          imageDataUrl?: string;
          model?: string;
        };
        if (data.success && data.imageDataUrl) {
          return {
            success: true,
            engine: "cloudflare-flux-ai",
            modelUsed: data.model || "Cloudflare FLUX.1 Schnell",
            imageDataUrl: data.imageDataUrl,
            prompt,
            advisory,
          };
        }
      }
      diagnostics.push(`Cloudflare Worker AI HTTP ${res.status}`);
    } catch (err) {
      diagnostics.push(`Cloudflare Worker AI: ${err instanceof Error ? err.message : "unreachable"}`);
    }
  }

  // 3. Tier 3: Cloudflare Workers AI Direct REST API (FLUX.1 Schnell 12B)
  const cfAcc = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const cfTok = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (cfAcc && cfTok) {
    try {
      const res = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${cfAcc}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${cfTok}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ prompt: prompt.slice(0, 2000), steps: 6 }),
          cache: "no-store",
        }
      );
      if (res.ok) {
        const data = (await res.json()) as { success?: boolean; result?: { image?: string } };
        if (data.success && data.result?.image) {
          return {
            success: true,
            engine: "cloudflare-flux-ai",
            modelUsed: "@cf/black-forest-labs/flux-1-schnell",
            imageDataUrl: `data:image/jpeg;base64,${data.result.image}`,
            prompt,
            advisory,
          };
        }
      }
      diagnostics.push(`Cloudflare REST AI HTTP ${res.status}`);
    } catch (err) {
      diagnostics.push(`Cloudflare REST AI: ${err instanceof Error ? err.message : "error"}`);
    }
  }

  // 4. Tier 4: OpenAI Images API fallback
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  if (openAiKey) {
    try {
      const res = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openAiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-image-1",
          prompt,
          size: "1536x1024",
          quality: "medium",
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { data?: Array<{ b64_json?: string }> };
        if (data.data?.[0]?.b64_json) {
          return {
            success: true,
            engine: "openai-ai",
            modelUsed: "gpt-image-1",
            imageDataUrl: `data:image/png;base64,${data.data[0].b64_json}`,
            prompt,
            advisory,
          };
        }
      }
    } catch {
      // fall through
    }
  }

  // 5. Tier 5: Instant Built-in 3D Parametric Studio HD Renderer
  return {
    success: true,
    engine: "3d-parametric-studio",
    needsApiKey: true,
    prompt,
    advisory,
    message:
      diagnostics.length > 0
        ? `Provider cloud belum dapat dijangkau (${diagnostics.join("; ")}). Menampilkan render HD dari 3D Parametric Studio lokal.`
        : "Saat ini menggunakan 3D Parametric Studio HD (offline). Saat dideploy ke Vercel dengan Cloudflare Worker, mesin AI FLUX.1 Schnell (12B) otomatis aktif gratis — atau isi GEMINI_API_KEY di Pengaturan untuk tes langsung di lokal.",
  };
}
