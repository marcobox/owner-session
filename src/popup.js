// The popup: "Send this site" (with the other domains its login needs), "Several open tabs", the sessions list,
// revoke, revoke all.
//
// ⚠ A COOKIE VALUE IS A LIVE LOGIN. It is read from chrome.cookies only at the moment of the send, goes straight
//   into the request body, and is never logged, shown, stored or kept in a variable past that call. The popup
//   shows NAMES only, and builds every piece of page text with textContent, never innerHTML.
// ⚠ A host permission exists only while it is needed: requested at the click — for every domain of every entry,
//   in ONE prompt — and removed after the send or the cancel; "tabs" only while the tab list is read
//   (lib/send.js). background.js drops anything a closed popup left behind.
// ⚠ After EVERY revoke the popup says the session is still live at the site, with a "Sign out at <site>" link for
//   each domain of the entry: our copy is gone, the site's session is not.
import { call, clearToken, getToken } from "./lib/api.js";
import {
  askForEntries, entryCookies, forgetPreparing, openTabs, pageHosts, readNames, releaseEntries, rememberPreparing,
  takePreparing,
} from "./lib/send.js";
import {
  checkQueries, deniedOf, deviceLabel, extraDomainCandidates, hostOf, remaining, signOutUrl, siteCandidates,
  siteProblem, tabSites, ttlChoices, within,
} from "./lib/site.js";

const $ = (id) => document.getElementById(id);
let config = null;          // the intake's /v1/config: the lifetimes the server enforces
const verdicts = new Map(); // site -> the deny pattern the intake named, or null — asked of /v1/check (kubi#559)
let tab = null;             // the active tab: {id, host}
let hosts = [];             // the hosts the active page loaded from (A's candidates)
let pending = [];           // the entries on the confirm panel: [{site, ttl, domains}]
let askedFor = [];          // what the last prompt granted — every ticked domain, released even if it had no cookie

function show(id, on) { $(id).hidden = !on; }

function say(text, kind = "") {
  const r = $("result");
  r.textContent = text;           // a role="status" live region, never hidden: an empty one shows nothing
  r.className = `status ${kind}`;
  if (!text) $("signout-links").replaceChildren();
}

function el(tag, props = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "on") for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
    else if (k in e) e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...children);
  return e;
}

function fill(select, values, chosen) {
  select.replaceChildren(...values.map((v) => el("option", { value: v, textContent: v, selected: v === chosen })));
}

/** "Sign out at <site>" for each domain the revoked entries spanned — the site's session outlives our copy. */
function signOutLinks(sites) {
  const box = $("signout-links");
  box.replaceChildren(...[...new Set(sites)].filter(signOutUrl).map((s) =>
    el("button", { className: "link", textContent: `Sign out at ${s} ↗`,
                   on: { click: () => chrome.tabs.create({ url: signOutUrl(s) }) } })));
}

async function currentTab() {
  const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
  const host = t && t.url ? hostOf(t.url) : null;
  return host ? { id: t.id, host } : null;
}

// ── the single-site panel, with the other domains (A) ──────────────────────────────────────────────────────

function domainRow(domain, denied, checked = false) {
  const id = `d-${domain}`;
  return el("div", { className: "check" },
    el("input", { type: "checkbox", id, value: domain, disabled: !!denied, checked: checked && !denied }),
    el("label", { htmlFor: id, textContent: denied ? `${domain} — default-denied (${denied})` : domain }));
}

/** Ask the intake which of `sites` are denied, for those not asked yet. The popup has no matcher: a site it could
 *  not ask about is shown as not denied, and the server still refuses it at the send. */
async function check(sites) {
  for (const q of checkQueries(sites.filter((x) => !verdicts.has(x)))) {
    const r = await call(`/v1/check?${q}`);
    if (!r.ok) {
      say(`Could not ask the intake which sites are denied (${r.body.error || `HTTP ${r.status}`}); it still refuses a denied one.`, "bad");
      return false;
    }
    for (const v of r.body.verdicts || []) verdicts.set(v.site, v.denied_by || null);
  }
  return true;
}

async function renderDomains(extraTyped = []) {
  const site = $("site").value;
  const keep = new Set(tickedDomains());
  const all = [...hosts, ...extraTyped];
  await check(extraDomainCandidates(site, all, null).map((c) => c.domain));
  const cands = extraDomainCandidates(site, all, verdicts);
  $("domains").replaceChildren(...(cands.length ? cands.map((c) => domainRow(c.domain, c.denied, keep.has(c.domain)))
    : [el("p", { className: "muted", textContent: "This page loads from no other domain. Add one below if its login lives elsewhere." })]));
}

