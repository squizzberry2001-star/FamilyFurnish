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
  referenceImageBase64?: string;
  use3DReference?: boolean;
}

// Built-in Indonesian -> English furniture & interior vocabulary dictionary for deterministic fallback
const ID_TO_EN_TERMS: Array<[RegExp, string]> = [
  [/\bbentuk\s+(?:huruf\s+)?l\b|\bl[\s-]?shape\b/gi, "L-shaped corner layout"],
  [/\bbentuk\s+(?:huruf\s+)?u\b|\bu[\s-]?shape\b/gi, "U-shaped wrap-around layout"],
  [/\bkompor\s+tanam\b/gi, "built-in flush gas stove hob"],
  [/\bkompor\b/gi, "stove cooktop"],
  [/\bcooker\s*hood\b|\bpenghisap\s+asap\b/gi, "sleek range hood extractor"],
  [/\bkulkas\b/gi, "modern refrigerator"],
  [/\bmicrowave\b|\boven\s+tanam\b/gi, "built-in oven and microwave tower"],
  [/\bwastafel\b|\bbak\s+cuci\s+piring\b|\bsink\b/gi, "undermount stainless steel kitchen sink with modern faucet"],
  [/\bpintu\s+geser\b|\bsliding\b/gi, "sliding doors"],
  [/\bpintu\s+kaca\b/gi, "aluminum-framed tinted glass doors"],
  [/\bkaca\s+riben\b|\bkaca\s+fluted\b/gi, "tinted fluted ribbed glass panels"],
  [/\bcermin\s+full\s*body\b|\bcermin\s+panjang\b/gi, "full-length framed mirror"],
  [/\bcermin\b/gi, "mirror"],
  [/\bkisi[\s-]?kisi\b/gi, "vertical fluted wooden wall slats"],
  [/\bambalan\b|\brak\s+terbuka\b/gi, "open floating wooden shelves"],
  [/\brak\s+sepatu\b/gi, "built-in shoe rack compartment"],
  [/\brak\s+buku\b/gi, "bookshelf display"],
  [/\blaci\b/gi, "drawers"],
  [/\bmeja\s+island\b|\bisland\b/gi, "center kitchen island counter"],
  [/\bmeja\s+rias\b/gi, "vanity dressing table with illuminated mirror"],
  [/\bmarmer\s+putih\b/gi, "white Carrara veined marble"],
  [/\bmarmer\s+hitam\b/gi, "black veined Nero Marquina marble"],
  [/\bmarmer\b/gi, "polished natural marble"],
  [/\bgranit\s+hitam\b/gi, "matte black Nero Assoluto granite countertop"],
  [/\bgranit\b/gi, "natural granite stone countertop"],
  [/\bputih\s+doff\b|\bputih\s+matte\b/gi, "matte off-white finish"],
  [/\bhitam\s+doff\b|\bhitam\s+matte\b/gi, "matte charcoal black finish"],
  [/\bkayu\s+jati\b/gi, "warm natural teak wood grain"],
  [/\bkayu\s+oak\b/gi, "light natural oak wood grain"],
  [/\bwalnut\b|\bcoklat\s+tua\b/gi, "rich dark walnut wood grain"],
  [/\blampu\s+led\b|\bled\b/gi, "recessed 3000K warm-white LED strip lighting"],
  [/\bjendela\s+besar\b/gi, "large floor-to-ceiling sunlit window"],
  [/\bjendela\b/gi, "bright natural window"],
  [/\btanaman\s+monstera\b/gi, "potted monstera indoor plant"],
  [/\btanaman\s+gantung\b/gi, "trailing hanging indoor greenery"],
  [/\btanaman\b/gi, "potted indoor plants"],
  [/\blantai\s+parket\b|\blantai\s+kayu\b/gi, "warm oak parquet wooden floor"],
  [/\blantai\s+keramik\b|\blantai\s+granit\b/gi, "large-format neutral porcelain tile floor"],
  [/\bdi\s+sebelah\s+kanan\b|\bsebelah\s+kanan\b/gi, "on the right side"],
  [/\bdi\s+sebelah\s+kiri\b|\bsebelah\s+kiri\b/gi, "on the left side"],
  [/\bdi\s+tengah\b/gi, "in the center"],
  [/\bdi\s+atas\b/gi, "above"],
  [/\bdi\s+bawah\b/gi, "underneath"],
  [/\bdi\s+dekat\b|\bdekat\b/gi, "next to"],
  [/\bkombinasi\b/gi, "combined with"],
  [/\bkasih\b|\btambahkan\b|\btambah\b|\bdengan\b/gi, "featuring"],
  [/\bdan\b/gi, "and"],
  [/\bwarna\b/gi, "in"],
  [/\bruang\s+tamu\b|\bliving\s+room\b/gi, "modern living room"],
  [/\bkamar\s+tidur\b|\bkamar\b/gi, "cozy master bedroom"],
  [/\bdapur\b/gi, "modern kitchen"],
  [/\bmewah\b/gi, "luxury editorial"],
  [/\bminimalis\b/gi, "clean minimalist"],
];

