"""Call site 4: escalation analysis at high reasoning effort (claude-sonnet-5).

Same model as the classifier, driven differently: long input (full conversation
history plus account timeline), long output, no temperature knob.
"""

from anthropic import Anthropic

from .config import ESCALATION_MODEL

client = Anthropic()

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

    # reasoning_effort="high" becomes adaptive thinking plus output_config
    # effort; budget_tokens is rejected outright on Sonnet 5. The developer
    # role has no Claude equivalent and becomes the system prompt.
    response = client.messages.create(
        model=ESCALATION_MODEL,
        max_tokens=4000,
        thinking={"type": "adaptive"},
        output_config={"effort": "high"},
        system=INSTRUCTIONS,
        messages=[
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
    return "".join(b.text for b in response.content if b.type == "text")
