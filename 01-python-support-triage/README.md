# Support Triage (Python, openai SDK)

A support-ticket pipeline for a fictional outdoor gear retailer. Every inbound
ticket is classified, matched against the help center, and answered with a
drafted reply. Hard tickets get a second pass at high reasoning effort.

```
ticket -> classify (gpt-5.4-nano) -> retrieve (text-embedding-3-small)
       -> draft (gpt-5.4-nano, streaming) -> escalate (gpt-5.4-nano, high
          reasoning effort, ~7% of tickets)
```

Everything except retrieval runs on `gpt-5.4-nano` ($0.20/$1.25 per 1M). The
stages differ in how they call it, not in which model they call.

## Run it

```bash
pip install -r requirements.txt
cp .env.example .env   # add your OPENAI_API_KEY
PYTHONPATH=. python3 -m support_triage.cli --ticket-id T-1003 --escalate
PYTHONPATH=. python3 scripts/estimate_cost.py
```

## Call sites

| File | Model | Shape | Volume |
| --- | --- | --- | --- |
| `support_triage/classify.py` | `gpt-5.4-nano` | chat.completions, JSON mode, `temperature=0` | 40k/mo |
| `support_triage/retrieve.py` | `text-embedding-3-small` | embeddings, batched, cosine search | 40k/mo |
| `support_triage/draft.py` | `gpt-5.4-nano` | chat.completions, streaming + non-streaming | 40k/mo |
| `support_triage/escalate.py` | `gpt-5.4-nano` | `developer` role, `reasoning_effort="high"` | 2.8k/mo |

Model IDs live in three different places on purpose: `config.py` (env-var
overrides), module-level constants (`retrieve.py`, `draft.py`), and a hardcoded
price table in `scripts/estimate_cost.py`.

## Notes for a port

- `escalate.py` uses `max_completion_tokens`, `reasoning_effort="high"`, and
  the `developer` role. It is the same model as `classify.py`, so a port that
  keys off the model string alone will collapse two very different calls into
  one decision.
- `draft.py` streams deltas via `chunk.choices[0].delta.content`; the consumer
  in `cli.py` expects a plain `Iterator[str]`, so the iterator contract is the
  part that must survive.
- Embeddings have no Anthropic first-party equivalent; `retrieve.py` is the
  call site where "port it" is likely the wrong answer.
