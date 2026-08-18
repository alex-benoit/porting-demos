# Content Studio (TypeScript, openai SDK)

An editorial assistant: turn a brief into an outline, draft it section by
section, answer research questions against a local archive with tool calling,
and run a pre-publish moderation check.

## Run it

```bash
npm install
cp .env.example .env   # add your OPENAI_API_KEY
npm run outline -- "why gear reviews are broken"
npm run draft
npm run research -- "what have we said about base weight?"
```

## Call sites

| File | Model | Shape |
| --- | --- | --- |
| `src/outline.ts` | `gpt-5.6-sol` | **Responses API**, strict JSON schema structured output |
| `src/draft.ts` | `gpt-5.6-sol` | **chat.completions**, streaming async generator |
| `src/research.ts` | `gpt-5.6-sol` | multi-turn tool-calling loop, `tool_choice: "auto"` |
| `src/moderate.ts` | `omni-moderation-latest` | moderations endpoint |

Two different OpenAI surfaces coexist here (`responses.create` and
`chat.completions.create`) because the migration was never finished -- a port
has to recognize both.

## Notes for a port

- `src/outline.ts` parses `response.output_text` and validates with zod. The
  zod schema is the real contract; whatever produces the JSON can change.
- `src/research.ts` pushes the assistant message back verbatim and answers with
  `role: "tool"` + `tool_call_id`. Anthropic's tool blocks are shaped
  differently, so this loop needs restructuring, not a model-string swap.
- `src/models.ts` holds both the model IDs and the price table; `src/usage.ts`
  throws if a model is missing from it.
- `gpt-5.6-sol` bills at a context breakpoint ($5/$30 per 1M under 272K tokens,
  $10/$45 over) with cached input at 10%. `costOf()` in `src/usage.ts` models
  that, so any before/after cost comparison has to account for it -- a flat
  per-token swap will misprice the long-context outline calls.
