/**
 * Call site 1: receipt image -> structured line items (vision, claude-sonnet-5).
 *
 * The image still arrives as a base64 data URL from the mobile client, but
 * Claude takes the media type and the raw base64 as separate fields rather
 * than a single data: URL, so the URL is split before the request. Response
 * is pinned to a JSON schema so the ledger writer can trust the shape.
 */
import { postJSON } from "./anthropic.js";

const RECEIPT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["merchant", "purchasedAt", "currency", "lineItems", "total"],
  properties: {
    merchant: { type: "string" },
    purchasedAt: { type: "string", description: "ISO 8601 date, best guess if partially legible." },
    currency: { type: "string", description: "ISO 4217 code." },
    lineItems: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["description", "quantity", "unitPrice"],
        properties: {
          description: { type: "string" },
          quantity: { type: "number" },
          unitPrice: { type: "number" },
        },
      },
    },
    total: { type: "number" },
  },
};

/** Splits "data:image/jpeg;base64,AAAA" into its media type and payload. */
function splitDataUrl(imageDataUrl) {
  const match = /^data:([^;,]+);base64,(.*)$/s.exec(imageDataUrl);
  if (!match) throw new Error("imageDataUrl must be a base64 data: URL");
  return { mediaType: match[1], data: match[2] };
}

export async function extractReceipt(env, imageDataUrl) {
  const { mediaType, data } = splitDataUrl(imageDataUrl);

  const payload = await postJSON(env, "/messages", {
    model: env.CLAUDE_VISION_MODEL,
    temperature: 0,
    max_tokens: 1500,
    system:
      "Extract the receipt exactly as printed. Do not correct arithmetic. " +
      "If a field is unreadable, use an empty string or 0 rather than guessing.",
    output_config: {
      format: { type: "json_schema", schema: RECEIPT_SCHEMA },
    },
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: "Extract this receipt." },
          {
            type: "image",
            source: { type: "base64", media_type: mediaType, data },
          },
        ],
      },
    ],
  });

  const text = payload.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");

  return { receipt: JSON.parse(text), usage: payload.usage };
}
