/**
 * Call site 1: structured outline generation.
 *
 * Messages API + strict structured outputs. The schema is the contract the
 * rest of the pipeline depends on, so it has to survive the port intact --
 * output_config.format is what makes that guaranteed rather than hopeful.
 */
import { z } from "zod";
import { anthropic } from "./client.js";

// Declared here rather than flipped in MODELS: each call site is ported in
// its own PR, and MODELS lists every stage on consecutive lines, so editing
// it there would collide with the sibling port PRs.
const OUTLINE_MODEL = "claude-sonnet-5";

export const OutlineSchema = z.object({
  title: z.string(),
  angle: z.string(),
  sections: z.array(
    z.object({
      heading: z.string(),
      intent: z.string(),
      talkingPoints: z.array(z.string()),
      wordBudget: z.number(),
    }),
  ),
  keywords: z.array(z.string()),
});

export type Outline = z.infer<typeof OutlineSchema>;

const jsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "angle", "sections", "keywords"],
  properties: {
    title: { type: "string" },
    angle: { type: "string" },
    sections: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["heading", "intent", "talkingPoints", "wordBudget"],
        properties: {
          heading: { type: "string" },
          intent: { type: "string" },
          talkingPoints: { type: "array", items: { type: "string" } },
          wordBudget: { type: "integer" },
        },
      },
    },
    keywords: { type: "array", items: { type: "string" } },
  },
} as const;

export async function buildOutline(brief: string, targetWords = 1200): Promise<Outline> {
  const response = await anthropic.messages.create({
    model: OUTLINE_MODEL,
    system:
      "You are a magazine editor. Turn the brief into an outline whose section " +
      "word budgets sum to roughly the target length. Be specific: no section " +
      "may be named 'Introduction' or 'Conclusion' without a real angle.",
    messages: [
      { role: "user", content: `Brief:\n${brief}\n\nTarget length: ${targetWords} words.` },
    ],
    // Sonnet 5 runs longer here than gpt-5.6-sol (measured mean 1,765 output
    // tokens against 1,364) and the old 1,500 cap truncated it mid-object.
    max_tokens: 3000,
    output_config: {
      format: { type: "json_schema", schema: jsonSchema },
    },
  });

  const text = response.content
    .filter((block) => block.type === "text")
    .map((block) => (block as { text: string }).text)
    .join("");

  return OutlineSchema.parse(JSON.parse(text));
}
