/**
 * FamilyFurnish Studio — Cloudflare Worker Edge Gateway
 *  - D1 Database: family-furnish (ea3c0586-af7c-4490-b8e2-9bb82f100ea5)
 *  - Workers AI Stage 1: @cf/meta/llama-3.1-8b-instruct-fp8 (ID->EN Architectural Prompt Architect)
 *  - Workers AI Stage 2: @cf/black-forest-labs/flux-2-dev (supports 3D reference image) + flux-1-schnell (8 steps)
 */

interface Env {
  DB: D1Database;
  AI: Ai;
  WORKER_SECRET: string;
}

interface QueryPayload {
  sql?: string;
  params?: unknown[];
  batch?: Array<{ sql: string; params?: unknown[] }>;
}

interface AiRenderPayload {
  prompt?: string;
  specsSummary?: string;
  customNotes?: string;
  referenceImageBase64?: string;
  useReference?: boolean;
  steps?: number;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const ARCHITECT_SYSTEM_PROMPT = `You are a senior architectural interior 3D visualization prompt engineer specializing in bespoke custom furniture.
Your job is to combine structured furniture dimensions/specs and the client's custom instructions (which may be in Indonesian or English) into ONE crisp, vivid, photorealistic English image generation prompt (90 to 135 words).

STRICT RULES:
1. TRANSLATE every Indonesian word or phrase in customNotes accurately into precise English carpentry and interior design terminology (e.g., kompor tanam = built-in flush gas hob, kisi-kisi = vertical fluted wood slats, pintu geser = sliding doors, cermin = mirror, rak sepatu = shoe rack, ambalan = floating shelves, kulkas = refrigerator, jendela = sunlit window, marmer = marble, putih doff = matte white, kayu oak = natural oak wood, bentuk L = L-shaped layout).
2. CLIENT CUSTOM INSTRUCTIONS ALWAYS TAKE TOP PRIORITY: Put every single element requested in customNotes FIRST in the opening two sentences. If customNotes changes or contradicts any default spec (shape, color, doors, drawers, placement, room elements, appliances, decor), OBEY customNotes and REMOVE the contradicting default detail.
3. Translate exact dimensions (Length x Height x Depth cm) into clear visual proportions (e.g. wide sleek cabinet, tall floor-to-ceiling wardrobe).
4. End with photorealistic Corona/V-Ray architectural photography cues, realistic wood/matte textures, clean joinery, natural lighting, no text, no watermarks, no dimensions drawn on image.
5. Output ONLY the final English prompt paragraph — no quotes, no preamble, no bullet points.`;

function base64ToBlob(dataUrlOrB64: string): Blob {
  const match = dataUrlOrB64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  const mime = match ? match[1] : "image/jpeg";
  const b64 = match ? match[2] : dataUrlOrB64;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return Response.json(
        {
          ok: true,
          service: "familyfurnish-d1-proxy",
          database: "family-furnish",
          aiPromptModel: "@cf/meta/llama-3.1-8b-instruct-fp8",
          aiImageModels: ["@cf/black-forest-labs/flux-2-dev", "@cf/black-forest-labs/flux-1-schnell"],
        },
        { headers: corsHeaders }
      );
    }

    if (request.method !== "POST") {
      return Response.json(
        { success: false, error: "Method not allowed" },
        { status: 405, headers: corsHeaders }
      );
    }