function translateIndonesianHints(text: string): string {
  let out = text.trim();
  for (const [pattern, replacement] of ID_TO_EN_TERMS) {
    out = out.replace(pattern, replacement);
  }
  return out;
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

export function buildSpecsSummary(req: Render3DRequest): string {
  const preset = FURNITURE_PRESETS.find((p) => p.type === req.furnitureType);
  return [
    `Furniture Type: ${preset?.label ?? req.name} ("${req.name}")`,
    `Dimensions: Length ${req.lengthCm} cm × Height ${req.heightCm} cm × Depth ${req.depthCm} cm`,
    `Material & Finish: ${req.materialName}, ${req.finishingName}, color tone ${req.colorTone} (${req.colorHex})`,
    `Cabinetry details: ${req.doors} doors, ${req.drawers} drawers, ${req.shelves} open shelves`,
    `Lighting & glass: ${req.includeLed ? "Warm 3000K recessed LED strips" : "No LED"}${req.includeMirror ? ", framed mirror / fluted glass accent" : ""}`,
    req.addons.length > 0 ? `Special fitted addons: ${req.addons.join(", ")}` : "",
    `Interior style: ${req.style}`,
    `Camera angle: ${req.cameraAngle}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Deterministic prompt compiler with FRONT-LOADED customNotes (highest token weight!)
 * Used directly when no LLM translator is available, or as baseline fallback.
 */
export function buildArchitecturalPrompt(req: Render3DRequest): string {
  const preset = FURNITURE_PRESETS.find((p) => p.type === req.furnitureType);
  const typeLabel = preset?.label ?? req.name;

  const angleMap: Record<string, string> = {
    "Perspektif 3/4 Ruangan": "3/4 interior architectural perspective, 35mm lens, natural depth of field",
    "Tampak Depan Simetris": "straight-on symmetrical front elevation architectural photograph",
    "Isometrik Studio 3D": "clean 3D isometric studio architectural model presentation on minimalist warm plinth",
    "Close-up Detail Material": "architectural close-up 3/4 shot highlighting joinery, wood grain, and sleek hardware",
  };

  const styleMap: Record<string, string> = {
    "Japandi Minimalis": "Japandi minimalist interior, warm limewash plaster walls, light oak floor, soft morning sunlight",
    "Modern Luxury": "modern luxury interior, travertine stone floor, warm brass accents, architectural cove lighting",
    "Scandinavian Hangat": "bright warm Scandinavian home interior, airy daylight, neutral linen textures",
    "Industrial Contemporary": "contemporary industrial interior, smooth microcement walls, matte black accents, warm tungsten glow",
    "Tropical Resort Wood": "modern tropical villa interior, natural stone, warm teak wood, dappled sunlight",
  };

  const translatedCustom = req.customNotes?.trim()
    ? translateIndonesianHints(req.customNotes)
    : "";

  // FRONT-LOAD user's customNotes right in sentence #1 so diffusion models prioritize it!
  const opening = translatedCustom
    ? `Ultra-photorealistic 3D architectural interior rendering of a custom-built ${typeLabel}, specifically designed with: ${translatedCustom}.`
    : `Ultra-photorealistic 3D architectural interior rendering of a bespoke custom-made ${typeLabel} ("${req.name}").`;

  const parts = [
    opening,
    `Proportional dimensions: ${req.lengthCm} cm wide × ${req.heightCm} cm tall × ${req.depthCm} cm deep.`,
    `Crafted with ${req.materialName} and ${req.finishingName} in ${req.colorTone} tone, ${req.doors > 0 ? `${req.doors} flush doors` : "handleless minimalist facade"}${req.drawers > 0 ? `, ${req.drawers} drawers` : ""}${req.shelves > 0 ? `, ${req.shelves} open shelves` : ""}.`,
    req.includeLed ? "Integrated warm 3000K recessed LED accent lighting." : "",
    req.includeMirror ? "Includes sleek framed mirror or tinted fluted glass door panel." : "",
    req.addons.length > 0 ? `Fitted with ${req.addons.join(", ")}.` : "",
    `${styleMap[req.style] ?? styleMap["Japandi Minimalis"]}.`,
    `${angleMap[req.cameraAngle] ?? angleMap["Perspektif 3/4 Ruangan"]}.`,
    "Corona Renderer V-Ray 8K photorealism, crisp wood joinery, no text, no watermarks, no measurement labels.",
  ].filter(Boolean);

  return parts.join(" ");
}

function getGoogleEndpoint(apiKey: string, model: string, method: "generateContent" | "predict"): string {
  // Google Cloud Vertex AI Express Mode keys start with "AQ."
  if (apiKey.startsWith("AQ.")) {
    return `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(
      model
    )}:${method}?key=${encodeURIComponent(apiKey)}`;
  }
  // Standard Google AI Studio Gemini keys ("AIza...")
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:${method}?key=${encodeURIComponent(apiKey)}`;
}

async function compilePromptWithGeminiLLM(apiKey: string, req: Render3DRequest): Promise<string | null> {
  try {
    const url = getGoogleEndpoint(apiKey, "gemini-2.5-flash", "generateContent");
    const systemText =
      "You are an expert architectural 3D interior prompt engineer. Combine the furniture dimensions/specs and the user's custom instructions (which may be in Indonesian) into ONE concise, vivid photorealistic English prompt (90–130 words). CRITICAL: Translate ALL Indonesian custom instructions accurately into English, place EVERY custom instruction FIRST with highest priority, resolve any contradictions in favor of the custom instructions, and output ONLY the final English prompt with zero quotes or markdown.";
    const userText = [
      req.customNotes?.trim()
        ? `PRIORITY USER CUSTOM INSTRUCTIONS (MUST OBEY & TRANSLATE):\n${req.customNotes.trim()}`
        : "No extra instructions.",
      `\nBASE FURNITURE SPECS:\n${buildSpecsSummary(req)}`,
    ].join("\n");

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: `${systemText}\n\n${userText}` }] }],
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text)
      .filter(Boolean)
      .join(" ")
      .trim();
    return text && text.length > 40 ? text.replace(/^["']|["']$/g, "") : null;
  } catch {
    return null;
  }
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
      ? "Cloudflare Workers AI (FLUX.2 + Llama Prompt AI)"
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
  const fallbackPrompt = buildArchitecturalPrompt(req);
  const specsSummary = buildSpecsSummary(req);
  const advisory = analyzeFurnitureEngineering(req);
  const diagnostics: string[] = [];

  const envGemini = process.env.GEMINI_API_KEY?.trim() || "";
  const storedGemini = (await getStoredSettingValue("_gemini_api_key"))?.trim() || "";
  const geminiKey = envGemini || storedGemini;
  const geminiModel =
    process.env.GEMINI_IMAGE_MODEL?.trim() ||
    (await getStoredSettingValue("_gemini_image_model"))?.trim() ||
    "gemini-2.5-flash-image";

  // 1. Tier 1: Google Gemini Image API (auto-supports AI Studio "AIza*" AND Vertex AI Express "AQ.*")
  if (geminiKey) {
    try {
      // Stage 1: Bilingual LLM Prompt Architect translates Indonesian customNotes & resolves conflicts
      const llmPrompt = (await compilePromptWithGeminiLLM(geminiKey, req)) || fallbackPrompt;
      const url = getGoogleEndpoint(geminiKey, geminiModel, "generateContent");

      const requestParts: Array<Record<string, unknown>> = [];
      if (req.use3DReference && req.referenceImageBase64) {
        const match = req.referenceImageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
        if (match) {
          requestParts.push({
            inlineData: { mimeType: match[1], data: match[2] },
          });
          requestParts.push({
            text: `Transform this 3D geometric block massing into an ultra-photorealistic architectural interior photograph while STRICTLY applying ALL instructions below (override block shape/color whenever requested in the instructions):\n\n${llmPrompt}`,
          });
        } else {
          requestParts.push({ text: llmPrompt });
        }
      } else {
        requestParts.push({ text: llmPrompt });
      }

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: requestParts }],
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
            (p.inline_data
              ? { mimeType: p.inline_data.mime_type, data: p.inline_data.data }
              : undefined);
          if (inline?.data) {
            return {
              success: true,
              engine: "gemini-ai",
              modelUsed: `Google ${geminiModel} + Prompt AI`,
              imageDataUrl: `data:${inline.mimeType || "image/png"};base64,${inline.data}`,
              prompt: llmPrompt,
              advisory,
            };
          }
        }
      } else {
        const errJson = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        const reason = errJson?.error?.message || `HTTP ${res.status}`;
        diagnostics.push(`Google Gemini (${reason})`);
      }

      // Secondary fallback: Imagen 3 predict endpoint (only if auth didn't 401/403)
      if (res.status !== 401 && res.status !== 403) {
        const imagenUrl = getGoogleEndpoint(geminiKey, "imagen-3.0-generate-002", "predict");
        const imagenRes = await fetch(imagenUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            instances: [{ prompt: llmPrompt }],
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
              modelUsed: "Google Imagen 3 + Prompt AI",
              imageDataUrl: `data:${pred.mimeType || "image/png"};base64,${pred.bytesBase64Encoded}`,
              prompt: llmPrompt,
              advisory,
            };
          }
        }
      }
    } catch (err) {
      diagnostics.push(`Google Gemini: ${err instanceof Error ? err.message : "error"}`);
    }
  }

  // 2. Tier 2: Cloudflare Workers AI 2-Stage Pipeline (Llama 3.1 Bilingual Translator + FLUX.2 [dev] / FLUX.1 Schnell)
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
        body: JSON.stringify({
          prompt: fallbackPrompt,
          specsSummary,
          customNotes: req.customNotes ?? "",
          referenceImageBase64: req.use3DReference ? req.referenceImageBase64 : undefined,
          useReference: Boolean(req.use3DReference),
          steps: 8,
        }),
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          success?: boolean;
          imageDataUrl?: string;
          model?: string;
          compiledPrompt?: string;
        };
        if (data.success && data.imageDataUrl) {
          return {
            success: true,
            engine: "cloudflare-flux-ai",
            modelUsed: data.model || "Cloudflare FLUX.2 + Llama Prompt AI",
            imageDataUrl: data.imageDataUrl,
            prompt: data.compiledPrompt || fallbackPrompt,
            advisory,
            message:
              diagnostics.length > 0
                ? `Berhasil dirender via Cloudflare AI (catatan: ${diagnostics.join("; ")}).`
                : undefined,
          };
        }
      }
      diagnostics.push(`Cloudflare Worker AI HTTP ${res.status}`);
    } catch (err) {
      diagnostics.push(`Cloudflare Worker AI: ${err instanceof Error ? err.message : "unreachable"}`);
    }
  }

  // 3. Tier 3: Cloudflare Workers AI Direct REST API (Llama 3.1 + FLUX.1 Schnell 8 steps)
  const cfAcc = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const cfTok = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (cfAcc && cfTok) {
    try {
      let promptToUse = fallbackPrompt;
      // Translate Indonesian customNotes via Llama 3.1 REST
      try {
        const llmRes = await fetch(
          `https://api.cloudflare.com/client/v4/accounts/${cfAcc}/ai/run/@cf/meta/llama-3.1-8b-instruct-fp8`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${cfTok}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messages: [
                {
                  role: "system",
                  content:
                    "Translate all Indonesian custom furniture instructions into vivid English architectural interior terms, prioritize user custom instructions FIRST, resolve conflicts, and output ONE 110-word photorealistic English prompt only.",
                },
                {
                  role: "user",
                  content: `CUSTOM INSTRUCTIONS: ${req.customNotes || "none"}\nBASE SPECS:\n${specsSummary}`,
                },
              ],
              max_tokens: 240,
            }),
          }
        );
        if (llmRes.ok) {
          const llmJson = (await llmRes.json()) as { result?: { response?: string } };
          if (llmJson.result?.response && llmJson.result.response.trim().length > 40) {
            promptToUse = llmJson.result.response.trim();
          }
        }
      } catch {
        // continue with fallbackPrompt
      }

      const res = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${cfAcc}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${cfTok}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ prompt: promptToUse.slice(0, 1950), steps: 8 }),
          cache: "no-store",
        }
      );
      if (res.ok) {
        const data = (await res.json()) as { success?: boolean; result?: { image?: string } };
        if (data.success && data.result?.image) {
          return {
            success: true,
            engine: "cloudflare-flux-ai",
            modelUsed: "Cloudflare FLUX.1 Schnell + Llama Prompt AI",
            imageDataUrl: `data:image/jpeg;base64,${data.result.image}`,
            prompt: promptToUse,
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
          prompt: fallbackPrompt,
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
            modelUsed: "OpenAI gpt-image-1",
            imageDataUrl: `data:image/png;base64,${data.data[0].b64_json}`,
            prompt: fallbackPrompt,
            advisory,
          };
        }
      }
    } catch {
      // fall through
    }
  }

  // 5. Tier 5: Local Parametric Studio Fallback with explicit diagnostic
  return {
    success: true,
    engine: "3d-parametric-studio",
    needsApiKey: true,
    prompt: fallbackPrompt,
    advisory,
    message:
      diagnostics.length > 0
        ? `Render Cloud AI gagal (${diagnostics.join(" | ")}). Menampilkan 3D Parametric Studio lokal — instruksi tambahan teks hanya dirender penuh saat provider Cloud AI (Google AI Studio / Cloudflare Workers AI) aktif.`
        : "Saat ini menggunakan 3D Parametric Studio lokal (offline) sehingga instruksi tambahan teks belum dirender menjadi foto ruangan. Aktifkan Cloudflare Worker di Vercel atau masukkan Google AI Studio API Key (AIza...) aktif di Pengaturan.",
  };
}
