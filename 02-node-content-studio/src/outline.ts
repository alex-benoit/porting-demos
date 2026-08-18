/**
 * Call site 1: structured outline generation.
 *
 * Responses API + JSON schema structured outputs. The schema is the contract
 * the rest of the pipeline depends on, so it has to survive any port intact.
 */
import { z } from "zod";
import { openai } from "./client.js";
import { MODELS } from "./models.js";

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
  const response = await openai.responses.create({
    model: MODELS.outline,
    instructions:
      "You are a magazine editor. Turn the brief into an outline whose section " +
      "word budgets sum to roughly the target length. Be specific: no section " +
      "may be named 'Introduction' or 'Conclusion' without a real angle.",
    input: `Brief:\n${brief}\n\nTarget length: ${targetWords} words.`,
    max_output_tokens: 1500,
    text: {
      format: {
        type: "json_schema",
        name: "outline",
        strict: true,
        schema: jsonSchema,
      },
    },
  });

  return OutlineSchema.parse(JSON.parse(response.output_text));
}
