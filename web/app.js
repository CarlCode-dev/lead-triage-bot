// Triage: lead inbox. Shows the leads the bot sorted, most urgent first.
// Data comes from window.LEADS (see data.js); each lead uses the Google Sheet's
// column names, e.g. lead["AI Category"].

const OWNER_NAME = "Carl";

const CATEGORIES = [
  { name: "Hot Lead",  short: "Hot",     color: "var(--hot)" },
  { name: "Warm Lead", short: "Warm",    color: "var(--warm)" },
  { name: "Support",   short: "Support", color: "var(--support)" },
  { name: "Spam",      short: "Spam",    color: "var(--spam)" },
];
const colorOf = (category) => (CATEGORIES.find((c) => c.name === category) || CATEGORIES[3]).color;

const URGENCY_WORDS = { 5: "Reply within the hour", 4: "Reply today", 3: "Reply in 1–2 days", 2: "Can wait a few days", 1: "Can wait a week" };

const REPLIED_KEY = "triage:replied";
const THEME_KEY = "triage:theme";

// ---------- State ----------

// Real Google Forms headers vary ("Email address", "Your message"...), so find
// columns by keyword, the same way the Python bot does.
function pick(row, keyword) {
  const key = Object.keys(row).find((k) => !k.startsWith("AI ") && k.toLowerCase().includes(keyword));
  return key ? String(row[key] ?? "") : "";
}

function toLeads(rows) {
  return rows
    .filter((row) => row["AI Category"])            // not sorted yet: the bot picks it up next run
    .map((row, i) => ({
      id: `${i}:${row["Timestamp"] || ""}`,
      name: pick(row, "name") || "Unknown",
      email: pick(row, "email"),
      message: pick(row, "message"),
      category: row["AI Category"],
      urgency: Number(row["AI Urgency"]) || 1,
      summary: row["AI Summary"] || "",
      reply: row["AI Suggested Reply"] || "",
      submitted: parseSheetDate(row["Timestamp"]),
      processed: parseProcessed(row["Processed At"]),
    }));
}

let leads = toLeads(window.LEADS || []);

const state = {
  filter: "all",
  query: "",
  sort: "urgency",
  hideReplied: false,
  selectedId: null,
  replied: new Set(JSON.parse(localStorage.getItem(REPLIED_KEY) || "[]")),
};

// ---------- Helpers ----------

const $ = (sel) => document.querySelector(sel);
let isSample = window.LEADS_SOURCE === "sample";

function escapeHTML(text) {
  // Sheet data comes from a public form, so never trust it as HTML.
  return String(text).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}

function parseSheetDate(value) {
  // Google Forms writes "12/17/2026 9:42:10"
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(value || "");
  if (!m) return new Date(value || Date.now());
  const [, mo, d, y, h, mi, s] = m.map(Number);
  return new Date(y, mo - 1, d, h, mi, s || 0);
}

function parseProcessed(value) {
  // The bot writes "2026-12-17 10:45 UTC"; sample data uses ISO time
  if (!value) return null;
  const d = new Date(String(value).replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}(?::\d{2})?) UTC$/, "$1T$2Z"));
  return Number.isNaN(d.getTime()) ? null : d;
}

function duration(seconds) {
  if (seconds < 90) return `${Math.max(1, Math.round(seconds))}<small>s</small>`;
  if (seconds < 5400) return `${Math.round(seconds / 60)}<small>m</small>`;
  return `${Math.round(seconds / 3600)}<small>h</small>`;
}

