/**
 * Thin fetch wrapper around the OpenAI REST API.
 *
 * Deliberately no SDK: this runs on Workers, and the whole point of the
 * service is a small bundle. Every call site below hand-rolls its request.
 */

const API_BASE = "https://api.openai.com/v1";

export async function postJSON(env, path, body, { signal } = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify(body),
    signal,
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new UpstreamError(response.status, detail);
  }

  return response.json();
}

export async function postForm(env, path, form) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}` },
    body: form,
  });

  if (!response.ok) {
    throw new UpstreamError(response.status, await response.text());
  }

  return response.json();
}

/** Returns the raw streaming Response so the Worker can pipe SSE straight through. */
export async function postStream(env, path, body) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({ ...body, stream: true }),
  });

  if (!response.ok) {
    throw new UpstreamError(response.status, await response.text());
  }

  return response;
}

export class UpstreamError extends Error {
  constructor(status, detail) {
    super(`openai returned ${status}: ${detail.slice(0, 500)}`);
    this.name = "UpstreamError";
    this.status = status;
  }
}
