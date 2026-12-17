// Workflow view: an n8n-style diagram of how the Lead Triage Bot works.
// Each node says what the step does in plain English, shows example data going
// in and out, and names the code file behind it. "Run demo" walks one sample
// lead through every step.
//
// Status is honest: update it as each piece gets built.
//   ready    = code written in src/
//   progress = being built now
//   planned  = not started yet

(() => {
  const W = 88;         // node box size (square, like n8n)
  const H = 88;
  const STAGE = { w: 1220, h: 500 };

  // The sample lead used for examples and the demo (first row of data.js)
  const lead = (window.LEADS || [])[0] || {};
  const clip = (t, n = 90) => (t && t.length > n ? t.slice(0, n - 1) + "…" : t || "");

  const APP = {
    forms:   { color: "#7248b9", svg: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>' },
    clock:   { color: "#64748b", svg: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>' },
    sheets:  { color: "#1e9e5a", svg: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 9v12"/>' },
    gemini:  { color: "#3b74f0", svg: '<path d="M12 3c.6 4.8 3.2 7.4 9 9-5.8 1.6-8.4 4.2-9 9-.6-4.8-3.2-7.4-9-9 5.8-1.6 8.4-4.2 9-9Z"/>' },
    logic:   { color: "#d97706", svg: '<path d="M6 4v6a4 4 0 0 0 4 4h8"/><path d="m15 11 3 3-3 3"/><circle cx="6" cy="19" r="1.5"/>' },
    discord: { color: "#5865f2", svg: '<path d="M7 8.5c3-1.5 7-1.5 10 0M7 15.5c3 1.5 7 1.5 10 0"/><path d="M8 7 6 17M16 7l2 10"/><circle cx="9.5" cy="12" r="1"/><circle cx="14.5" cy="12" r="1"/>' },
    shield:  { color: "#e5484d", svg: '<path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>' },
    web:     { color: "#f0603a", svg: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 4v5"/>' },
    stop:    { color: "#8b8b95", svg: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12h8"/>' },
  };

  const NODES = [
    {
      id: "form", x: 50, y: 40, app: "forms", type: "Trigger", title: "Google Form", sub: "Customer sends a message",
      status: "ready",
      what: "A customer fills in the contact form on the business's website. Google Forms saves each answer as a new row in a Google Sheet automatically, no code needed.",
      tech: "Google Forms, linked to a Google Sheet (setup only, no code)",
      file: null,
      input: null,
      output: { Name: lead["Name"], Email: lead["Email"], Message: clip(lead["Message"]) },
    },
    {
      id: "schedule", x: 50, y: 260, app: "clock", type: "Trigger", title: "Every 15 minutes", sub: "GitHub Actions timer",
      status: "ready",
      what: "A free GitHub Actions timer starts the bot every 15 minutes, so nobody has to run it by hand and no server is needed.",
      tech: "GitHub Actions · cron schedule */15 * * * * · runs the tested Python code",
      file: ".github/workflows/triage.yml",
      input: null,
      output: "Starts a run at :00, :15, :30 and :45 of every hour",
    },
    {
      id: "read", x: 220, y: 150, app: "sheets", type: "Google Sheets", title: "Read new leads", sub: "Rows with no AI result yet",
      status: "ready",
      what: "Opens the Google Sheet and picks out only the rows the AI hasn't handled yet, so no lead is processed twice.",
      tech: "Python · gspread (Google Sheets API) · service account",
      file: "src/lead_triage/sheet.py → pending_leads()",
      input: "All rows in the “Form Responses 1” tab",
      output: [{ row: 2, name: lead["Name"], email: lead["Email"], message: clip(lead["Message"], 60) }],
    },
    {
      id: "guard", x: 390, y: 150, app: "shield", type: "Filter", title: "Spam guard", sub: "Free checks before the AI",
      status: "ready",
      what: "Stops junk before it costs an AI request: messages that are too short, stuffed with links, copies of earlier messages, or the 4th+ message from the same email today. Blocked ones are saved as Spam with the reason, and there's a hard limit of 200 AI calls a day, so a spam bot can never use up the free quota.",
      tech: "Python · rules only, no AI · checked against what's already in the Sheet",
      file: "src/lead_triage/guard.py → block_reason()",
      input: { message: "Buy cheap followers!!! http://… http://… http://… http://…" },
      output: { category: "Spam", summary: "Blocked by spam filter: more than 3 links", gemini_used: false },
    },
    {
      id: "ai", x: 560, y: 150, app: "gemini", type: "AI", title: "Gemini: sort the lead", sub: "Category, urgency, summary, reply",
      status: "ready",
      what: "Sends the message to Google's Gemini AI and asks for a strict JSON answer: what kind of message it is, how urgent (1–5), a one-line summary, and a ready-to-send reply.",
      tech: "Python · google-genai · structured output checked by a Pydantic model",
      file: "src/lead_triage/ai.py → classify() · models.py → Triage",
      input: { message: clip(lead["Message"]) },
      output: {
        category: lead["AI Category"],
        urgency: lead["AI Urgency"],
        summary: lead["AI Summary"],
        suggested_reply: clip(lead["AI Suggested Reply"], 70),
      },
    },
    {
      id: "write", x: 730, y: 150, app: "sheets", type: "Google Sheets", title: "Save results", sub: "Adds 5 AI columns to the row",
      status: "ready",
      what: "Writes the AI's answer back into the same row of the Sheet, plus the time it was processed. This is also how the bot remembers which leads are done.",
      tech: "Python · gspread",
      file: "src/lead_triage/sheet.py → write_result()",
      input: { row: 2, category: lead["AI Category"], urgency: lead["AI Urgency"] },
      output: { "AI Category": lead["AI Category"], "AI Urgency": lead["AI Urgency"], "AI Summary": clip(lead["AI Summary"], 50), "AI Suggested Reply": "…", "Processed At": "2026-12-17 10:45 UTC" },
    },
    {
      id: "if", x: 900, y: 150, app: "logic", type: "If", title: "Is it a real lead?", sub: "Category is not Spam",
      status: "ready",
      what: "Checks the AI's category. Real leads and support requests continue to the Discord alert. Spam stops here, so nobody gets pinged for junk.",
      tech: "Python (one if-statement in the main script)",
      file: "src/lead_triage/main.py → should_alert()",
      input: { category: lead["AI Category"] },
      output: `${lead["AI Category"] === "Spam" ? "false → stop" : "true → send alert"}`,
      ports: ["true", "false"],
    },
    {
      id: "discord", x: 1070, y: 40, app: "discord", type: "Discord", title: "Send alert", sub: "Colour-coded message",
      status: "ready",
      what: "Posts a message in the owner's Discord channel with the category, urgency, summary and suggested reply, so they see hot leads on their phone within minutes.",
      tech: "Python · httpx · Discord webhook",
      file: "src/lead_triage/discord.py → send_alert()",
      input: { category: lead["AI Category"], urgency: lead["AI Urgency"] },
      output: `🔥 ${lead["AI Category"]}: ${lead["Name"]} (urgency ${lead["AI Urgency"]}/5)`,
    },
    {
      id: "skip", x: 1070, y: 260, app: "stop", type: "End", title: "Spam: no alert", sub: "Stays in the Sheet only",
      status: "ready", small: true,
      what: "Spam is still saved in the Sheet (so you can check the AI's decision), but no alert is sent.",
      tech: "Python (same if-statement)",
      file: "src/lead_triage/main.py → should_alert()",
      input: { category: "Spam" },
      output: "Nothing sent",
    },
    {
      id: "dashboard", x: 900, y: 350, app: "web", type: "Dashboard", title: "Triage Inbox", sub: "This website",
      status: "ready",
      what: "The dashboard you're looking at. It shows every lead from the Sheet, most urgent first, with the AI summary and a reply you can edit and send. It shows sample data until the bot is connected.",
      tech: "HTML · CSS · JavaScript (no framework)",
      file: "web/index.html · app.js · styles.css",
      input: "Rows from the Google Sheet",
      output: "Inbox sorted by urgency",
      link: "#inbox",
    },
  ];

  // [from, to, fromPort] — fromPort is "true"/"false" for the If node
  const EDGES = [
    ["form", "read"],
    ["schedule", "read"],
    ["read", "guard"],
    ["guard", "ai"],
    ["ai", "write"],
    ["write", "if"],
    ["if", "discord", "true"],
    ["if", "skip", "false"],
    ["write", "dashboard"],
  ];

  const DEMO = ["form", "schedule", "read", "guard", "ai", "write", "if", "discord", "dashboard"];

  const STATUS = { ready: "Code ready", progress: "In progress", planned: "Planned" };

  const $ = (s) => document.querySelector(s);
  const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  let built = false;
  let selected = null;
  let view = { x: 0, y: 0, s: 1, userMoved: false };
  let demo = null;   // timer while the demo runs

  // ---------- Geometry ----------

  const h = () => H;
  function portOut(n, port) {
    if (n.ports) return { x: n.x + W, y: n.y + (port === "false" ? H - 26 : 26) };
    return { x: n.x + W, y: n.y + h(n) / 2 };
  }
  const portIn = (n) => ({ x: n.x, y: n.y + h(n) / 2 });

  function edgePath(a, b) {
    const dx = Math.max(50, Math.abs(b.x - a.x) / 2);
    return `M${a.x},${a.y} C${a.x + dx},${a.y} ${b.x - dx},${b.y} ${b.x},${b.y}`;
  }

  // ---------- Build the canvas ----------

  function build() {
    const stage = $("#wf-stage");
    stage.style.width = `${STAGE.w}px`;
    stage.style.height = `${STAGE.h}px`;

    const edges = EDGES.map(([from, to, port]) => {
      const a = portOut(byId[from], port);
      const b = portIn(byId[to]);
      const d = edgePath(a, b);
      const label = port ? `<text class="wf-edge-label" x="${a.x + 12}" y="${a.y + (port === "false" ? 18 : -9)}">${port}</text>` : "";
      return `<g class="wf-edge" data-from="${from}" data-to="${to}"><path class="wf-edge-line" d="${d}"/><path class="wf-edge-flow" d="${d}"/>${label}</g>`;
    }).join("");

    const nodes = NODES.map((n) => {
      const app = APP[n.app];
      const outs = n.ports
        ? n.ports.map((p) => `<span class="wf-port out" style="top:${p === "false" ? H - 26 : 26}px"></span>`).join("")
        : ["discord", "skip", "dashboard"].includes(n.id) ? "" : '<span class="wf-port out"></span>';
      const ins = n.type === "Trigger" ? "" : '<span class="wf-port in"></span>';
      return `
        <div class="wf-node ${n.type === "Trigger" ? "is-trigger" : ""}" data-id="${n.id}" style="left:${n.x}px;top:${n.y}px;--app:${app.color}">
          <button type="button" class="wf-box" aria-label="${esc(n.title)}: ${esc(n.sub)}. ${STATUS[n.status]}.">
            ${ins}${outs}
            <span class="wf-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${app.svg}</svg></span>
            <span class="wf-status st-${n.status}" title="${STATUS[n.status]}"></span>
            ${n.type === "Trigger" ? '<span class="wf-bolt" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M13 3 5 14h6l-1 7 8-11h-6l1-7Z"/></svg></span>' : ""}
          </button>
          <span class="wf-label">
            <span class="wf-title">${esc(n.title)}</span>
            <span class="wf-sub">${esc(n.sub)}</span>
          </span>
        </div>`;
    }).join("");

    stage.innerHTML = `<svg class="wf-edges" width="${STAGE.w}" height="${STAGE.h}" viewBox="0 0 ${STAGE.w} ${STAGE.h}" aria-hidden="true">${edges}</svg>${nodes}`;

    // Phone: vertical list of the same steps
    $("#wf-steps").innerHTML = DEMO.concat("skip").map((id, i) => {
      const n = byId[id];
      const app = APP[n.app];
      return `
        <li class="wf-step" style="--app:${app.color}">
          <span class="wf-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${app.svg}</svg></span>
          <div class="wf-step-body">
            <p class="wf-step-top"><span class="wf-type">${i + 1}. ${esc(n.type)}</span><span class="st st-${n.status}">${STATUS[n.status]}</span></p>
            <p class="wf-title">${esc(n.title)}</p>
            <p class="wf-step-what">${esc(n.what)}</p>
            ${n.file ? `<p class="wf-file"><code>${esc(n.file)}</code></p>` : ""}
          </div>
        </li>`;
    }).join("");

    bindCanvas();
    built = true;
  }

  // ---------- Inspector (right panel) ----------

  function fmt(value) {
    if (value == null) return "";
    if (typeof value === "string") return esc(value);
    return esc(JSON.stringify(value, null, 2));
  }

  function renderInspector() {
    const el = $("#wf-inspector");
    const n = selected && byId[selected];
    if (!n) {
      el.innerHTML = `
        <div class="wf-ins-inner">
          <p class="wf-ins-kicker">Overview</p>
          <h2 class="wf-ins-title">Lead Triage Bot</h2>
          <p class="wf-ins-text">Small businesses lose customers because hot leads sit unread next to spam. This bot reads every new form message, lets AI decide what it is and how urgent it is, drafts a reply, and alerts the owner about the ones that matter.</p>
          <p class="section-title">Built with</p>
          <div class="wf-chips">
            <span>Python</span><span>Gemini API</span><span>Spam protection</span><span>Google Sheets API</span><span>Discord webhooks</span><span>GitHub Actions</span><span>Pydantic</span><span>HTML/CSS/JS</span>
          </div>
          <p class="section-title">Tested</p>
          <p class="wf-ins-text">30 automated tests (pytest), including spam floods and limits, run on every push with GitHub Actions. Gemini, Sheets and Discord are faked, so tests need no keys.</p>
          <p class="section-title">Cost to run</p>
          <p class="wf-ins-text">₱0. Every service used has a free tier.</p>
          <p class="wf-ins-tip">Click any step on the left, or press <strong>Run demo</strong> to follow one lead through the whole flow.</p>
        </div>`;
      return;
    }
    const app = APP[n.app];
    el.innerHTML = `
      <div class="wf-ins-inner" style="--app:${app.color}">
        <button type="button" class="wf-ins-close" data-act="close" aria-label="Back to overview">
          <svg class="ico" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>
        <div class="wf-ins-head">
          <span class="wf-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${app.svg}</svg></span>
          <div>
            <p class="wf-ins-kicker">${esc(n.type)}</p>
            <h2 class="wf-ins-title">${esc(n.title)}</h2>
          </div>
        </div>
        <span class="st st-${n.status}">${STATUS[n.status]}</span>
        <p class="section-title">What it does</p>
        <p class="wf-ins-text">${esc(n.what)}</p>
        ${n.input != null ? `<p class="section-title">Input</p><pre class="wf-code">${fmt(n.input)}</pre>` : ""}
        ${n.output != null ? `<p class="section-title">Output</p><pre class="wf-code is-out">${fmt(n.output)}</pre>` : ""}
        <p class="section-title">How it's built</p>
        <p class="wf-ins-text">${esc(n.tech)}</p>
        ${n.file ? `<p class="wf-file"><code>${esc(n.file)}</code></p>` : ""}
        ${n.link ? `<a class="btn" href="${n.link}">Open the Inbox</a>` : ""}
      </div>`;
  }

  function selectNode(id) {
    selected = id;
    document.querySelectorAll(".wf-node").forEach((b) => b.classList.toggle("is-selected", b.dataset.id === id));
    renderInspector();
  }

  // ---------- Pan & zoom ----------

  function applyView() {
    $("#wf-stage").style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.s})`;
    $("#wf-stage").style.setProperty("--zs", view.s);
  }

  function fit() {
    const c = $("#wf-canvas");
    if (!c.clientWidth) return;
    const pad = 32;
    const s = Math.min((c.clientWidth - pad * 2) / STAGE.w, (c.clientHeight - pad * 2 - 20) / STAGE.h, 1.1);
    view = { s, x: (c.clientWidth - STAGE.w * s) / 2, y: (c.clientHeight - STAGE.h * s) / 2 - 8, userMoved: false };
    applyView();
  }

  function zoomBy(factor, cx, cy) {
    const c = $("#wf-canvas").getBoundingClientRect();
    const px = cx ?? c.width / 2;
    const py = cy ?? c.height / 2;
    const s = Math.min(2, Math.max(0.3, view.s * factor));
    view.x = px - ((px - view.x) * s) / view.s;
    view.y = py - ((py - view.y) * s) / view.s;
    view.s = s;
    view.userMoved = true;
    applyView();
  }

  function bindCanvas() {
    const canvas = $("#wf-canvas");
    let drag = null;

    canvas.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".wf-box, .wf-label, .wf-zoom")) return;
      drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
      canvas.setPointerCapture(e.pointerId);
      canvas.classList.add("is-dragging");
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!drag) return;
      view.x = drag.vx + (e.clientX - drag.x);
      view.y = drag.vy + (e.clientY - drag.y);
      view.userMoved = true;
      applyView();
    });
    const end = () => { drag = null; canvas.classList.remove("is-dragging"); };
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);

    // Ctrl + scroll (or trackpad pinch) zooms, like Figma and n8n
    canvas.addEventListener("wheel", (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      zoomBy(e.deltaY < 0 ? 1.1 : 0.9, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });

    canvas.querySelector(".wf-zoom").addEventListener("click", (e) => {
      const z = e.target.closest("[data-zoom]")?.dataset.zoom;
      if (z === "in") zoomBy(1.15);
      if (z === "out") zoomBy(1 / 1.15);
      if (z === "fit") fit();
    });

    $("#wf-stage").addEventListener("click", (e) => {
      const node = e.target.closest(".wf-box, .wf-label")?.closest(".wf-node");
      if (node) { stopDemo(); selectNode(node.dataset.id); }
    });

    $("#wf-inspector").addEventListener("click", (e) => {
      if (e.target.closest('[data-act="close"]')) selectNode(null);
    });

    new ResizeObserver(() => { if (!view.userMoved) fit(); }).observe(canvas);
  }

  // ---------- Demo: follow one lead through the flow ----------

  function clearRun() {
    document.querySelectorAll(".wf-node").forEach((n) => n.classList.remove("is-running", "is-done"));
    document.querySelectorAll(".wf-edge").forEach((e) => e.classList.remove("is-flowing", "is-done"));
  }

  function stopDemo() {
    if (!demo) return;
    clearTimeout(demo);
    demo = null;
    $("#wf-run span").textContent = "Run demo";
    $("#wf-run").classList.remove("is-running");
  }

  function runDemo() {
    if (demo) { stopDemo(); clearRun(); return; }
    clearRun();
    $("#wf-run span").textContent = "Stop";
    $("#wf-run").classList.add("is-running");
    let i = 0;
    const step = () => {
      const id = DEMO[i];
      const prev = DEMO[i - 1];
      if (prev) document.querySelector(`.wf-node[data-id="${prev}"]`).classList.replace("is-running", "is-done");
      document.querySelectorAll(`.wf-edge[data-to="${id}"]`).forEach((e) => {
        if (DEMO.slice(0, i).includes(e.dataset.from)) e.classList.add("is-flowing");
      });
      document.querySelector(`.wf-node[data-id="${id}"]`).classList.add("is-running");
      selectNode(id);
      i += 1;
      if (i < DEMO.length) {
        demo = setTimeout(step, 1700);
      } else {
        demo = setTimeout(() => {
          document.querySelector(`.wf-node[data-id="${id}"]`).classList.replace("is-running", "is-done");
          document.querySelectorAll(".wf-edge.is-flowing").forEach((e) => e.classList.replace("is-flowing", "is-done"));
          stopDemo();
        }, 1700);
      }
    };
    step();
  }

  // ---------- Public ----------

  window.Workflow = {
    show() {
      if (!built) {
        build();
        $("#wf-run").addEventListener("click", runDemo);
        // Only show legend entries that some step actually uses
        const used = new Set(NODES.map((n) => n.status));
        document.querySelectorAll(".wf-legend .st").forEach((el) => {
          el.hidden = ![...used].some((st) => el.classList.contains(`st-${st}`));
        });
      }
      renderInspector();
      requestAnimationFrame(() => { if (!view.userMoved) fit(); });
    },
    hide() { stopDemo(); },
  };
})();
