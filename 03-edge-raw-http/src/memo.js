/**
 * Call site 2: voice memo -> text (whisper-1, multipart upload).
 *
 * PARTIAL PORT. Speech-to-text does not move: no Claude model accepts audio
 * input, so the transcription itself still goes to whisper-1 over multipart.
 *
 * What moves is the domain hinting. The `prompt` parameter was being used to
 * nudge Whisper toward merchant names and project codes like NW-114, which is
 * a blunt instrument -- it biases decoding but cannot repair a code Whisper
 * already mis-heard. A short Claude pass over the finished transcript does
 * that job directly, and is skipped when nothing looks like a code.
 */
import { postForm } from "./openai.js";
import { postJSON } from "./anthropic.js";

const CORRECTION_SYSTEM =
  "You clean up transcripts of spoken expense memos. Fix merchant names, " +
  "dollar amounts, and project codes of the form XX-000 (for example NW-114) " +
  "that were clearly mis-transcribed. Change nothing else: preserve wording, " +
  "filler, and punctuation exactly. Return only the corrected transcript.";

/** Cheap gate: only pay for a correction pass when there is something to fix. */
const LOOKS_LIKE_CODE = /\b[A-Za-z]{2}[\s-]?\d{2,4}\b|\$\s?\d/;

export async function transcribeMemo(env, audioBlob, filename = "memo.m4a") {
  const form = new FormData();
  form.append("file", audioBlob, filename);
  form.append("model", env.TRANSCRIBE_MODEL);
  form.append("response_format", "verbose_json");
  form.append("language", "en");
  form.append(
    "prompt",
    "Expense memo. Expect merchant names, dollar amounts, and project codes like NW-114.",
  );

  const payload = await postForm(env, "/audio/transcriptions", form);

  return {
    text: await correct(env, payload.text),
    rawText: payload.text,
    durationSeconds: payload.duration,
    segments: (payload.segments ?? []).length,
  };
}

async function correct(env, text) {
  if (!text || !LOOKS_LIKE_CODE.test(text)) return text;

  const payload = await postJSON(env, "/messages", {
    model: env.CLAUDE_MEMO_MODEL,
    temperature: 0,
    max_tokens: 1000,
    system: CORRECTION_SYSTEM,
    messages: [{ role: "user", content: text }],
  });

  const corrected = payload.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("")
    .trim();

  return corrected || text;
}