function timeAgo(date) {
  const mins = Math.round((Date.now() - date.getTime()) / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  return `${days}d`;
}

function fullDate(date) {
  return date.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";
}

function hueOf(text) {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

function avatarHTML(lead, { urgentDot = false } = {}) {
  return `<span class="avatar" style="--h:${hueOf(lead.name)}" aria-hidden="true">${escapeHTML(initials(lead.name))}${urgentDot ? '<span class="urgent"></span>' : ""}</span>`;
}

function urgencyHTML(urgency) {
  const pips = [1, 2, 3, 4, 5].map((n) => `<i class="${n <= urgency ? "on" : ""}"></i>`).join("");
  return `<span class="urgency" title="Urgency ${urgency} of 5"><span class="pips" aria-hidden="true">${pips}</span>${urgency}/5</span>`;
}

const isToday = (date) => date.toDateString() === new Date().toDateString();
const isOpen = (l) => !state.replied.has(l.id);
const selectedLead = () => leads.find((l) => l.id === state.selectedId);

function visibleLeads() {
  const q = state.query.trim().toLowerCase();
  return leads
    .filter((l) => state.filter === "all" || l.category === state.filter)
    .filter((l) => !state.hideReplied || isOpen(l))
    .filter((l) => !q || `${l.name} ${l.email} ${l.message} ${l.summary}`.toLowerCase().includes(q))
    .sort((a, b) =>
      state.sort === "urgency" ? b.urgency - a.urgency || b.submitted - a.submitted : b.submitted - a.submitted
    );
}

function saveReplied() {
  localStorage.setItem(REPLIED_KEY, JSON.stringify([...state.replied]));
}

// Toast, optionally with one action button (e.g. "Mark as replied")
let toastTimer;
function toast(text, action) {
  const el = $("#toast");
  el.replaceChildren(document.createTextNode(text));
  el.classList.toggle("has-action", Boolean(action));
  if (action) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = action.label;
    btn.addEventListener("click", () => { el.classList.remove("show"); action.run(); });
    el.append(btn);
  }
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), action ? 6000 : 1800);
}

// ---------- Icons ----------

const ICON = {
  inbox: '<svg viewBox="0 0 24 24"><path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5.5 5h13L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Z"/></svg>',
  reply: '<svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5A5.5 5.5 0 0 1 20 14.5 5.5 5.5 0 0 1 14.5 20H11"/></svg>',
  flame: '<svg viewBox="0 0 24 24"><path d="M12 3s5 4.5 5 9.5A5 5 0 0 1 7 12.5C7 10 8.5 8.5 8.5 8.5S9 11 11 11c0-3 1-8 1-8Z"/></svg>',
  bolt:  '<svg viewBox="0 0 24 24"><path d="M13 3 5 14h6l-1 7 8-11h-6l1-7Z"/></svg>',
  spark: '<svg viewBox="0 0 24 24"><path d="M12 2c.5 4.8 2.7 7 7.5 7.5-4.8.5-7 2.7-7.5 7.5-.5-4.8-2.7-7-7.5-7.5C9.3 9 11.5 6.8 12 2Z"/><path d="M19 15c.2 2 1 2.8 3 3-2 .2-2.8 1-3 3-.2-2-1-2.8-3-3 2-.2 2.8-1 3-3Z"/></svg>',
  copy:  '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"/></svg>',
  send:  '<svg viewBox="0 0 24 24"><path d="M21 3 10.5 13.5"/><path d="m21 3-6.5 18-4-7.5L3 9.5 21 3Z"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
  back:  '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  chev:  '<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>',
  alert: '<svg viewBox="0 0 24 24"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg>',
};

// ---------- Render: header + sidebar status ----------

function renderHeader() {
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  $("#greeting").textContent = `${hello}, ${OWNER_NAME}`;

  const open = leads.filter((l) => isOpen(l) && l.category !== "Spam");
  $("#nav-open").textContent = open.length;

  // Be honest about where the data comes from (shown once, in the sidebar)
  document.querySelectorAll(".conn-ok").forEach((dot) => {
    dot.classList.toggle("is-pending", isSample);
    dot.parentElement.title = `${dot.parentElement.textContent.trim()}: ${isSample ? "not connected yet" : "connected"}`;
  });
  const card = $("#bot-card");
  card.classList.toggle("is-demo", isSample);
  card.title = isSample ? "Demo mode: sample data" : "Bot running";
  $("#bot-title").textContent = isSample ? "Demo mode" : "Bot running";
  $("#bot-text").textContent = isSample ? "Showing sample leads until the bot is connected" : "Checks the form every 15 min";
  const last = leads.reduce((a, l) => (l.processed && l.processed > a ? l.processed : a), new Date(0));
  $("#bot-sync").textContent = last.getTime() ? `Last lead sorted ${timeAgo(last)} ago` : "";
}