function tickedDomains() {
  return [...$("domains").querySelectorAll("input[type=checkbox]:checked")].map((i) => i.value);
}

async function addDomain() {
  const raw = $("domain-add").value.trim().toLowerCase();
  const host = hostOf(/^https?:\/\//.test(raw) ? raw : `https://${raw}/`);
  const [d] = host ? siteCandidates(host) : [];
  const site = $("site").value;
  if (!d || siteProblem(d)) return say(`${raw || "(empty)"} is not a domain name.`, "bad");
  if (within(d, site) || within(site, d)) return say(`${d} is ${site} itself — its cookies are already included.`);
  await check([d]);
  const pattern = deniedOf(d, verdicts);
  if (pattern) return say(`${d} is default-denied (${pattern}); the server refuses an entry that includes it.`, "bad");
  say("");
  await renderDomains([d]);
  const box = $("domains").querySelector(`input[value="${CSS.escape(d)}"]`);
  if (box) box.checked = true;
  $("domain-add").value = "";
}

async function refreshSiteStatus() {
  const site = $("site").value;
  const status = $("site-status");
  await check([...$("site").options].map((o) => o.value));   // every candidate in the picker, in one call
  const pattern = deniedOf(site, verdicts);
  $("prepare").disabled = !!pattern;
  $("revoke-this").disabled = !site;
  if (pattern) {
    status.textContent = `${site} is default-denied (${pattern}). The server refuses it too; only the owner un-denies a site, in the policy.`;
    status.className = "status bad";
  } else {
    status.textContent = "";
    status.className = "status";
  }
  await renderDomains();
}

async function render() {
  say("");
  for (const p of ["confirm-panel", "tabs-panel"]) show(p, false);
  pending = [];
  tab = await currentTab();
  const token = await getToken();
  show("signin", !token);
  show("signout", !!token);
  $("who").textContent = token ? "signed in" : "";
  if (!token) {
    show("site-panel", false);
    show("sessions-panel", false);
    return;
  }
  const r = await call("/v1/config");
  if (!r.ok) {
    if (r.status === 401) return render();
    return say(r.body.error || `the intake answered HTTP ${r.status}`, "bad");
  }
  config = r.body;
  show("sessions-panel", true);
  const ttls = ttlChoices(config);
  fill($("ttl"), ttls, ttls.includes(config.default_ttl) ? config.default_ttl : ttls[0]);
  const sites = tab ? siteCandidates(tab.host) : [];
  if (!sites.length) {
    show("site-panel", true);
    for (const id of ["site", "site-status", "domains-box", "prepare"]) $(id).hidden = true;
    $("revoke-this").disabled = true;
    return say("This tab is not a website with a name — open the site you want to lend, or use Several open tabs.");
  }
  for (const id of ["site", "site-status", "domains-box", "prepare"]) $(id).hidden = false;
  hosts = await pageHosts(chrome, tab.id);       // under activeTab: the page this popup was opened on, only
  fill($("site"), sites, sites[0]);
  show("site-panel", true);
  await refreshSiteStatus();
}

// ── the confirm panel, for one entry or several ────────────────────────────────────────────────────────────

async function confirm(entries) {
  // Must run first inside the click: a permission prompt needs a user gesture. Remembered first, because on some
  // browsers the prompt closes this popup (lib/send.js → takePreparing).
  await rememberPreparing(chrome, entries);
  const granted = await askForEntries(chrome, entries);
  await forgetPreparing(chrome);
  if (!granted) return say("No permission to read those cookies — nothing was sent.", "bad");
  await showConfirm(entries);
}

/** The confirm panel for entries whose permission is held: names only, never a value. */
async function showConfirm(entries) {
  askedFor = entries;
  const read = [];
  for (const e of entries) read.push({ entry: e, ...(await readNames(chrome, e)) });
  const usable = read.filter((r) => r.names[r.entry.site] || Object.keys(r.names).length);
  if (!usable.length) {
    await release();
    return say("This browser holds no cookies for that — sign in there first.", "bad");
  }
  pending = usable.map((r) => ({ ...r.entry, domains: (r.entry.domains || []).filter((d) => r.names[d]) }));
  let total = 0;
  $("names").replaceChildren(...read.flatMap((r) => {
    const head = el("p", { className: "entry", textContent: `${r.site} — ${r.entry.ttl}` });
    const blocks = Object.entries(r.names).map(([d, names]) => {
      total += names.length;
      return el("div", {}, el("p", { className: "muted", textContent: d === r.site ? d : `${d} (with ${r.site})` }),
        el("ul", {}, ...names.map((n) => el("li", { textContent: n }))));
    });
    const gone = r.empty.map((d) => el("p", { className: "muted",
      textContent: d === r.site ? `${d}: no cookies — not sent` : `${d}: no cookies — left out` }));
    return [head, ...blocks, ...gone];
  }));
  const n = pending.length;
  $("send").textContent = n === 1 ? `Send ${total} cookie${total === 1 ? "" : "s"} for ${pending[0].ttl}`
    : `Send ${n} sites (${total} cookies)`;
  for (const p of ["site-panel", "tabs-panel"]) show(p, false);
  show("confirm-panel", true);
}

async function prepare() {
  say("");
  await confirm([{ site: $("site").value, ttl: $("ttl").value, domains: tickedDomains() }]);
}

async function release() {
  const was = askedFor;
  askedFor = [];
  if (was.length) await releaseEntries(chrome, was);
}

async function cancel() {
  await release();
  await render();
}

function sentLine(a) {
  const doms = a.domains && a.domains.length ? ` (+ ${a.domains.join(", ")})` : "";
  const lines = [`Sent ${a.site}${doms}: ${a.cookies} cookie(s), usable by the agents until ${a.expires} (${a.ttl}).`];
  if (a.dropped && a.dropped.length) lines.push(`  Dropped (another site's): ${a.dropped.join(", ")}`);
  if (a.grant_note) lines.push(`  ⚠ ${a.grant_note}`);
  return lines.join("\n");
}

async function send() {
  const entries = pending;
  if (!entries.length) return;
  $("send").disabled = true;
  try {
    const device = deviceLabel(navigator);
    const many = entries.length > 1;
    // read at the send, straight into the body — no variable outlives this call
    const body = many
      ? { device, sessions: await Promise.all(entries.map(async (e) => ({ site: e.site, ttl: e.ttl, domains: e.domains,
                                                                        cookies: await entryCookies(chrome, e) }))) }
      : { device, site: entries[0].site, ttl: entries[0].ttl, domains: entries[0].domains,
          cookies: await entryCookies(chrome, entries[0]) };
    const r = await call("/v1/sessions", { method: "POST", body });
    await release();
    await render();
    if (!r.ok) return say(r.body.error || `the intake answered HTTP ${r.status}`, "bad");
    if (!many) return say(sentLine(r.body), "ok");
    const lines = r.body.results.map((x) => (x.ok ? sentLine(x) : `NOT sent ${x.site}: ${x.error}`));
    say(`${r.body.sent} of ${r.body.of} sent.\n${lines.join("\n")}`, r.body.sent === r.body.of ? "ok" : "bad");
  } finally {
    $("send").disabled = false;
  }
}

// ── several open tabs (B) ──────────────────────────────────────────────────────────────────────────────────

async function chooseTabs() {
  say("");
  const tabs = await openTabs(chrome);           // asks for "tabs" in this click, drops it after the read
  if (tabs === null) return say("No permission to list the open tabs — nothing was read.", "bad");
  if (!tabSites(tabs, null).length) return say("No open tab is a website with a name.");
  await check(tabSites(tabs, null).map((r) => r.site));
  const rows = tabSites(tabs, verdicts);
  const ttls = ttlChoices(config);
  $("tab-rows").querySelector("tbody").replaceChildren(...rows.map((row, i) => {
    const ttl = el("select", { className: "ttl", "aria-labelledby": `tabs-lifetime-h tab-site-${i}` });
    fill(ttl, ttls, ttls.includes(config.default_ttl) ? config.default_ttl : ttls[0]);
    // the tab's page title is SHOWN, under the site (a `title` tooltip is unreachable by keyboard and touch), and
    // describes the checkbox — the label stays the site, so the lifetime select's name stays short
    const page = row.title && row.title !== row.site ? row.title : "";
    return el("tr", {},
      el("td", {}, el("input", { type: "checkbox", id: `tab-${i}`, value: row.site, disabled: !!row.denied,
                                 ...(page ? { "aria-describedby": `tab-page-${i}` } : {}) })),
      el("td", {}, el("label", { htmlFor: `tab-${i}`, id: `tab-site-${i}`,
                                 textContent: row.denied ? `${row.site} — default-denied` : row.site }),
        ...(page ? [el("span", { className: "sub", id: `tab-page-${i}`, textContent: page })] : [])),
      el("td", {}, ttl));
  }));
  show("site-panel", false);
  show("tabs-panel", true);
}

async function reviewTabs() {
  const entries = [...$("tab-rows").querySelectorAll("tbody tr")]
    .filter((tr) => tr.querySelector("input:checked"))
    .map((tr) => ({ site: tr.querySelector("input").value, ttl: tr.querySelector("select").value, domains: [] }));
  if (!entries.length) return say("Tick at least one site.");
  if (entries.length > 10) return say("At most 10 sites in one send.", "bad");
  await confirm(entries);
}

// ── list and revoke ────────────────────────────────────────────────────────────────────────────────────────

// A second click within 5 s confirms (window.confirm() can close an extension popup on some platforms).
let armed = { what: null, until: 0 };

function arm(what, prompt) {
  if (armed.what !== what || Date.now() > armed.until) {
    armed = { what, until: Date.now() + 5000 };
    say(prompt);
    return false;
  }
  armed = { what: null, until: 0 };
  return true;
}

async function revoke(site) {
  if (!arm(`one:${site}`, `Click Revoke again to destroy our copy of ${site}'s session.`)) return;
  const r = await call(`/v1/sessions/${encodeURIComponent(site)}`, { method: "DELETE" });
  const note = r.body.note || r.body.error || `the intake answered HTTP ${r.status}`;
  say(note, r.ok ? "ok" : (r.status === 404 ? "" : "bad"));
  signOutLinks([site, ...(r.body.domains || [])]);         // even after a 404: it may still be live there
  if (!$("sessions").hidden) await list(false);
}

async function revokeAll() {
  if (!arm("all", "Click Revoke all again to destroy EVERY session lent to the agents.")) return;
  const r = await call("/v1/sessions", { method: "DELETE" });
  const done = r.body.revoked || [];
  say(r.body.note || r.body.error || `the intake answered HTTP ${r.status}`, r.ok ? "ok" : "bad");
  signOutLinks(done.flatMap((x) => [x.site, ...(x.domains || [])]));
  if (!$("sessions").hidden) await list(false);
}

async function list(announce = true) {
  const r = await call("/v1/sessions");
  if (!r.ok) return say(r.body.error || `the intake answered HTTP ${r.status}`, "bad");
  const rows = r.body.sessions || [];
  $("sessions").querySelector("tbody").replaceChildren(...rows.map((s) => {
    // the entry's other domains are SHOWN, under the site — not counted with the names left to a tooltip
    const more = s.domains && s.domains.length ? [el("span", { className: "sub", textContent: `+ ${s.domains.join(", ")}` })] : [];
    return el("tr", {},
      el("td", {}, s.site, ...more),
      el("td", { textContent: s.live ? remaining(s.expires_in_s) : "EXPIRED" }),
      el("td", { textContent: s.source }),
      el("td", {}, el("button", { className: "link danger", textContent: "Revoke", "aria-label": `Revoke ${s.site}`,
                                  on: { click: () => revoke(s.site) } })));
  }));
  show("sessions", rows.length > 0);
  if (!rows.length && announce) say("No sessions are lent to the agents.");
}

$("signin").addEventListener("click", async () => {
  say("Signing in through authentik…");
  const r = await chrome.runtime.sendMessage({ type: "login" });
  if (!r || !r.ok) return say(`Sign-in failed: ${r ? r.error : "no answer"}`, "bad");
  await render();
});
$("signout").addEventListener("click", async () => { await clearToken(); await render(); });
$("site").addEventListener("change", refreshSiteStatus);
// Enter or the Add button: the form's own submission, never a keydown handler — the browser does not submit on the
// Enter that confirms an IME composition, so a half-composed domain is never added.
$("domain-add-form").addEventListener("submit", (e) => { e.preventDefault(); addDomain(); });
$("prepare").addEventListener("click", prepare);
$("tabs").addEventListener("click", chooseTabs);
$("tabs-review").addEventListener("click", reviewTabs);
$("tabs-cancel").addEventListener("click", render);
$("cancel").addEventListener("click", cancel);
$("send").addEventListener("click", send);
$("list").addEventListener("click", () => list());
$("revoke-this").addEventListener("click", () => revoke($("site").value));
$("revoke-all").addEventListener("click", revokeAll);

// At open: resume a Prepare whose permission prompt closed the popup, or give back any grant left standing.
(async () => {
  const resumed = await takePreparing(chrome);
  await render();
  if (resumed && !$("site-panel").hidden) {
    await showConfirm(resumed);
    if (!$("confirm-panel").hidden) say("Picked up where the permission prompt closed this popup — check the names, then Send.");
  } else if (resumed) {
    await releaseEntries(chrome, resumed);      // signed out meanwhile: nothing to resume into
  }
})();
