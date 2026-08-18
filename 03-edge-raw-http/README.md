# Receipt Worker (JavaScript, no SDK, raw REST)

A Cloudflare Worker for a field-expenses app. Photograph a receipt, dictate a
memo, get a weekly summary. There is no `openai` package here -- every call is
a hand-rolled `fetch` against `api.openai.com/v1`.

## Run it

```bash
npm install
cp .dev.vars.example .dev.vars   # add your OPENAI_API_KEY
npm run dev
npm test                          # offline, stubs fetch -- no key needed

curl -s localhost:8787/health
curl -s localhost:8787/summary -H 'content-type: application/json' \
  --data "{\"expenses\": $(cat fixtures/expenses.json)}"
```

## Call sites

| File | Model | Shape |
| --- | --- | --- |
| `src/receipt.js` | `gpt-4o` | vision, base64 data URL, strict `json_schema` |
| `src/memo.js` | `whisper-1` | `multipart/form-data` upload to `/audio/transcriptions` |
| `src/summary.js` | `gpt-4o` | raw SSE, parsed and re-piped to the client |

Both chat call sites run on `gpt-4o` ($2.50/$10 per 1M), the one model here
that handles image input. Model IDs are not in the source at all -- they come from `[vars]` in
`wrangler.toml` and reach the code as `env.VISION_MODEL` and friends. Grepping
for `gpt-` finds the config file, not the call sites.

## Notes for a port

- `src/openai.js` centralizes the transport: base URL, auth header, and error
  shape. Retargeting it is most of the work; the call sites mostly change
  request bodies.
- `src/summary.js` parses OpenAI's SSE frame format by hand
  (`choices[0].delta.content`, `[DONE]` sentinel). Anthropic's event stream is
  typed differently, so the transform needs rewriting and `test/summary.test.js`
  is the thing that proves it still works.
- `src/memo.js` is audio-in. There is nothing to port it to; leave it or move
  it to a dedicated speech provider.
