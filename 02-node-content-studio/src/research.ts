/**
 * Call site 3: an agentic tool-calling loop.
 *
 * The model is given three local tools and runs until it stops requesting
 * calls. Tool-call plumbing is the fiddly part of the port: Claude returns
 * tool_use content blocks rather than a tool_calls array, and results go back
 * as tool_result blocks inside a user message rather than role: "tool"
 * messages of their own.
 */
import { anthropic } from "./client.js";
import type { MessageParam, Tool, ToolUseBlock } from "@anthropic-ai/sdk/resources/messages";
import { searchArchive, getStyleRule, wordCount } from "./tools.js";

// See the note in outline.ts: model declared per call site so sibling port
// PRs never edit adjacent lines in MODELS.
const RESEARCH_MODEL = "claude-sonnet-5";

const tools: Tool[] = [
  {
    name: "search_archive",
    description: "Search previously published articles by keyword.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      required: ["query"],
      properties: {
        query: { type: "string", description: "Keywords to search for." },
        limit: { type: "integer", description: "Max results, default 3." },
      },
    },
  },
  {
    name: "get_style_rule",
    description: "Look up the house style rule for a topic (e.g. 'numbers', 'headlines').",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      required: ["topic"],
      properties: { topic: { type: "string" } },
    },
  },
  {
    name: "word_count",
    description: "Count words in a passage.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      required: ["text"],
      properties: { text: { type: "string" } },
    },
  },
];

const dispatch: Record<string, (args: any) => unknown> = {
  search_archive: (a) => searchArchive(a.query, a.limit ?? 3),
  get_style_rule: (a) => getStyleRule(a.topic),
  word_count: (a) => wordCount(a.text),
};

const SYSTEM =
  "You are the studio's research assistant. Use the tools before " +
  "answering; do not guess at what we have published or what house " +
  "style says. Cite archive slugs you relied on.";

export async function research(question: string, maxTurns = 6): Promise<string> {
  const messages: MessageParam[] = [{ role: "user", content: question }];

  for (let turn = 0; turn < maxTurns; turn++) {
    const response = await anthropic.messages.create({
      model: RESEARCH_MODEL,
      temperature: 0.2,
      max_tokens: 1000,
      system: SYSTEM,
      tools,
      // Adaptive thinking is on by default and made this loop wander: it
      // re-called get_style_rule three times and cost 1.45x the incumbent.
      // effort "low" converges in two turns at 0.76x. See the PR body.
      output_config: { effort: "low" },
      messages,
    });

    messages.push({ role: "assistant", content: response.content });

    const toolUses = response.content.filter(
      (block): block is ToolUseBlock => block.type === "tool_use",
    );

    if (toolUses.length === 0) {
      return response.content
        .filter((block) => block.type === "text")
        .map((block) => (block as { text: string }).text)
        .join("");
    }

    // Every tool_result for one assistant turn goes back in a single user
    // message -- splitting them suppresses future parallel tool calls.
    messages.push({
      role: "user",
      content: toolUses.map((call) => {
        const handler = dispatch[call.name];
        const result = handler
          ? handler(call.input)
          : { error: `unknown tool ${call.name}` };
        return {
          type: "tool_result" as const,
          tool_use_id: call.id,
          content: JSON.stringify(result),
        };
      }),
    });
  }

  throw new Error(`research loop did not converge in ${maxTurns} turns`);
}