// ---------- Render: KPI strip ----------

function renderKPIs() {
  const today = leads.filter((l) => isToday(l.submitted));
  const open = leads.filter((l) => isOpen(l) && l.category !== "Spam");
  const urgent = open.filter((l) => l.urgency >= 5).length;
  const hot = leads.filter((l) => l.category === "Hot Lead");
  const hotOpen = hot.filter(isOpen).length;
  const speeds = leads.filter((l) => l.processed && l.processed >= l.submitted).map((l) => (l.processed - l.submitted) / 1000);
  const avgSpeed = speeds.length ? Math.round(speeds.reduce((a, b) => a + b, 0) / speeds.length) : 0;

  const mix = CATEGORIES.map((c, i) => {
    const n = today.filter((l) => l.category === c.name).length;
    return n ? `<span style="flex:${n};background:${c.color};animation-delay:${200 + i * 80}ms" title="${c.short}: ${n}"></span>` : "";
  }).join("");

  const cards = [
    { label: "Leads today", icon: ICON.inbox, color: "var(--text-2)", value: today.length, extra: `<div class="kpi-bar" aria-hidden="true">${mix}</div>` },
    { label: "Need a reply", icon: ICON.reply, color: "var(--accent)", value: open.length,
      extra: urgent ? `<span class="kpi-foot is-alert">${urgent} within the hour</span>` : `<span class="kpi-foot">nothing urgent</span>` },
    { label: "Hot leads", icon: ICON.flame, color: "var(--hot)", value: hot.length, extra: `<span class="kpi-foot">${hotOpen} waiting</span>` },
    { label: "Time to sort", icon: ICON.bolt, color: "var(--warm)", value: speeds.length ? duration(avgSpeed) : "–", extra: `<span class="kpi-foot">average</span>` },
  ];

  $("#kpis").innerHTML = cards.map((c, i) => `
    <div class="kpi" style="--i:${i};--c:${c.color}">
      <span class="kpi-icon" aria-hidden="true">${c.icon}</span>
      <div class="kpi-body">
        <p class="kpi-label">${c.label}</p>
        <div class="kpi-line"><p class="kpi-value">${c.value}</p>${c.extra}</div>
      </div>
    </div>`).join("");
}

// ---------- Render: tabs ----------

function renderTabs() {
  const count = (cat) => leads.filter((l) => (cat === "all" || l.category === cat) && isOpen(l)).length;
  const items = [{ name: "all", short: "All" }, ...CATEGORIES];
  $("#tabs").innerHTML = items.map((c) => `
    <button type="button" class="tab" role="tab" data-filter="${c.name}" aria-selected="${state.filter === c.name}" style="--c:${c.color || "transparent"}">
      ${c.color ? '<span class="dot"></span>' : ""}${c.short}<span class="count">${count(c.name)}</span>
    </button>`).join("");
  updateTabFade();
}

// Fade the tab row's edge when more tabs are hidden that way
function updateTabFade() {
  const t = $("#tabs");
  $("#tabs-wrap").classList.toggle("fade-left", t.scrollLeft > 2);
  $("#tabs-wrap").classList.toggle("fade-right", t.scrollLeft + t.clientWidth < t.scrollWidth - 2);
}

// ---------- Render: list ----------

