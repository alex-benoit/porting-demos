"""Rough monthly spend estimate for the triage pipeline.

Prices are hardcoded USD per 1M tokens and go stale -- check current pricing
before trusting the output.
"""

from support_triage.config import ESCALATION_RATE, TICKETS_PER_MONTH

PRICES = {
    #                         input, output   (USD per 1M tokens, Aug 2026)
    "gpt-5.4-nano":           (0.20, 1.25),
    "text-embedding-3-small": (0.02, 0.00),
}

STAGES = [
    # (name, model, input tokens, output tokens, calls per month)
    ("classify", "gpt-5.4-nano", 600, 40, TICKETS_PER_MONTH),
    ("retrieve", "text-embedding-3-small", 120, 0, TICKETS_PER_MONTH),
    ("draft", "gpt-5.4-nano", 2400, 350, TICKETS_PER_MONTH),
    ("escalate", "gpt-5.4-nano", 8000, 1200, int(TICKETS_PER_MONTH * ESCALATION_RATE)),
]


def main() -> None:
    total = 0.0
    print(f"{'stage':<10} {'model':<24} {'calls':>8} {'usd/mo':>10}")
    for name, model, tin, tout, calls in STAGES:
        pin, pout = PRICES[model]
        cost = calls * (tin * pin + tout * pout) / 1_000_000
        total += cost
        print(f"{name:<10} {model:<24} {calls:>8,} {cost:>10,.2f}")
    print(f"{'':<10} {'':<24} {'total':>8} {total:>10,.2f}")


if __name__ == "__main__":
    main()
