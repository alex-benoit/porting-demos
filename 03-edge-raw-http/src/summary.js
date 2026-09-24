/**
 * Call site 3: weekly expense summary, streamed straight to the client (claude-haiku-4-5).
 *
 * The Worker never buffers -- it transforms the upstream SSE frames into plain
 * text chunks and pipes them onward. The wire format the browser sees is
 * unchanged; only the frame parsing changes. Anthropic sends typed events
 * (content_block_delta carrying delta.text) and has no [DONE] sentinel, so
 * termination keys off message_stop instead.
 */
import { postStream } from "./anthropic.js";

const SYSTEM = `You summarize a week of expenses for a small field team.
Lead with the total and the single largest surprise. Then at most five bullets.
Flag anything that looks like a policy violation, but do not accuse anyone.`;

export async function streamWeeklySummary(env, expenses) {
  const upstream = await postStream(env, "/messages", {
    model: env.CLAUDE_SUMMARY_MODEL,
    temperature: 0.3,
    max_tokens: 800,
    system: SYSTEM,
    messages: [{ role: "user", content: JSON.stringify(expenses) }],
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

        try {
          const event = JSON.parse(data);

          if (event.type === "message_stop") {
            controller.terminate();
            return;
          }

          if (event.type === "content_block_delta" && event.delta?.type === "text_delta") {
            const delta = event.delta.text;
            if (delta) controller.enqueue(encoder.encode(delta));
          }
        } catch {
          // Ignore keepalives and partial frames.
        }
      }
    },
  });

  return upstream.body.pipeThrough(transform);
}