function renderList({ animate = false } = {}) {
  const list = visibleLeads();
  $("#empty").hidden = list.length > 0;
  $("#leads").classList.toggle("no-anim", !animate);
  $("#list-count").textContent = `${list.length} ${list.length === 1 ? "lead" : "leads"}`;

  if (!list.some((l) => l.id === state.selectedId)) state.selectedId = list[0]?.id ?? null;

  $("#leads").innerHTML = list.map((l, i) => {
    const replied = !isOpen(l);
    const urgentDot = l.category === "Hot Lead" && l.urgency >= 5 && !replied;
    return `
    <li>
      <button type="button" class="lead ${replied ? "is-replied" : ""}" data-id="${l.id}"
        aria-selected="${l.id === state.selectedId}" style="--c:${colorOf(l.category)};--i:${Math.min(i, 12)}">
        ${avatarHTML(l, { urgentDot })}
        <span class="lead-name">${escapeHTML(l.name)}</span>
        <time class="lead-time" datetime="${l.submitted.toISOString()}">${timeAgo(l.submitted)}</time>
        <p class="lead-summary">${escapeHTML(l.summary || l.message)}</p>
        <span class="lead-meta">
          <span class="badge">${escapeHTML(l.category)}</span>
          ${urgencyHTML(l.urgency)}
          ${replied ? `<span class="replied-tag">${l.category === "Spam" ? "Dismissed" : "Replied"}</span>` : ""}
        </span>
      </button>
    </li>`;
  }).join("");
}

// ---------- Render: detail (reply first, original message last) ----------

function renderDetail() {
  const el = $("#detail");
  const l = selectedLead();
  if (!l) {
    el.innerHTML = '<div class="detail-empty"><div><strong>No lead selected</strong>Pick a lead to see its AI summary and a ready reply.</div></div>';
    return;
  }

  const replied = !isOpen(l);
  const isSpam = l.category === "Spam";
  const speed = l.processed && l.processed >= l.submitted ? duration((l.processed - l.submitted) / 1000).replace(/<\/?small>/g, "") : null;

  // Header button: secondary for real leads (the main action is replying), primary for spam
  const headBtn = isSpam
    ? `<button type="button" class="btn ${replied ? "btn-done" : "btn-primary"}" data-action="toggle-replied">${ICON.check} ${replied ? "Dismissed" : "Dismiss"}</button>`
    : `<button type="button" class="btn ${replied ? "btn-done" : ""}" data-action="toggle-replied">${ICON.check} ${replied ? "Replied" : "Mark replied"}</button>`;

  el.innerHTML = `
    <div class="detail-inner" style="--c:${colorOf(l.category)}">
      <button type="button" class="back" data-action="back">${ICON.back} Inbox</button>

      <div class="d-head">
        ${avatarHTML(l)}
        <div class="d-who">
          <h2 class="d-name">${escapeHTML(l.name)}</h2>
          <div class="d-sub">
            ${l.email ? `<a href="mailto:${escapeHTML(l.email)}">${escapeHTML(l.email)}</a>` : ""}
            <span>${fullDate(l.submitted)}</span>
          </div>
        </div>
        ${headBtn}
      </div>

      <div class="d-tags">
        <span class="badge">${escapeHTML(l.category)}</span>
        ${urgencyHTML(l.urgency)}
        <span class="d-when ${l.urgency >= 5 && !replied ? "is-urgent" : ""}">${escapeHTML(URGENCY_WORDS[l.urgency] || "")}</span>
      </div>

      <section class="ai-card">
        <p class="ai-label">${ICON.spark} AI summary</p>
        <p class="ai-text">${escapeHTML(l.summary || "No summary yet.")}</p>
        <div class="ai-foot"><span>Sorted by Gemini${speed ? ` ${speed} after it arrived` : ""}</span></div>
      </section>

      ${isSpam ? `
        <p class="section-title">Reply</p>
        <div class="spam-note">${ICON.alert}
          <span><strong>Looks like spam.</strong> The bot didn't write a reply. Don't open any links in it.</span>
        </div>` : `
        <p class="section-title">Suggested reply</p>
        <div class="composer">
          <textarea id="reply" aria-label="Suggested reply, you can edit it">${escapeHTML(l.reply)}</textarea>
          <div class="composer-bar">
            <span class="composer-hint">Written by AI · edit before sending</span>
            <button type="button" class="btn" data-action="copy">${ICON.copy} Copy</button>
            ${l.email ? `<button type="button" class="btn btn-primary" data-action="mail">${ICON.send} Reply by email</button>` : ""}
          </div>
        </div>`}

      <details class="original">
        <summary>${ICON.chev}<span class="sum-label">Original message</span><span class="peek">${escapeHTML(l.message)}</span></summary>
        <p class="message">${escapeHTML(l.message)}</p>
      </details>
    </div>`;
}

