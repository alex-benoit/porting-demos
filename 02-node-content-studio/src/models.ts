/**
 * Model selection for each stage of the studio.
 *
 * Everything except moderation runs on one model; the stages differ in how
 * they call it, not in which model they call.
 */
export const MODELS = {
  outline: "gpt-5.6-sol",
  draft: "gpt-5.6-sol",
  research: "gpt-5.6-sol",
  moderation: "omni-moderation-latest",
} as const;

export type Stage = keyof typeof MODELS;

/**
 * USD per 1M tokens, as of August 2026.
 *
 * gpt-5.6-sol is priced at a breakpoint: requests whose context exceeds
 * `breakpointTokens` bill at the higher `long` rate for the whole request.
 * Cached input reads bill at 10% of the input rate.
 */
export type Price = {
  input: number;
  output: number;
  breakpointTokens?: number;
  long?: { input: number; output: number };
};

export const PRICING: Record<string, Price> = {
  "gpt-5.6-sol": {
    input: 5.0,
    output: 30.0,
    breakpointTokens: 272_000,
    long: { input: 10.0, output: 45.0 },
  },
  "omni-moderation-latest": { input: 0, output: 0 },
  // Claude models are flat per-token across the full 1M window -- no context
  // breakpoint. Cache reads are 10% of input, which CACHED_INPUT_DISCOUNT
  // already models. Both are registered in every port branch so this edit is
  // byte-identical and the branches merge in any order.
  "claude-sonnet-5": { input: 2.0, output: 10.0 },
  "claude-haiku-4-5": { input: 1.0, output: 5.0 },
};

export const CACHED_INPUT_DISCOUNT = 0.1;
