/**
 * Usage:
 *   npm run outline  -- "brief text"
 *   npm run draft    -- "brief text"
 *   npm run research -- "question"
 *   npm run check    -- "text to moderate"
 */
import { buildOutline } from "./outline.js";
import { draftSection } from "./draft.js";
import { research } from "./research.js";
import { checkDraft } from "./moderate.js";

const DEFAULT_BRIEF =
  "Why hikers keep buying gear that makes their trips worse, and what the " +
  "resale data says about what they actually keep.";

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const input = rest.join(" ").trim();

  switch (command) {
    case "outline": {
      const outline = await buildOutline(input || DEFAULT_BRIEF);
      console.log(JSON.stringify(outline, null, 2));
      break;
    }
    case "draft": {
      const outline = await buildOutline(input || DEFAULT_BRIEF);
      console.error(`# ${outline.title}\n`);
      for (let i = 0; i < outline.sections.length; i++) {
        console.error(`\n## ${outline.sections[i]!.heading}\n`);
        for await (const token of draftSection(outline, i)) process.stdout.write(token);
        process.stdout.write("\n");
      }
      break;
    }
    case "research": {
      console.log(await research(input || "What have we published about shoe durability?"));
      break;
    }
    case "check": {
      console.log(JSON.stringify(await checkDraft(input || DEFAULT_BRIEF), null, 2));
      break;
    }
    default:
      console.error("commands: outline | draft | research | check");
      process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
