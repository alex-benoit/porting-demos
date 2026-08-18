/** Local tool implementations backing the research loop. No network calls. */

const ARCHIVE = [
  {
    slug: "cold-soak-cooking",
    title: "Cold soaking: the stoveless dinner, ranked",
    published: "2024-03-11",
    summary:
      "Field test of nine cold-soak meals across 300 miles. Found rehydration " +
      "time matters more than calorie density for morale.",
  },
  {
    slug: "trail-runner-durability",
    title: "Why trail runners die at 400 miles",
    published: "2024-07-02",
    summary:
      "Midsole compression, not outsole wear, ends most shoes. Includes a " +
      "teardown of three popular models.",
  },
  {
    slug: "ul-pack-weight-myth",
    title: "The ultralight base weight myth",
    published: "2025-01-19",
    summary:
      "Base weight below 10 lb correlates with more bailouts, not fewer, in " +
      "our reader survey of 1,200 thru-hikers.",
  },
];

const STYLE_RULES: Record<string, string> = {
  numbers: "Spell out one through nine. Numerals for 10 and up, always for measurements.",
  headlines: "Sentence case. No colons. Under 65 characters.",
  gear: "Name the model on first mention, then shorten. Never call a product 'game-changing'.",
  quotes: "Attribute after the quote, not before. Use full names on first reference.",
};

export function searchArchive(query: string, limit = 3) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  return ARCHIVE.map((article) => {
    const haystack = `${article.title} ${article.summary}`.toLowerCase();
    const score = terms.filter((t) => haystack.includes(t)).length;
    return { ...article, score };
  })
    .filter((a) => a.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function getStyleRule(topic: string) {
  const key = topic.toLowerCase();
  return { topic: key, rule: STYLE_RULES[key] ?? "No house rule; use AP style." };
}

export function wordCount(text: string) {
  return { words: text.trim().split(/\s+/).filter(Boolean).length };
}
