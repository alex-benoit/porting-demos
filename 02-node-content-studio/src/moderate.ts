/**
 * Call site 4: pre-publish safety check.
 *
 * A dedicated moderation endpoint with no Anthropic equivalent -- the port
 * decision here is "keep, or replace with a prompted classifier".
 */
import { openai } from "./client.js";
import { MODELS } from "./models.js";

export async function checkDraft(text: string) {
  const result = await openai.moderations.create({
    model: MODELS.moderation,
    input: text,
  });

  const first = result.results[0]!;
  return {
    flagged: first.flagged,
    categories: Object.entries(first.categories)
      .filter(([, hit]) => hit)
      .map(([name]) => name),
  };
}
