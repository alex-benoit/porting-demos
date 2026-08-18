"""Call site 3: customer-facing reply drafting (streaming, claude-haiku-4-5)."""

from collections.abc import Iterator

from anthropic import Anthropic

client = Anthropic()

# Quality-sensitive path: this text is shown to customers after agent approval.
DRAFT_MODEL = "claude-haiku-4-5"

VOICE_GUIDE = """You write support replies for Northwind Outdoors.

Voice: warm, direct, never corporate. Short paragraphs. No emoji.
Always acknowledge the specific problem before offering a fix.
Never promise refunds or delivery dates that were not provided to you.
Sign off as "The Northwind Support Team".
"""


def _prompt(ticket: dict, triage: dict, articles: list[dict]) -> list[dict]:
    kb = "\n\n".join(f"### {a['title']}\n{a['body']}" for a in articles)
    return [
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
    response = client.messages.create(
        model=DRAFT_MODEL,
        temperature=0.4,
        max_tokens=700,
        system=VOICE_GUIDE,
        messages=_prompt(ticket, triage, articles),
    )
    return response.content[0].text


def stream_reply(ticket: dict, triage: dict, articles: list[dict]) -> Iterator[str]:
    """Streaming variant used by the agent console UI."""
    # cli.py only requires Iterator[str], so the iterator contract survives
    # even though the event shape underneath it changes.
    with client.messages.stream(
        model=DRAFT_MODEL,
        temperature=0.4,
        max_tokens=700,
        system=VOICE_GUIDE,
        messages=_prompt(ticket, triage, articles),
    ) as stream:
        for delta in stream.text_stream:
            if delta:
                yield delta
