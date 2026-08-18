/**
 * Call site 3: an agentic tool-calling loop.
 *
 * The model is given three local tools and runs until it stops requesting
 * calls. Tool-call plumbing (ids, roles, argument parsing) is the fiddly part
 * of any port.
 */
import { openai } from "./client.js";
import { MODELS } from "./models.js";
import type { ChatCompletionMessageParam, ChatCompletionTool } from "openai/resources/chat/completions";
import { searchArchive, getStyleRule, wordCount } from "./tools.js";

const tools: ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "search_archive",
      description: "Search previously published articles by keyword.",
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["query"],
        properties: {
          query: { type: "string", description: "Keywords to search for." },
          limit: { type: "integer", description: "Max results, default 3." },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_style_rule",
      description: "Look up the house style rule for a topic (e.g. 'numbers', 'headlines').",
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["topic"],
        properties: { topic: { type: "string" } },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "word_count",
      description: "Count words in a passage.",
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["text"],
        properties: { text: { type: "string" } },
      },
    },
  },
];

const dispatch: Record<string, (args: any) => unknown> = {
  search_archive: (a) => searchArchive(a.query, a.limit ?? 3),
  get_style_rule: (a) => getStyleRule(a.topic),
  word_count: (a) => wordCount(a.text),
};

export async function research(question: string, maxTurns = 6): Promise<string> {
  const messages: ChatCompletionMessageParam[] = [
    {
      role: "system",
      content:
        "You are the studio's research assistant. Use the tools before " +
        "answering; do not guess at what we have published or what house " +
        "style says. Cite archive slugs you relied on.",
    },
    { role: "user", content: question },
  ];

  for (let turn = 0; turn < maxTurns; turn++) {
    const response = await openai.chat.completions.create({
      model: MODELS.research,
      temperature: 0.2,
      max_tokens: 1000,
      tools,
      tool_choice: "auto",
      messages,
    });

    const message = response.choices[0]!.message;
    messages.push(message);

    if (!message.tool_calls?.length) {
      return message.content ?? "";
    }

    for (const call of message.tool_calls) {
      const handler = dispatch[call.function.name];
      const result = handler
        ? handler(JSON.parse(call.function.arguments))
        : { error: `unknown tool ${call.function.name}` };

      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(result),
      });
    }
  }

  throw new Error(`research loop did not converge in ${maxTurns} turns`);
}
