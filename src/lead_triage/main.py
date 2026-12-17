"""Run the whole flow once: read new leads → Gemini sorts each → save to Sheet → Discord alert.

    uv run lead-triage-bot              # normal run
    uv run lead-triage-bot --dry-run    # sort leads and print them, change nothing
    uv run lead-triage-bot --export     # also save all rows to web/leads.local.json for the dashboard
"""

import argparse
import json
import os
import sys
import time
from pathlib import Path

from dotenv import load_dotenv

from lead_triage import ai, discord, guard, sheet
from lead_triage.models import Lead, Triage

MAX_LEADS_PER_RUN = 20       # keeps one run well inside Gemini's free tier
PAUSE_BETWEEN_LEADS = 4.5    # seconds; free tier allows about 15 requests a minute
DEFAULT_DAILY_AI_LIMIT = 200 # hard stop: never more Gemini calls than this per day (change with MAX_AI_CALLS_PER_DAY)
MAX_ALERTS_PER_RUN = 5       # a flood of messages can't flood your Discord: the rest become one summary
EXPORT_PATH = Path("web/leads.local.json")  # gitignored: real customer data never goes to GitHub


def required_env(*names: str) -> dict[str, str]:
    values = {n: os.getenv(n, "").strip() for n in names}
    missing = [n for n, v in values.items() if not v or v.startswith("paste-your")]
    if missing:
        sys.exit(f"Missing settings in .env: {', '.join(missing)}  (see .env.example)")
    return values


def public_logs() -> bool:
    """True when running on GitHub Actions, where a public repo's logs are visible to everyone."""
    return os.getenv("GITHUB_ACTIONS") == "true"


def should_alert(triage: Triage) -> bool:
    """The If step: real leads and support requests get an alert, spam doesn't."""
    return triage.category != "Spam"


def rows_to_records(rows: list[list[str]]) -> list[dict[str, str]]:
    """Sheet rows → list of {header: value}, the shape the dashboard reads."""
    headers = rows[0] if rows else []
    return [{h: (row[i] if i < len(row) else "") for i, h in enumerate(headers) if h} for row in rows[1:] if any(row)]


def export_for_dashboard(rows: list[list[str]], path: Path = EXPORT_PATH) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(rows_to_records(rows), ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved {len(rows) - 1} rows to {path} for the dashboard.")


def process(lead: Lead, triage: Triage, *, ws, headers, webhook: str, dry_run: bool, alert: bool = True) -> bool:
    """Save the result and maybe alert. Returns True if a Discord alert was sent."""
    # Logs of a public GitHub repo can be read by anyone, so online we print no names or messages
    who = "" if public_logs() else f" · {lead.name or 'Unknown'}"
    label = f"row {lead.row}{who} → {triage.category} (urgency {triage.urgency})"
    if dry_run:
        print(f"[dry run] {label}" + ("" if public_logs() else f"\n          {triage.summary}"))
        return False
    sheet.write_result(ws, headers, lead, triage)
    sent = bool(webhook and alert and should_alert(triage))
    if sent:
        discord.send_alert(webhook, lead, triage)
        label += " · alert sent"
    print(label)
    return sent


def daily_limit() -> int:
    try:
        return max(0, int(os.getenv("MAX_AI_CALLS_PER_DAY", "").strip() or DEFAULT_DAILY_AI_LIMIT))
    except ValueError:
        return DEFAULT_DAILY_AI_LIMIT


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="lead-triage-bot", description=__doc__.splitlines()[0])
    parser.add_argument("--dry-run", action="store_true", help="sort leads and print them, but change nothing")
    parser.add_argument("--export", action="store_true", help=f"also write all rows to {EXPORT_PATH}")
    args = parser.parse_args(argv)

    load_dotenv()
    env = required_env("GEMINI_API_KEY", "SHEET_ID")
    model = os.getenv("GEMINI_MODEL", "").strip() or ai.DEFAULT_MODEL
    webhook = os.getenv("DISCORD_WEBHOOK_URL", "").strip()
    if webhook.startswith("paste-your"):
        webhook = ""

    ws = sheet.open_worksheet(env["SHEET_ID"], os.getenv("WORKSHEET_NAME", "Form Responses 1"))
    rows = ws.get_all_values()
    if not rows:
        print("The sheet is empty. Send a test answer through your Google Form first.")
        return 0

    headers = rows[0] if args.dry_run else sheet.ensure_output_headers(ws, rows[0])
    rows[0] = headers
    leads = sheet.pending_leads(rows)
    print(f"{len(leads)} new lead(s) to sort." + (f" Doing the first {MAX_LEADS_PER_RUN}." if len(leads) > MAX_LEADS_PER_RUN else ""))

    client = ai.make_client(env["GEMINI_API_KEY"])
    history = guard.History.from_rows(rows)
    limit = daily_limit()
    failed = blocked = alerts = held_back = ai_calls = 0
    for lead in leads[:MAX_LEADS_PER_RUN]:
        try:
            # 1. Free spam checks first: blocked leads never reach Gemini
            reason = guard.block_reason(lead, history)
            guard.remember(lead, history)
            if reason:
                blocked += 1
                process(lead, guard.blocked_triage(reason), ws=ws, headers=headers, webhook=webhook, dry_run=args.dry_run)
                continue
            # 2. Daily budget: stop before going over, the rest wait for tomorrow
            if history.ai_calls_today >= limit:
                print(f"Daily AI limit reached ({limit} calls). Remaining leads wait until tomorrow (UTC).")
                break
            if ai_calls:
                time.sleep(PAUSE_BETWEEN_LEADS)
            history.ai_calls_today += 1
            ai_calls += 1
            triage = ai.classify(client, lead, model)
            # 3. Alert cap: after a few alerts, the rest are summed up in one message
            can_alert = alerts < MAX_ALERTS_PER_RUN
            if process(lead, triage, ws=ws, headers=headers, webhook=webhook, dry_run=args.dry_run, alert=can_alert):
                alerts += 1
            elif not can_alert and should_alert(triage):
                held_back += 1
        except Exception as e:  # one bad lead must not stop the others; it is retried next run
            failed += 1
            detail = type(e).__name__ if public_logs() else f"{type(e).__name__}: {e}"
            print(f"row {lead.row}: failed ({detail}). It will be retried next run.", file=sys.stderr)

    if held_back and webhook and not args.dry_run:
        discord.send_text(webhook, f"…and {held_back} more lead(s) this run. Open the Sheet or dashboard to see them all.")
    if blocked:
        print(f"Spam guard blocked {blocked} message(s) without using Gemini.")

    if args.export:
        export_for_dashboard(ws.get_all_values())
    print("Done." if not failed else f"Done, {failed} failed.")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
