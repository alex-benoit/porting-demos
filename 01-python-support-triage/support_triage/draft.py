"""Call site 3: customer-facing reply drafting (streaming, gpt-5.4-nano)."""

from collections.abc import Iterator

from openai import OpenAI

client = OpenAI()

# Quality-sensitive path: this text is shown to customers after agent approval.
DRAFT_MODEL = "gpt-5.4-nano"

VOICE_GUIDE = """You write support replies for Northwind Outdoors.

Voice: warm, direct, never corporate. Short paragraphs. No emoji.
Always acknowledge the specific problem before offering a fix.
Never promise refunds or delivery dates that were not provided to you.
Sign off as "The Northwind Support Team".
"""


def _prompt(ticket: dict, triage: dict, articles: list[dict]) -> list[dict]:
    kb = "\n\n".join(f"### {a['title']}\n{a['body']}" for a in articles)
    return [
        {"role": "system", "content": VOICE_GUIDE},
        {
            "role": "user",
            "content": (
                f"Ticket category: {triage['category']} "
                f"(severity {triage['severity']}, customer sounds {triage['sentiment']})\n\n"
                f"Customer wrote:\n{ticket['body']}\n\n"
                f"Relevant help center articles:\n{kb}\n\n"
                "Draft a reply."
            ),
        },
    ]


def draft_reply(ticket: dict, triage: dict, articles: list[dict]) -> str:
    """Non-streaming draft. ~2,400 input tokens, ~350 output tokens."""
    response = client.chat.completions.create(
        model=DRAFT_MODEL,
        temperature=0.4,
        max_tokens=700,
        messages=_prompt(ticket, triage, articles),
    )
    return response.choices[0].message.content


def stream_reply(ticket: dict, triage: dict, articles: list[dict]) -> Iterator[str]:
    """Streaming variant used by the agent console UI."""
    stream = client.chat.completions.create(
        model=DRAFT_MODEL,
        temperature=0.4,
        max_tokens=700,
        stream=True,
        messages=_prompt(ticket, triage, articles),
    )
    for chunk in stream:
        delta = chunk.choices[0].delta.content
        if delta:
            yield delta
