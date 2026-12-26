/**
 * FamilyFurnish Studio — Cloudflare Worker Edge Gateway (D1 Database + Workers AI FLUX.1 3D Renderer)
 * Bound directly to:
 *  - D1: family-furnish (ea3c0586-af7c-4490-b8e2-9bb82f100ea5)
 *  - AI: Cloudflare Workers AI (@cf/black-forest-labs/flux-1-schnell)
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
  steps?: number;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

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
          aiModel: "@cf/black-forest-labs/flux-1-schnell",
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

    // Route 1: Cloudflare Workers AI Photorealistic 3D Furniture Render (FLUX.1 Schnell 12B)
    if (url.pathname === "/ai/render-3d") {
      try {
        const body = (await request.json()) as AiRenderPayload;
        const prompt = (body.prompt ?? "").trim().slice(0, 2000);
        if (!prompt) {
          return Response.json(
            { success: false, error: "Prompt is required" },
            { status: 400, headers: corsHeaders }
          );
        }

        const steps = Math.min(8, Math.max(4, Number(body.steps) || 6));
        const aiResult = (await env.AI.run("@cf/black-forest-labs/flux-1-schnell", {
          prompt,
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
            model: "@cf/black-forest-labs/flux-1-schnell",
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