function render() {
  renderHeader();
  renderKPIs();
  renderTabs();
  renderList({ animate: true });
  renderDetail();
}

// Moving between leads only updates the selection and the detail,
// so the list doesn't replay its entrance animation.
function select(id, { open = true } = {}) {
  state.selectedId = id;
  document.querySelectorAll(".lead").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.id === id)));
  document.querySelector(`.lead[data-id="${id}"]`)?.scrollIntoView({ block: "nearest" });
  renderDetail();
  $("#detail").scrollTop = 0;
  if (open) $("#detail").classList.add("is-open");
}

// ---------- Actions ----------

async function copyReply() {
  const box = $("#reply");
  if (!box) return;
  try {
    await navigator.clipboard.writeText(box.value);
    toast("Reply copied");
  } catch {
    box.select();
    toast("Press Ctrl+C to copy");
  }
}

function replyByEmail() {
  const l = selectedLead();
  if (!l || !l.email || !$("#reply")) return;
  const subject = encodeURIComponent("Re: your message");
  const body = encodeURIComponent($("#reply").value);
  window.location.href = `mailto:${l.email}?subject=${subject}&body=${body}`;
  if (isOpen(l)) {
    const id = l.id;
    toast("Email opened", { label: "Mark as replied", run: () => setReplied(id, true) });
  }
}

function setReplied(id, done) {
  const lead = leads.find((l) => l.id === id);
  if (!lead || isOpen(lead) === !done) return;
  done ? state.replied.add(id) : state.replied.delete(id);
  saveReplied();
  toast(done ? (lead.category === "Spam" ? "Dismissed" : "Marked as replied") : "Moved back to open");
  renderHeader();
  renderKPIs();
  renderTabs();
  renderList();
  renderDetail();
}

function toggleReplied() {
  const l = selectedLead();
  if (l) setReplied(l.id, isOpen(l));
}

function move(step) {
  const ids = visibleLeads().map((l) => l.id);
  if (!ids.length) return;
  const i = ids.indexOf(state.selectedId);
  select(ids[Math.min(ids.length - 1, Math.max(0, i + step))], { open: false });
}

// ---------- Popovers (filter menu, shortcuts) ----------

function setPopover(btn, open) {
  const pop = document.getElementById(btn.getAttribute("aria-controls"));
  pop.hidden = !open;
  btn.setAttribute("aria-expanded", String(open));
}
function closePopovers(except) {
  document.querySelectorAll('[aria-controls][aria-expanded="true"]').forEach((b) => { if (b !== except) setPopover(b, false); });
}
["#filter-btn", "#help-btn"].forEach((sel) => {
  $(sel).addEventListener("click", (e) => {
    e.stopPropagation();
    const btn = e.currentTarget;
    closePopovers(btn);
    setPopover(btn, btn.getAttribute("aria-expanded") !== "true");
  });
});
document.addEventListener("click", (e) => { if (!e.target.closest(".popover")) closePopovers(); });

// ---------- Events ----------

$("#tabs").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-filter]");
  if (!btn || btn.dataset.filter === state.filter) return;
  state.filter = btn.dataset.filter;
  renderTabs();
  btn.scrollIntoView({ block: "nearest", inline: "nearest" });
  renderList({ animate: true });
  renderDetail();
});
$("#tabs").addEventListener("scroll", updateTabFade, { passive: true });
window.addEventListener("resize", updateTabFade);

$("#leads").addEventListener("click", (e) => {
  const btn = e.target.closest(".lead");
  if (btn) select(btn.dataset.id);
});

$("#search").addEventListener("input", (e) => {
  state.query = e.target.value;
  renderList();
  renderDetail();
});

$("#filter-pop").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-sort]");
  if (!btn) return;
  state.sort = btn.dataset.sort;
  document.querySelectorAll("[data-sort]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
  $("#filter-label").textContent = btn.textContent;
  renderList();
});