    const authHeader = request.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!env.WORKER_SECRET || token !== env.WORKER_SECRET) {
      console.log(JSON.stringify({ level: "warn", event: "unauthorized_request", path: url.pathname }));
      return Response.json(
        { success: false, error: "Unauthorized" },
        { status: 401, headers: corsHeaders }
      );
    }

    // Route 1: 2-Stage Cloudflare Workers AI 3D Render
    if (url.pathname === "/ai/render-3d") {
      try {
        const body = (await request.json()) as AiRenderPayload;
        let finalPrompt = (body.prompt ?? "").trim();

        // Stage 1: Bilingual LLM Prompt Architect (translates Indonesian customNotes & resolves conflicts)
        if (body.specsSummary || body.customNotes?.trim()) {
          try {
            const userMessage = [
              body.customNotes?.trim()
                ? `HIGHEST PRIORITY CLIENT CUSTOM INSTRUCTIONS (MUST FOLLOW EXACTLY & TRANSLATE TO ENGLISH):\n${body.customNotes.trim()}`
                : "No extra custom notes.",
              `\nBASE FURNITURE SPECIFICATIONS:\n${body.specsSummary || finalPrompt}`,
              body.useReference && body.referenceImageBase64
                ? "\nNote: Reference image 0 shows the baseline 3D geometric massing & viewing angle. Keep its proportion unless customNotes explicitly changes the shape."
                : "",
            ].join("\n");

            const llmRes = (await env.AI.run("@cf/meta/llama-3.1-8b-instruct-fp8", {
              messages: [
                { role: "system", content: ARCHITECT_SYSTEM_PROMPT },
                { role: "user", content: userMessage },
              ],
              max_tokens: 260,
              temperature: 0.35,
            })) as { response?: string };

            if (llmRes?.response && llmRes.response.trim().length > 40) {
              finalPrompt = llmRes.response.trim().replace(/^["']|["']$/g, "");
            }
          } catch (llmErr) {
            console.error(
              JSON.stringify({
                level: "warn",
                event: "prompt_architect_fallback",
                message: llmErr instanceof Error ? llmErr.message : String(llmErr),
              })
            );
          }
        }

        finalPrompt = finalPrompt.slice(0, 1950);
        if (!finalPrompt) {
          return Response.json(
            { success: false, error: "Prompt is required" },
            { status: 400, headers: corsHeaders }
          );
        }

        // Stage 2A: FLUX.2 [dev] (supports multi-reference 3D block image + superior prompt following!)
        try {
          const form = new FormData();
          form.append("prompt", finalPrompt);
          form.append("width", "1024");
          form.append("height", "768");
          form.append("steps", "20");
          if (body.useReference && body.referenceImageBase64) {
            form.append("input_image_0", base64ToBlob(body.referenceImageBase64), "ref3d.jpg");
          }

          const dummyReq = new Request("http://dummy", { method: "POST", body: form });
          const flux2Res = (await env.AI.run("@cf/black-forest-labs/flux-2-dev" as never, {
            multipart: {
              body: dummyReq.body,
              contentType: dummyReq.headers.get("content-type") || "multipart/form-data",
            },
          } as never)) as { image?: string };

          if (flux2Res?.image) {
            console.log(JSON.stringify({ level: "info", event: "ai_render_3d", model: "flux-2-dev", usedRef: Boolean(body.useReference && body.referenceImageBase64) }));
            return Response.json(
              {
                success: true,
                model: "Cloudflare FLUX.2 [dev] + Llama Prompt AI",
                compiledPrompt: finalPrompt,
                imageDataUrl: `data:image/jpeg;base64,${flux2Res.image}`,
              },
              { headers: corsHeaders }
            );
          }
        } catch (flux2Err) {
          console.error(
            JSON.stringify({
              level: "warn",
              event: "flux2_fallback_to_schnell",
              message: flux2Err instanceof Error ? flux2Err.message : String(flux2Err),
            })
          );
        }

        // Stage 2B: Fallback to FLUX.1 Schnell (12B, 8 steps max fidelity)
        const steps = Math.min(8, Math.max(4, Number(body.steps) || 8));
        const aiResult = (await env.AI.run("@cf/black-forest-labs/flux-1-schnell", {
          prompt: finalPrompt,
          steps,
        })) as { image?: string };

        if (!aiResult?.image) {
          return Response.json(
            { success: false, error: "AI model returned no image" },
            { status: 502, headers: corsHeaders }
          );
        }

        console.log(JSON.stringify({ level: "info", event: "ai_render_3d", model: "flux-1-schnell", steps }));
        return Response.json(
          {
            success: true,
            model: "Cloudflare FLUX.1 Schnell + Llama Prompt AI",
            compiledPrompt: finalPrompt,
            imageDataUrl: `data:image/jpeg;base64,${aiResult.image}`,
          },
          { headers: corsHeaders }
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : "AI render failed";
        console.error(JSON.stringify({ level: "error", event: "ai_render_error", message }));
        return Response.json(
          { success: false, error: message },
          { status: 500, headers: corsHeaders }
        );
      }
    }

    // Route 2: Cloudflare D1 Database Query / Batch
    try {
      const body = (await request.json()) as QueryPayload;

      if (body.batch && Array.isArray(body.batch)) {
        const statements = body.batch.map((item) =>
          env.DB.prepare(item.sql).bind(...(item.params ?? []))
        );
        const results = await env.DB.batch(statements);
        console.log(JSON.stringify({ level: "info", event: "d1_batch", count: statements.length }));
        return Response.json({ success: true, result: results }, { headers: corsHeaders });
      }

      if (!body.sql) {
        return Response.json(
          { success: false, error: "SQL query required" },
          { status: 400, headers: corsHeaders }
        );
      }

      const stmt = env.DB.prepare(body.sql).bind(...(body.params ?? []));
      const res = await stmt.all();
      return Response.json({ success: true, result: [res] }, { headers: corsHeaders });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Database query failed";
      console.error(JSON.stringify({ level: "error", event: "d1_error", message }));
      return Response.json(
        { success: false, error: message },
        { status: 500, headers: corsHeaders }
      );
    }
  },
};
