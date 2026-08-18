/**
 * Call site 2: section drafting, streamed to stdout.
 *
 * Same model as the outline stage, but on the older chat.completions surface
 * -- this codebase migrated to Responses incrementally and never finished.
 */
import { openai } from "./client.js";
import { MODELS } from "./models.js";
import type { Outline } from "./outline.js";

export async function* draftSection(
  outline: Outline,
  sectionIndex: number,
): AsyncGenerator<string> {
  const section = outline.sections[sectionIndex];
  if (!section) throw new Error(`no section at index ${sectionIndex}`);

  const stream = await openai.chat.completions.create({
    model: MODELS.draft,
    stream: true,
    temperature: 0.7,
    max_tokens: 1200,
    messages: [
      {
        role: "system",
        content:
          "Write in clear, concrete prose. Active voice. No throat-clearing " +
          "openers. Never use the words 'delve', 'tapestry', or 'landscape'.",
      },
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

  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content;
    if (delta) yield delta;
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
