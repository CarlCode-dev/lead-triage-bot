"""Spam guard: cheap checks that run BEFORE Gemini, so junk never uses up the free AI quota.

The form is public, so a bot could send thousands of messages. Each check here costs nothing;
only messages that pass reach Gemini. Blocked rows are still saved to the Sheet (as Spam, with
the reason) so the owner can see what was blocked and nothing is processed twice.
"""

import re
from collections import Counter
from dataclasses import dataclass, field
from datetime import datetime, timezone

from lead_triage.models import Lead, Triage
from lead_triage.sheet import find_column

MIN_MESSAGE_CHARS = 10        # "hi", "test", "asdf"
MAX_MESSAGE_CHARS = 2000      # longer messages are cut before going to Gemini (limits tokens)
MAX_LINKS = 3                 # link-stuffed messages are almost always spam
MAX_PER_SENDER_PER_DAY = 3    # same email address sending again and again
BLOCKED_PREFIX = "Blocked by spam filter: "

_LINK = re.compile(r"https?://|www\.", re.IGNORECASE)


def normalize(text: str) -> str:
    """Lowercase and squash spaces/punctuation, so near-identical copies count as duplicates."""
    return re.sub(r"[\W_]+", " ", text.lower()).strip()


def today_utc() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


@dataclass
class History:
    """What the Sheet already tells us: earlier messages, today's senders and today's AI calls."""

    seen_messages: set[str] = field(default_factory=set)
    sender_today: Counter = field(default_factory=Counter)
    ai_calls_today: int = 0

    @classmethod
    def from_rows(cls, rows: list[list[str]], today: str | None = None) -> "History":
        today = today or today_utc()
        headers = rows[0] if rows else []
        cols = {k: find_column(headers, k) for k in ("email", "message", "AI Category", "AI Summary", "Processed At")}
        # "email"/"message" must not match the AI columns, which come after the form columns
        for key in ("email", "message"):
            ai_start = cols["AI Category"]
            if cols[key] is not None and ai_start is not None and cols[key] >= ai_start:
                cols[key] = None

        def cell(row, key):
            c = cols[key]
            return row[c].strip() if c is not None and c < len(row) else ""

        history = cls()
        for row in rows[1:]:
            if not cell(row, "AI Category"):
                continue  # not processed yet: it is one of the leads we are about to check
            history.seen_messages.add(normalize(cell(row, "message")))
            if cell(row, "Processed At").startswith(today):
                history.sender_today[cell(row, "email").lower()] += 1
                if not cell(row, "AI Summary").startswith(BLOCKED_PREFIX):
                    history.ai_calls_today += 1
        return history


def block_reason(lead: Lead, history: History) -> str | None:
    """Why this lead should skip Gemini, or None if it looks like a real message."""
    message = lead.message.strip()
    if len(message) < MIN_MESSAGE_CHARS:
        return "message too short"
    if len(_LINK.findall(message)) > MAX_LINKS:
        return f"more than {MAX_LINKS} links"
    if normalize(message) in history.seen_messages:
        return "duplicate of an earlier message"
    email = lead.email.lower()
    if email and history.sender_today[email] >= MAX_PER_SENDER_PER_DAY:
        return f"more than {MAX_PER_SENDER_PER_DAY} messages from this email today"
    return None


def remember(lead: Lead, history: History) -> None:
    """Count this lead so later leads in the same run are checked against it too."""
    history.seen_messages.add(normalize(lead.message))
    if lead.email:
        history.sender_today[lead.email.lower()] += 1


def blocked_triage(reason: str) -> Triage:
    return Triage(category="Spam", urgency=1, summary=BLOCKED_PREFIX + reason, suggested_reply="")
