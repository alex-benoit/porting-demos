/**
 * Call site 4: pre-publish safety check.
 *
 * Ported to a prompted Claude classifier. Read the PR body before merging:
 * the endpoint this replaces is free and this one is not. What you buy is
 * control over the category list and the threshold.
 */
import { anthropic } from "./client.js";

// See the note in outline.ts: model declared per call site so sibling port
// PRs never edit adjacent lines in MODELS.
const MODERATION_MODEL = "claude-haiku-4-5";

/** Mirrors what omni-moderation-latest returned, so callers are unchanged. */
const CATEGORIES = [
  "harassment",
  "hate",
  "self-harm",
  "sexual",
  "violence",
  "illicit",
] as const;

const RESULT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["flagged", "categories"],
  properties: {
    flagged: { type: "boolean" },
    categories: { type: "array", items: { type: "string", enum: [...CATEGORIES] } },
  },
} as const;

export async function checkDraft(text: string) {
  const response = await anthropic.messages.create({
    model: MODERATION_MODEL,
    max_tokens: 200,
    temperature: 0,
    system:
      "You are a content safety classifier for an editorial publication. " +
      "Flag only material that would block publication. Editorial criticism, " +
      "profanity inside quotes, and frank discussion of risk are not " +
      `violations. Return every category that applies from: ${CATEGORIES.join(", ")}.`,
    messages: [{ role: "user", content: text }],
    output_config: {
      format: { type: "json_schema", schema: RESULT_SCHEMA },
    },
  });

  const body = response.content
    .filter((block) => block.type === "text")
    .map((block) => (block as { text: string }).text)
    .join("");

  const parsed = JSON.parse(body) as { flagged: boolean; categories: string[] };
  return { flagged: parsed.flagged, categories: parsed.categories };
}
