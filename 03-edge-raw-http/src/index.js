/**
 * receipt-worker
 *
 *   POST /receipt    { imageDataUrl }        -> structured receipt JSON
 *   POST /memo       multipart: file=<audio> -> transcript
 *   POST /summary    { expenses: [...] }     -> streamed text/plain
 *   GET  /health                             -> ok
 */
import { extractReceipt } from "./receipt.js";
import { transcribeMemo } from "./memo.js";
import { streamWeeklySummary } from "./summary.js";
import { UpstreamError } from "./openai.js";

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    try {
      if (request.method === "GET" && pathname === "/health") {
        return json({
          ok: true,
          models: {
            vision: env.VISION_MODEL,
            summary: env.SUMMARY_MODEL,
            transcribe: env.TRANSCRIBE_MODEL,
            claudeVision: env.CLAUDE_VISION_MODEL,
            claudeSummary: env.CLAUDE_SUMMARY_MODEL,
            claudeMemo: env.CLAUDE_MEMO_MODEL,
          },
        });
      }

      if (request.method !== "POST") {
        return json({ error: "method not allowed" }, 405);
      }

      switch (pathname) {
        case "/receipt": {
          const { imageDataUrl } = await request.json();
          if (!imageDataUrl?.startsWith("data:image/")) {
            return json({ error: "imageDataUrl must be a data:image/... URL" }, 400);
          }
          return json(await extractReceipt(env, imageDataUrl));
        }

        case "/memo": {
          const form = await request.formData();
          const file = form.get("file");
          if (!file) return json({ error: "missing file field" }, 400);
          return json(await transcribeMemo(env, file, file.name));
        }

        case "/summary": {
          const { expenses } = await request.json();
          if (!Array.isArray(expenses) || expenses.length === 0) {
            return json({ error: "expenses must be a non-empty array" }, 400);
          }
          const stream = await streamWeeklySummary(env, expenses);
          return new Response(stream, {
            headers: {
              "Content-Type": "text/plain; charset=utf-8",
              "Cache-Control": "no-store",
            },
          });
        }

        default:
          return json({ error: "not found" }, 404);
      }
    } catch (error) {
      if (error instanceof UpstreamError) {
        return json({ error: error.message }, error.status === 429 ? 429 : 502);
      }
      return json({ error: String(error) }, 500);
    }
  },
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
