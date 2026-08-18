/** Token accounting shared by the CLI's --usage flag. */
import { PRICING, CACHED_INPUT_DISCOUNT } from "./models.js";

export type Usage = {
  model: string;
  input: number;
  output: number;
  /** Portion of `input` served from the prompt cache. */
  cachedInput?: number;
};

export function costOf({ model, input, output, cachedInput = 0 }: Usage): number {
  const price = PRICING[model];
  if (!price) {
    throw new Error(
      `no price on file for ${model} -- add it to PRICING in models.ts. ` +
        "A call site was repointed and the price table was not updated.",
    );
  }

  const overBreakpoint =
    price.breakpointTokens !== undefined && input + output > price.breakpointTokens;
  const rate = overBreakpoint && price.long ? price.long : price;

  const freshInput = Math.max(0, input - cachedInput);
  const inputCost = freshInput * rate.input + cachedInput * rate.input * CACHED_INPUT_DISCOUNT;

  return (inputCost + output * rate.output) / 1_000_000;
}

export function summarize(runs: Usage[]): string {
  const lines = runs.map(
    (r) => `  ${r.model.padEnd(24)} ${r.input}in/${r.output}out  $${costOf(r).toFixed(4)}`,
  );
  const total = runs.reduce((sum, r) => sum + costOf(r), 0);
  return [...lines, `  ${"total".padEnd(24)} $${total.toFixed(4)}`].join("\n");
}
