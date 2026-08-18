"""Call site 4: escalation analysis at high reasoning effort (gpt-5.4-nano).

Same model as the classifier, driven differently: long input (full conversation
history plus account timeline), long output, no temperature knob.
"""

from openai import OpenAI

from .config import ESCALATION_MODEL

client = OpenAI()

INSTRUCTIONS = """You are a senior support lead reviewing an escalation candidate.

Work through: what the customer actually wants, what we have already told them,
where our policy applies, and what the cheapest acceptable resolution is.

Finish with a section titled RECOMMENDATION containing at most three bullets.
"""


def analyze_escalation(thread: list[dict], account: dict) -> str:
    """Deep-dive a hard ticket.

    ~8,000 input tokens, ~1,200 output tokens (reasoning tokens included).
    """
    transcript = "\n\n".join(f"[{m['role']}] {m['text']}" for m in thread)

    response = client.chat.completions.create(
        model=ESCALATION_MODEL,
        max_completion_tokens=4000,
        reasoning_effort="high",
        messages=[
            {"role": "developer", "content": INSTRUCTIONS},
            {
                "role": "user",
                "content": (
                    f"Account tier: {account['tier']}\n"
                    f"Lifetime value: ${account['ltv']}\n"
                    f"Prior escalations: {account['prior_escalations']}\n\n"
                    f"Conversation:\n{transcript}"
                ),
            },
        ],
    )
    return response.choices[0].message.content
