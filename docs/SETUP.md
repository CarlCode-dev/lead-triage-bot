# Setup guide (about 30 minutes, all free)

You'll collect **4 things** and paste them into a file called `.env` on your own computer:

| # | What | Goes in `.env` as |
|---|---|---|
| 1 | Gemini API key | `GEMINI_API_KEY` |
| 2 | Google service account key file (JSON) | saved as `secrets/service-account.json` |
| 3 | Google Sheet ID | `SHEET_ID` |
| 4 | Discord webhook URL | `DISCORD_WEBHOOK_URL` |

> 🔒 **Keys are like passwords.** Never paste them in a chat (including with Claude), a screenshot or a GitHub file. They only go in `.env` and later in GitHub Secrets. `.env` and `secrets/` are already gitignored.

---

## Step 0: make the `.env` file

In the project folder, run this in PowerShell:

```powershell
Copy-Item .env.example .env
New-Item -ItemType Directory -Force secrets
```

Open `.env` in Notepad or VS Code. You'll fill it in as you go.

## Step 1: Gemini API key

1. Go to **https://aistudio.google.com** and sign in with your Google account.
2. Click **Get API key** (left side), then **Create API key**.
3. Copy the key, then paste it in `.env` after `GEMINI_API_KEY=` (replace `paste-your-gemini-key-here`).

> 💸 **Stay on the free tier = no bill, ever.** Don't click **Set up billing** / **Upgrade** and don't add a credit card to Google Cloud. Without billing, Google *can't* charge you: if the free limit runs out, requests just fail with "429" until the limit resets, and the bot retries later. Free-tier messages may be used by Google to improve its AI, which is fine for a demo but worth telling a real client.

## Step 2: Google service account (lets the bot open your Sheet)

1. Go to **https://console.cloud.google.com** and sign in.
2. Top bar: click the project picker, then **New project**. Name it `lead-triage-bot`, then **Create**. Make sure it's selected.
3. Search bar: type **Google Sheets API**, open it, click **Enable**.
4. Search bar: type **Service accounts**, open it, click **+ Create service account**.
   - Name: `triage-bot`, then **Create and continue**, then **Done** (skip the optional steps).
5. Click the new service account, go to the **Keys** tab, then **Add key**, then **Create new key**, then **JSON**, then **Create**. A `.json` file downloads.
6. Move that file into the project's `secrets` folder and rename it to **`service-account.json`**.
7. 🛡️ Limit what the Gemini key can do: in Google Cloud, search **Credentials**, click your Gemini API key → **API restrictions** → **Restrict key** → tick only **Generative Language API** → **Save**. (If you can't find it, skip this. The daily limit in the bot still protects you.)
8. Open the file and copy the `client_email` value (looks like `triage-bot@lead-triage-bot.iam.gserviceaccount.com`). You need it in Step 3.

## Step 3: Google Form + Sheet

1. Go to **https://forms.google.com** and create a **Blank form**. Title: `Contact me`.
2. Add 3 questions:
   - **Name**: Short answer
   - **Email**: Short answer → click **⋮** → **Response validation** → **Text** → **Email**
   - **Message**: Paragraph → click **⋮** → **Response validation** → **Length** → **Maximum character count** → `2000`
   (The bot finds columns by these words, so keep "name", "email" and "message" in the titles.)
3. 🛡️ **Anti-bot question** (stops most spam bots for free): add a 4th question
   - Title: `Quick check: what is 3 + 4?` → Short answer → turn on **Required**
   - **⋮** → **Response validation** → **Number** → **Equal to** → `7` → error text: `Please answer the question`
   - Wrong answers are rejected by Google and never reach your Sheet.
4. Open the **Responses** tab, then **Link to Sheets**, then **Create a new spreadsheet**, then **Create**.
5. In the Sheet that opens:
   - Click **Share**, paste the `client_email` from Step 2, set it to **Editor**, untick "Notify people", then **Share**.
   - Copy the Sheet ID from the address bar: `docs.google.com/spreadsheets/d/`**`THIS_LONG_PART`**`/edit`. Paste it in `.env` after `SHEET_ID=`.
   - Check the tab name at the bottom. It's usually **Form Responses 1**, which is already in `.env`.

## Step 4: Discord webhook

1. In Discord, click **+** (left bar), then **Create My Own**, then **For me and my friends**. Name it `Leads`.
2. Right-click the server, then **Server Settings**, then **Integrations**, then **Webhooks**, then **New Webhook**.
3. Pick the `#general` channel, then click **Copy Webhook URL**.
4. Paste it in `.env` after `DISCORD_WEBHOOK_URL=`.

## Step 5: try it

1. Open your form (the **eye** icon in Google Forms) and send 2–3 test messages. For example, one real-sounding job, one support question and one obvious spam.
2. Dry run (sorts and prints, changes nothing):
   ```powershell
   uv run lead-triage-bot --dry-run
   ```
3. Real run (writes to the Sheet and sends Discord alerts) and saves the leads for the dashboard:
   ```powershell
   uv run lead-triage-bot --export
   ```
4. Look at the Sheet (5 new AI columns), Discord (alerts) and the dashboard at **http://localhost:5500** (it now says "Bot running" and shows your leads).

### Common errors

| Message | Fix |
|---|---|
| `Missing settings in .env: ...` | That line in `.env` is empty or still says `paste-your...` |
| `SpreadsheetNotFound` / `PERMISSION_DENIED` | Share the Sheet with the `client_email` (Step 3.5) and check `SHEET_ID` |
| `WorksheetNotFound` | Set `WORKSHEET_NAME` in `.env` to the exact tab name |
| `API key not valid` | Copy the Gemini key again (Step 1) |
| `429` / `RESOURCE_EXHAUSTED` | Free tier limit. The bot waits and retries; if it keeps happening, try again in a few minutes |

## Step 6: run it every 15 minutes on GitHub (free)

1. Push this project to a **public** GitHub repository (public = unlimited free Actions minutes).
2. On GitHub: **Settings**, then **Secrets and variables**, then **Actions**, then **New repository secret**. Add these 4:
   - `GEMINI_API_KEY`
   - `SHEET_ID`
   - `DISCORD_WEBHOOK_URL`
   - `GOOGLE_SERVICE_ACCOUNT_JSON`: open `secrets/service-account.json`, copy **everything** in it, and paste it as the value
3. Switch the bot on: open the **Variables** tab (next to Secrets), then **New repository variable**: name `BOT_ENABLED`, value `true`. (Until you do this, the timer does nothing, so you get no failure emails.)
   Optional, same tab: `MAX_AI_CALLS_PER_DAY` = `200` (or lower).
4. **Actions** tab, then **Triage new leads**, then **Run workflow** to test. After that it runs by itself every 15 minutes.

> 🔓 The repo is public (so recruiters can see it), but anyone can also read its **Actions logs**. The bot only prints row numbers and categories there, never names or messages. GitHub hides secret values in logs automatically.
>
> GitHub pauses scheduled workflows after **60 days without any commit**. If alerts stop, push any small change or click **Enable workflow** on the Actions tab.

If anything leaks or gets attacked, see [SECURITY.md](SECURITY.md#if-something-goes-wrong).

Done! Send a form message and a Discord alert should arrive within about 15 minutes.
