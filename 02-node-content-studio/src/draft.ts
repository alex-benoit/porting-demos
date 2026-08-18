/**
 * Call site 2: section drafting, streamed to stdout.
 *
 * Same model as the outline stage. The AsyncGenerator contract is what
 * callers depend on, so it is preserved exactly; only the event shape
 * underneath it changes.
 */
import { anthropic } from "./client.js";

// See the note in outline.ts: model declared per call site so sibling port
// PRs never edit adjacent lines in MODELS.
const DRAFT_MODEL = "claude-sonnet-5";
import type { Outline } from "./outline.js";

export async function* draftSection(
  outline: Outline,
  sectionIndex: number,
): AsyncGenerator<string> {
  const section = outline.sections[sectionIndex];
  if (!section) throw new Error(`no section at index ${sectionIndex}`);

  const stream = anthropic.messages.stream({
    model: DRAFT_MODEL,
    temperature: 0.7,
    max_tokens: 1200,
    system:
      "Write in clear, concrete prose. Active voice. No throat-clearing " +
      "openers. Never use the words 'delve', 'tapestry', or 'landscape'.",
    messages: [
      {
        role: "user",
        content: [
          `Article: ${outline.title}`,
          `Angle: ${outline.angle}`,
          `Section: ${section.heading} (${section.wordBudget} words)`,
          `Intent: ${section.intent}`,
          `Cover these points:\n- ${section.talkingPoints.join("\n- ")}`,
        ].join("\n\n"),
      },
    ],
  });

  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      if (event.delta.text) yield event.delta.text;
    }
  }
}

export async function draftAll(outline: Outline): Promise<string[]> {
  const sections: string[] = [];
  for (let i = 0; i < outline.sections.length; i++) {
    let text = "";
    for await (const token of draftSection(outline, i)) text += token;
    sections.push(text);
  }
  return sections;
}
