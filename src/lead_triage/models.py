"""Data shapes: a form submission (Lead) and the AI's verdict on it (Triage)."""

from dataclasses import dataclass
from typing import Literal

from pydantic import BaseModel, Field

Category = Literal["Hot Lead", "Warm Lead", "Support", "Spam"]


@dataclass
class Lead:
    row: int  # 1-based row number in the sheet
    timestamp: str
    name: str
    email: str
    message: str


class Triage(BaseModel):
    """The structured JSON we ask Gemini to return."""

    category: Category = Field(
        description=(
            "Hot Lead = ready to buy / clear budget or deadline; Warm Lead = interested but vague; "
            "Support = existing customer needing help; Spam = ads, scams, nonsense."
        )
    )
    urgency: int = Field(ge=1, le=5, description="1 = can wait a week, 5 = reply within the hour.")
    summary: str = Field(description="One sentence summary of what the person wants.")
    suggested_reply: str = Field(description="A short, friendly, professional reply the owner could send. Empty for Spam.")
