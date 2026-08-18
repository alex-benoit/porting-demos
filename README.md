# porting-demos

Four small, self-contained projects that call OpenAI's APIs in deliberately
different ways. They exist as fixtures for a "port to Claude" tool: something
that walks a repo, finds every model call site, and opens one PR per call site
proposing an Anthropic equivalent with cost and behavior tradeoffs spelled out.

Nothing here is a real product. The code runs, the tests that don't need a key
pass offline, and the model calls work if you supply `OPENAI_API_KEY`.

## The projects

| | Project | Language | Surface | Model | Price /1M |
| --- | --- | --- | --- | --- | --- |
| 1 | [`01-python-support-triage`](01-python-support-triage) | Python | `openai` SDK, sync | `gpt-5.4-nano` (+ `text-embedding-3-small`) | $0.20 / $1.25 |
| 2 | [`02-node-content-studio`](02-node-content-studio) | TypeScript | `openai` SDK, Responses **and** chat.completions | `gpt-5.6-sol` (+ `omni-moderation-latest`) | $5 / $30, $10 / $45 over 272K |
| 3 | [`03-edge-raw-http`](03-edge-raw-http) | JavaScript | raw `fetch`, no SDK, Cloudflare Worker | `gpt-4o` (+ `whisper-1`) | $2.50 / $10 |
| 4 | [`04-python-poem-cli`](04-python-poem-cli) | Python | `openai` SDK, sync CLI | `gpt-4o` | $2.50 / $10 |

Each project standardizes on **one** chat model, so a per-project port is a
single model decision evaluated against several very different call shapes.
Prices are August 2026 list rates.

Each directory is independently runnable and has its own README, dependencies,
and `.env` example. Split any of them into its own repo by copying the folder.

## Why they differ

The four projects were built to stress different parts of a port, not to show
four flavors of the same call. The fourth is deliberately much simpler: a
single dynamic-topic poem call with no app framework around it.

- **Where the model ID lives.** Project 1 spreads it across env-var defaults,
  module constants, and a price table. Project 2 centralizes it in
  `src/models.ts`. Project 3 keeps it out of the source entirely -- it arrives
  from `wrangler.toml` `[vars]` as `env.VISION_MODEL`.
- **Which price shape.** Flat per-token (`gpt-5.4-nano`, `gpt-4o`) versus a
  context breakpoint plus cache discount (`gpt-5.6-sol`). A cost comparison
  that assumes flat pricing gets project 2 wrong.
- **One model, many call shapes.** Because each project pins a single model,
  the same string appears at call sites with different temperatures, token
  budgets, reasoning efforts, and streaming behavior. A port keyed off the
  model string alone will collapse them into one decision.
- **Which API surface.** Chat completions, the Responses API, embeddings,
  moderations, audio transcriptions, and hand-written HTTP all appear.
- **Which capabilities.** Streaming (SDK-level and raw SSE), JSON mode, strict
  JSON schemas, multi-turn tool calling, vision, reasoning-effort controls.
- **What has no Anthropic equivalent.** Embeddings, moderation, and audio
  transcription each appear once, so a good port has to be willing to answer
  "leave this alone" instead of swapping a string.

## Call site inventory

13 call sites total, which is 13 PRs if the tool opens one per site.

| # | Call site | Model | Notable |
| --- | --- | --- | --- |
| 1 | `01/support_triage/classify.py` | `gpt-5.4-nano` | JSON mode, `temperature=0`, high volume |
| 2 | `01/support_triage/retrieve.py` | `text-embedding-3-small` | embeddings; no direct equivalent |
| 3 | `01/support_triage/draft.py` | `gpt-5.4-nano` | streaming + non-streaming variants |
| 4 | `01/support_triage/escalate.py` | `gpt-5.4-nano` | `developer` role, `reasoning_effort="high"`, `max_completion_tokens` |
| 5 | `02/src/outline.ts` | `gpt-5.6-sol` | Responses API, strict JSON schema |
| 6 | `02/src/draft.ts` | `gpt-5.6-sol` | chat.completions streaming generator |
| 7 | `02/src/research.ts` | `gpt-5.6-sol` | tool-calling loop, `tool_call_id` plumbing |
| 8 | `02/src/moderate.ts` | `omni-moderation-latest` | moderations; no direct equivalent |
| 9 | `03/src/receipt.js` | `gpt-4o` | vision, base64 data URL, strict schema |
| 10 | `03/src/memo.js` | `whisper-1` | multipart audio; no equivalent |
| 11 | `03/src/summary.js` | `gpt-4o` | raw SSE parsing and re-piping |
| 12 | `01/scripts/estimate_cost.py` + `02/src/models.ts` | -- | hardcoded price tables that go stale with the model |
| 13 | `04-python-poem-cli/poem.py` | `gpt-4o` | minimal sync CLI; topic is a positional argument |

Row 12 isn't a model call, but it breaks silently on a port: `usage.ts` throws
on an unknown model, and `estimate_cost.py` will `KeyError`. Worth a PR of its
own.

## Ground truth for benchmark tables

Every call site carries its own token shape and volume in a docstring or
comment (for example: "~2,400 input tokens, ~350 output tokens, 40k/mo"), so a
PR that estimates before-and-after cost has real numbers to work from rather
than inventing them.