$("#hide-replied").addEventListener("change", (e) => {
  state.hideReplied = e.target.checked;
  renderList();
  renderDetail();
});

$("#detail").addEventListener("click", (e) => {
  const action = e.target.closest("[data-action]")?.dataset.action;
  if (action === "copy") copyReply();
  if (action === "mail") replyByEmail();
  if (action === "toggle-replied") toggleReplied();
  if (action === "back") $("#detail").classList.remove("is-open");
});

// ---------- Pages: Inbox and Workflow (switched by the address, e.g. #workflow) ----------

let currentView = "inbox";
function showView(view) {
  currentView = view === "workflow" ? "workflow" : "inbox";
  const isWf = currentView === "workflow";
  $("#view-inbox").hidden = isWf;
  $("#view-workflow").hidden = !isWf;
  $(".search").hidden = isWf;
  $("#help-btn").parentElement.hidden = isWf;
  $("#page-title").textContent = isWf ? "Workflow" : "Inbox";
  if (isWf) $("#greeting").textContent = "How the bot works, step by step";
  else renderHeader();
  document.querySelectorAll(".nav-item[data-view]").forEach((a) => {
    const on = a.dataset.view === currentView;
    a.classList.toggle("is-active", on);
    on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  });
  closePopovers();
  if (isWf) window.Workflow?.show();
  else window.Workflow?.hide();
}
window.addEventListener("hashchange", () => showView(location.hash.slice(1)));

document.querySelectorAll('.nav-item[aria-disabled="true"]').forEach((a) =>
  a.addEventListener("click", (e) => { e.preventDefault(); toast("Settings are coming soon"); })
);

// Light / dark switch (top right). The choice is saved in this browser.
function applyThemeLabel() {
  const dark = document.documentElement.dataset.theme === "dark";
  $("#theme-toggle").setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  $("#theme-toggle").title = dark ? "Light mode" : "Dark mode";
}
$("#theme-toggle").addEventListener("click", () => {
  const root = document.documentElement;
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  root.classList.add("theme-anim");
  root.dataset.theme = next;
  localStorage.setItem(THEME_KEY, next);
  applyThemeLabel();
  setTimeout(() => root.classList.remove("theme-anim"), 300);
});
applyThemeLabel();

// Keyboard shortcuts
document.addEventListener("keydown", (e) => {
  const typing = Boolean(e.target.closest?.("input, textarea"));
  if (e.key === "Escape") {
    if (typing) e.target.blur();
    closePopovers();
    $("#detail").classList.remove("is-open");
    return;
  }
  if (typing || e.ctrlKey || e.metaKey || e.altKey || currentView !== "inbox") return;
  const key = e.key.toLowerCase();
  if (key === "j" || e.key === "ArrowDown") { e.preventDefault(); move(1); }
  else if (key === "k" || e.key === "ArrowUp") { e.preventDefault(); move(-1); }
  else if (e.key === "/") { e.preventDefault(); $("#search").focus(); }
  else if (e.key === "?") { closePopovers($("#help-btn")); setPopover($("#help-btn"), $("#help-pop").hidden); }
  else if (key === "c") copyReply();
  else if (key === "e") replyByEmail();
  else if (key === "r") toggleReplied();
});

// Keep "5m" labels fresh
setInterval(() => {
  document.querySelectorAll(".lead-time").forEach((t) => { t.textContent = timeAgo(new Date(t.getAttribute("datetime"))); });
}, 60_000);

render();

// On your own computer, show the real leads the bot exported (uv run lead-triage-bot --export).
// The public demo never tries this, so it always shows sample data.
if (["localhost", "127.0.0.1"].includes(location.hostname)) {
  fetch("leads.local.json", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((rows) => {
      if (!Array.isArray(rows)) return;
      leads = toLeads(rows);
      isSample = false;
      state.selectedId = null;
      render();
      if (currentView === "workflow") showView("workflow");
    })
    .catch(() => {});
}
// workflow.js loads after this file, so pick the starting page once everything is ready
window.addEventListener("DOMContentLoaded", () => showView(location.hash.slice(1)));
