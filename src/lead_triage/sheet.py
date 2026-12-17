"""Read new form submissions from Google Sheets and write the AI results back."""

import json
import os
from datetime import datetime, timezone

import gspread
from gspread.utils import rowcol_to_a1

from lead_triage.models import Lead, Triage

OUTPUT_HEADERS = ["AI Category", "AI Urgency", "AI Summary", "AI Suggested Reply", "Processed At"]


def open_worksheet(sheet_id: str, worksheet_name: str) -> gspread.Worksheet:
    """Log in with a service account (JSON in env var, or a key file) and open the tab."""
    raw_json = os.getenv("GOOGLE_SERVICE_ACCOUNT_JSON")
    if raw_json:
        client = gspread.service_account_from_dict(json.loads(raw_json))
    else:
        client = gspread.service_account(filename=os.getenv("GOOGLE_SERVICE_ACCOUNT_FILE", "secrets/service-account.json"))
    return client.open_by_key(sheet_id).worksheet(worksheet_name)


def find_column(headers: list[str], keyword: str) -> int | None:
    """0-based index of the first header containing `keyword` (case-insensitive)."""
    for i, header in enumerate(headers):
        if keyword.lower() in header.lower():
            return i
    return None


def ensure_output_headers(ws: gspread.Worksheet, headers: list[str]) -> list[str]:
    """Add the AI result columns to the right of the form columns, if missing."""
    missing = [h for h in OUTPUT_HEADERS if h not in headers]
    if missing:
        start = len(headers) + 1
        needed_cols = start + len(missing) - 1
        if ws.col_count < needed_cols:
            ws.add_cols(needed_cols - ws.col_count)
        ws.update([missing], rowcol_to_a1(1, start), value_input_option="RAW")
        headers = headers + missing
    return headers


def pending_leads(rows: list[list[str]]) -> list[Lead]:
    """Turn sheet rows (row 0 = headers) into Leads that have no AI Category yet."""
    headers = rows[0]
    ts_col = find_column(headers, "timestamp")
    name_col = find_column(headers, "name")
    email_col = find_column(headers, "email")
    msg_col = find_column(headers, "message")
    done_col = find_column(headers, "AI Category")
    if msg_col is None:
        raise ValueError(f"No column with 'message' in its header. Headers found: {headers}")

    def cell(row: list[str], col: int | None) -> str:
        return row[col].strip() if col is not None and col < len(row) else ""

    leads = []
    for i, row in enumerate(rows[1:], start=2):
        if not cell(row, msg_col) or cell(row, done_col):
            continue  # empty message, or already processed
        leads.append(Lead(i, cell(row, ts_col), cell(row, name_col), cell(row, email_col), cell(row, msg_col)))
    return leads


def write_result(ws: gspread.Worksheet, headers: list[str], lead: Lead, triage: Triage) -> None:
    start = headers.index(OUTPUT_HEADERS[0]) + 1
    processed_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    values = [triage.category, triage.urgency, triage.summary, triage.suggested_reply, processed_at]
    # RAW = stored as plain text, so AI output like "=IMPORTXML(...)" can never run as a formula
    ws.update([values], rowcol_to_a1(lead.row, start), value_input_option="RAW")
