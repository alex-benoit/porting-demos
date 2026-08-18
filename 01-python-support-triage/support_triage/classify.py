"""Call site 1: high-volume ticket classification (JSON mode, gpt-5.4-nano)."""

import json
from typing import TypedDict

from openai import OpenAI

from .config import CLASSIFIER_MODEL

client = OpenAI()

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
    response = client.chat.completions.create(
        model=CLASSIFIER_MODEL,
        temperature=0,
        max_tokens=200,
        response_format={"type": "json_object"},
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {
                "role": "user",
                "content": f"Subject: {subject}\n\nBody:\n{body}",
            },
        ],
    )
    return json.loads(response.choices[0].message.content)


def classify_batch(tickets: list[dict]) -> list[Triage]:
    """Sequential batch helper -- one API call per ticket."""
    return [classify_ticket(t["subject"], t["body"]) for t in tickets]
