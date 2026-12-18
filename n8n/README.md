# Lead Triage Bot: n8n version

The same bot as the Python version, built as a no-code **n8n** workflow:
Google Form → Sheet → spam guard → Gemini → save results → Discord alert.

File: [`lead-triage.workflow.json`](lead-triage.workflow.json) (import it into n8n).

![The workflow in the n8n editor](../docs/images/n8n-workflow.png)

```mermaid
flowchart LR
    T((Every 15 min)) --> R[Read form responses]
    M((Run now<br/>test button)) --> R
    R --> G[Spam guard<br/>Code node]
    G --> N{Needs AI?}
    N -- yes --> AI[Gemini: sort the lead<br/>HTTP Request]
    AI --> P[Read AI answer<br/>Code node]
    N -- no, blocked --> S[Save results<br/>Google Sheets]
    P --> S
    P --> L{Is it a real lead?}
    L -- yes --> D[Discord alert]
```

## Python version vs n8n version

| | Python ([`src/`](../src)) | n8n (this folder) |
|---|---|---|
| Runs on | GitHub Actions, free | Your own n8n (self-hosted, free) |
| Spam guard | `guard.py` | "Spam guard" Code node, same rules |
| AI | Gemini SDK + Pydantic | HTTP Request to Gemini with a JSON schema |
| Checking the AI's answer | Pydantic model | "Read AI answer" Code node |
| Daily AI limit | Yes (200/day) | No: max 20 leads per run, 4.5 s apart |
| Tests | 30 pytest tests | Code nodes tested with fake rows in Node.js, plus a full run in n8n 2.50.15 on a real Sheet |

Same prompt, same spam rules, same 5 Sheet columns, so you can switch between the two.

## Run it

1. **Start n8n on your computer** (free). In PowerShell:
   ```powershell
   npx n8n
   ```
   Open http://localhost:5678 and create the local owner account. Use **Node.js 24 LTS**: on newer, non-LTS Node versions some of n8n's add-ons have no ready-made build and the install fails. If your main Node is newer, download the portable Node 24 zip from nodejs.org and use it just for n8n.
2. **Import:** top right **⋯ → Import from File** → pick `lead-triage.workflow.json`.
3. **Add 3 credentials.** Each node with a red warning needs one; click the node, then **Credential → Create new**:

   | Node | Credential type | What to fill in |
   |---|---|---|
   | Read form responses, Save results | Google Sheets → **Service Account** | The `client_email` and `private_key` from your service account JSON file |
   | Gemini: sort the lead | **Header Auth** | Name: `x-goog-api-key` · Value: your Gemini key |
   | Discord alert | **Discord Webhook** | Your webhook URL |

   Keys stay inside your own n8n. They are never in this file.
4. In both Google Sheets nodes, replace `PASTE_YOUR_SHEET_ID` with your Sheet ID (the long part of the Sheet's URL).
5. Click **Test workflow** (it starts from the **Run now (test)** node). New form rows get the 5 AI columns, and real leads ping Discord.
6. To run it every 15 minutes, switch the workflow to **Active** (top right). n8n must stay running for that.

> Run only **one** version at a time (Python on GitHub **or** n8n), or both will try to sort the same new rows.
> To pause the Python version: GitHub → Settings → Secrets and variables → Actions → Variables → set `BOT_ENABLED` to `false`.
