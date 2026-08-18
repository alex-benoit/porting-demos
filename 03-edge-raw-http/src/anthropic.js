/**
 * Thin fetch wrapper around the Anthropic REST API.
 *
 * Mirrors openai.js deliberately: same function shapes, same error type, so a
 * call site moves by swapping the import and reshaping its request body.
 * UpstreamError is reused rather than redefined -- index.js branches on it.
 */
import { UpstreamError } from "./openai.js";

const API_BASE = "https://api.anthropic.com/v1";
const API_VERSION = "2023-06-01";

function headers(env) {
  return {
    "Content-Type": "application/json",
    "x-api-key": env.ANTHROPIC_API_KEY,
    "anthropic-version": API_VERSION,
  };
}

export async function postJSON(env, path, body, { signal } = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: headers(env),
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    throw new UpstreamError(response.status, await response.text());
  }

  return response.json();
}

/** Returns the raw streaming Response so the Worker can transform SSE itself. */
export async function postStream(env, path, body) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: headers(env),
    body: JSON.stringify({ ...body, stream: true }),
  });

  if (!response.ok) {
    throw new UpstreamError(response.status, await response.text());
  }

  return response;
}
