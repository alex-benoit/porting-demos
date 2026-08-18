"""Central model configuration.

Only *some* of the call sites in this project read from here on purpose --
others hardcode their model inline. A porting tool has to handle both.
"""

import os

# Cheap, high-volume classifier. Runs on every inbound ticket.
CLASSIFIER_MODEL = os.getenv("TRIAGE_CLASSIFIER_MODEL", "claude-haiku-4-5")

# Same model, higher reasoning effort -- only for escalation candidates.
ESCALATION_MODEL = os.getenv("TRIAGE_ESCALATION_MODEL", "gpt-5.4-nano")

# Rough monthly volume, used by scripts/estimate_cost.py.
TICKETS_PER_MONTH = 40_000
ESCALATION_RATE = 0.07
