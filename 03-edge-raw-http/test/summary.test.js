/**
 * Offline test: stubs global fetch with a canned SSE body and checks that the
 * Worker's transform yields the concatenated deltas. No API key needed.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { streamWeeklySummary } from "../src/summary.js";

const FRAMES = [
  'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Total: "}}',
  'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"$2,330.25"}}',
  'event: message_stop\ndata: {"type":"message_stop"}',
];

function sseResponse(frames) {
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    start(controller) {
      for (const frame of frames) controller.enqueue(encoder.encode(`${frame}\n\n`));
      controller.close();
    },
  });
  return new Response(body, { status: 200 });
}

test("streams deltas as plain text and stops at message_stop", async () => {
  const original = globalThis.fetch;
  let capturedBody;

  globalThis.fetch = async (_url, init) => {
    capturedBody = JSON.parse(init.body);
    return sseResponse(FRAMES);
  };

  try {
    const env = { ANTHROPIC_API_KEY: "test", CLAUDE_SUMMARY_MODEL: "claude-haiku-4-5" };
    const stream = await streamWeeklySummary(env, [{ merchant: "Ridge Diner", amount: 214.9 }]);

    let out = "";
    const decoder = new TextDecoder();
    for await (const chunk of stream) out += decoder.decode(chunk, { stream: true });

    assert.equal(out, "Total: $2,330.25");
    assert.equal(capturedBody.model, "claude-haiku-4-5");
    assert.equal(capturedBody.stream, true);
  } finally {
    globalThis.fetch = original;
  }
});

test("surfaces upstream errors with status", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response("rate limited", { status: 429 });

  try {
    await assert.rejects(
      streamWeeklySummary(
        { ANTHROPIC_API_KEY: "test", CLAUDE_SUMMARY_MODEL: "claude-haiku-4-5" },
        [{ amount: 1 }],
      ),
      /openai returned 429/,
    );
  } finally {
    globalThis.fetch = original;
  }
});
