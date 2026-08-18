"""End-to-end triage pipeline: classify -> retrieve -> draft (-> escalate)."""

import argparse
import json
import sys
from pathlib import Path

from dotenv import load_dotenv

from .classify import classify_ticket
from .draft import stream_reply
from .escalate import analyze_escalation
from .retrieve import search_kb

SAMPLE_TICKETS = Path(__file__).resolve().parent.parent / "data" / "tickets.json"


def run(ticket: dict, escalate: bool) -> None:
    triage = classify_ticket(ticket["subject"], ticket["body"])
    print(json.dumps(triage, indent=2), file=sys.stderr)

    articles = search_kb(f"{ticket['subject']} {ticket['body']}")
    print(f"kb hits: {[a['title'] for a in articles]}", file=sys.stderr)

    for token in stream_reply(ticket, triage, articles):
        print(token, end="", flush=True)
    print()

    if escalate and triage["needs_human"]:
        print("\n--- escalation analysis ---", file=sys.stderr)
        print(
            analyze_escalation(
                thread=[{"role": "customer", "text": ticket["body"]}],
                account=ticket.get("account", {"tier": "standard", "ltv": 0, "prior_escalations": 0}),
            )
        )


def main() -> None:
    load_dotenv()
    parser = argparse.ArgumentParser(description="Triage a support ticket.")
    parser.add_argument("--ticket-id", default="T-1001")
    parser.add_argument("--escalate", action="store_true")
    args = parser.parse_args()

    tickets = {t["id"]: t for t in json.loads(SAMPLE_TICKETS.read_text())}
    if args.ticket_id not in tickets:
        parser.error(f"unknown ticket {args.ticket_id}; have {sorted(tickets)}")

    run(tickets[args.ticket_id], escalate=args.escalate)


if __name__ == "__main__":
    main()
