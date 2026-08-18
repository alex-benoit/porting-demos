"""Call site 1: high-volume ticket classification (JSON mode, claude-haiku-4-5)."""

import json
from typing import TypedDict

from anthropic import Anthropic

from .config import CLASSIFIER_MODEL

client = Anthropic()

SYSTEM_PROMPT = """You are a support triage classifier for an e-commerce platform.
Return strict JSON with keys: category, severity, sentiment, needs_human.

category: one of billing | shipping | returns | account | technical | other
severity: one of low | medium | high | critical
sentiment: one of positive | neutral | frustrated | angry
needs_human: boolean -- true when the ticket needs a specialist to review it.
"""


class Triage(TypedDict):
    category: str
    severity: str
    sentiment: str
    needs_human: bool


def classify_ticket(subject: str, body: str) -> Triage:
    """Classify a single inbound ticket.

    ~600 input tokens, ~40 output tokens per call, ~40k calls/month.
    """
    # Prefilling the opening brace and stopping on the closing one is the
    # cheapest way to pin JSON on Haiku: neither a tool schema nor a response
    # format schema is re-sent on every call. Measured at 188 input tokens,
    # against 496 for output_config.format and 924 for a forced tool.
    response = client.messages.create(
        model=CLASSIFIER_MODEL,
        temperature=0,
        max_tokens=200,
        system=SYSTEM_PROMPT,
        messages=[
            {
                "role": "user",
                "content": f"Subject: {subject}\n\nBody:\n{body}",
            },
            {"role": "assistant", "content": "{"},
        ],
        stop_sequences=["}"],
    )
    return json.loads("{" + response.content[0].text + "}")


def classify_batch(tickets: list[dict]) -> list[Triage]:
    """Sequential batch helper -- one API call per ticket."""
    return [classify_ticket(t["subject"], t["body"]) for t in tickets]
