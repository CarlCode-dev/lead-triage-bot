"""Send an alert to a Discord channel via an incoming webhook."""

import httpx

from lead_triage.models import Lead, Triage

CATEGORY_COLORS = {"Hot Lead": 0xE74C3C, "Warm Lead": 0xF39C12, "Support": 0x3498DB, "Spam": 0x95A5A6}


def build_alert(lead: Lead, triage: Triage) -> dict:
    """Build the Discord webhook payload (an embed) for one triaged lead."""
    return {
        "username": "Lead Triage Bot",
        # Form text is written by strangers: never let it ping @everyone, @here or anyone else
        "allowed_mentions": {"parse": []},
        "embeds": [
            {
                "title": f"🔥 {triage.category}: {lead.name or 'Unknown'} (urgency {triage.urgency}/5)",
                "description": triage.summary,
                "color": CATEGORY_COLORS.get(triage.category, 0x95A5A6),
                "fields": [
                    {"name": "Email", "value": lead.email or "-", "inline": True},
                    {"name": "Submitted", "value": lead.timestamp or "-", "inline": True},
                    {"name": "Message", "value": _clip(lead.message, 1000)},
                    {"name": "Suggested reply", "value": _clip(triage.suggested_reply, 1000)},
                ],
            }
        ],
    }


def send_alert(webhook_url: str, lead: Lead, triage: Triage) -> None:
    response = httpx.post(webhook_url, json=build_alert(lead, triage), timeout=15)
    response.raise_for_status()


def send_text(webhook_url: str, text: str) -> None:
    """A plain message (used for the "…and N more" summary)."""
    response = httpx.post(webhook_url, json={"username": "Lead Triage Bot", "content": _clip(text, 1900),
                                            "allowed_mentions": {"parse": []}}, timeout=15)
    response.raise_for_status()


def _clip(text: str, limit: int) -> str:
    text = text or "-"
    return text if len(text) <= limit else text[: limit - 1] + "…"
