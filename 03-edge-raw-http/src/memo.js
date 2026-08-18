/**
 * Call site 2: voice memo -> text (whisper-1, multipart upload).
 *
 * Audio-in has no Anthropic equivalent today; a port has to either keep this
 * call or route it to a different provider.
 */
import { postForm } from "./openai.js";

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
    text: payload.text,
    durationSeconds: payload.duration,
    segments: (payload.segments ?? []).length,
  };
}
