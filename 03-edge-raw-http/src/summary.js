/**
 * Call site 3: weekly expense summary, streamed straight to the client (gpt-4o).
 *
 * The Worker never buffers -- it transforms OpenAI's SSE frames into plain
 * text chunks and pipes them onward, so the port has to keep the wire format
 * the browser expects.
 */
import { postStream } from "./openai.js";

const SYSTEM = `You summarize a week of expenses for a small field team.
Lead with the total and the single largest surprise. Then at most five bullets.
Flag anything that looks like a policy violation, but do not accuse anyone.`;

export async function streamWeeklySummary(env, expenses) {
  const upstream = await postStream(env, "/chat/completions", {
    model: env.SUMMARY_MODEL,
    temperature: 0.3,
    max_tokens: 800,
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: JSON.stringify(expenses) },
    ],
  });

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";

  const transform = new TransformStream({
    transform(chunk, controller) {
      buffer += decoder.decode(chunk, { stream: true });
      const frames = buffer.split("\n\n");
      buffer = frames.pop() ?? "";

      for (const frame of frames) {
        const line = frame.split("\n").find((l) => l.startsWith("data: "));
        if (!line) continue;

        const data = line.slice(6).trim();
        if (data === "[DONE]") {
          controller.terminate();
          return;
        }

        try {
          const delta = JSON.parse(data).choices?.[0]?.delta?.content;
          if (delta) controller.enqueue(encoder.encode(delta));
        } catch {
          // Ignore keepalives and partial frames.
        }
      }
    },
  });

  return upstream.body.pipeThrough(transform);
}
