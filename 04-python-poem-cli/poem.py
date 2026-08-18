#!/usr/bin/env python3
# /// script
# requires-python = ">=3.9"
# dependencies = [
#     "anthropic>=0.40.0",
#     "python-dotenv>=1.0.1",
# ]
# ///

"""Call site 13: write a poem about whatever topic the caller passes in.

The whole project is this one file. It exists as the simplest possible port
target: one model call, one model string, no framework, no abstraction to see
through.

Usage:
    uv run poem.py "the last ferry of the night"
    uv run poem.py --form haiku --lines 3 "a dropped connection"
"""

import argparse
import os
import sys

from anthropic import Anthropic
from dotenv import load_dotenv

MODEL = "claude-haiku-4-5"  # $1 / $5 per 1M tokens

SYSTEM_PROMPT = """You are a careful poet. You write in plain, concrete language
and you never explain the poem afterwards. Output only the poem itself:
no title, no heading, no markdown, no commentary."""


def write_poem(topic: str, form: str = "free verse", lines: int = 12) -> str:
    """Write one poem about `topic`.

    ~67 input tokens, ~123 output tokens per call, ~500 calls/month.
    """
    client = Anthropic()
    response = client.messages.create(
        model=MODEL,
        temperature=0.9,
        max_tokens=600,
        system=SYSTEM_PROMPT,
        messages=[
            {
                "role": "user",
                "content": (
                    f"Write a {form} poem of about {lines} lines "
                    f"about: {topic}"
                ),
            },
        ],
    )
    return "".join(block.text for block in response.content).strip()


def main() -> None:
    load_dotenv()

    parser = argparse.ArgumentParser(description="Write a poem about a topic.")
    parser.add_argument("topic", help="what the poem should be about")
    parser.add_argument("--form", default="free verse", help="e.g. sonnet, haiku, limerick")
    parser.add_argument("--lines", type=int, default=12, help="rough line count")
    args = parser.parse_args()

    if not os.getenv("ANTHROPIC_API_KEY"):
        sys.exit("ANTHROPIC_API_KEY is not set (copy .env.example to .env)")

    print(write_poem(args.topic, args.form, args.lines))


if __name__ == "__main__":
    main()
