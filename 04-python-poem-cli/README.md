# Poem CLI (Python)

The smallest demo in this workspace: one script, one Claude call, and a topic
provided when it runs.

## Run it

```bash
cp .env.example .env  # add your ANTHROPIC_API_KEY
uv run poem.py "the last ferry of the night"
```

uv reads the dependency metadata embedded in `poem.py`, creates an isolated
environment, and installs what the script needs automatically.

Choose a form or rough line count when useful:

```bash
uv run poem.py --form haiku --lines 3 "a dropped connection"
```

`poem.py` uses the official Anthropic Python SDK's Messages interface and reads
`ANTHROPIC_API_KEY` from the environment (or `.env`). The topic is positional, so
each invocation can generate a poem about something different.

## Porting note

There is exactly one model call and one hard-coded model ID: `claude-haiku-4-5`
in `poem.py`. It is intentionally a tiny baseline for tooling that needs to find
and replace a single provider call without navigating an application framework.
