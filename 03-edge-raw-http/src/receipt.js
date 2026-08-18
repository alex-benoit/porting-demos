/**
 * Call site 1: receipt image -> structured line items (vision, gpt-4o).
 *
 * The image arrives as a base64 data URL from the mobile client. Response is
 * pinned to a JSON schema so the ledger writer can trust the shape.
 */
import { postJSON } from "./openai.js";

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

export async function extractReceipt(env, imageDataUrl) {
  const payload = await postJSON(env, "/chat/completions", {
    model: env.VISION_MODEL,
    temperature: 0,
    max_tokens: 1500,
    response_format: {
      type: "json_schema",
      json_schema: { name: "receipt", strict: true, schema: RECEIPT_SCHEMA },
    },
    messages: [
      {
        role: "system",
        content:
          "Extract the receipt exactly as printed. Do not correct arithmetic. " +
          "If a field is unreadable, use an empty string or 0 rather than guessing.",
      },
      {
        role: "user",
        content: [
          { type: "text", text: "Extract this receipt." },
          { type: "image_url", image_url: { url: imageDataUrl, detail: "high" } },
        ],
      },
    ],
  });

  return {
    receipt: JSON.parse(payload.choices[0].message.content),
    usage: payload.usage,
  };
}
