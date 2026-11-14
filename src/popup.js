// The popup: "Send this site", the sessions list, revoke.
//
// ⚠ A COOKIE VALUE IS A LIVE LOGIN. It is read from chrome.cookies only at the moment of the send, goes straight
//   into the request body, and is never logged, shown, stored or kept in a variable past that call. The popup
//   shows NAMES only, and builds every piece of page text with textContent, never innerHTML.
// ⚠ A site's host permission exists only while it is needed: requested at the click (for THAT site and its
//   subdomains), removed after the send or the cancel. background.js drops any left over by a closed popup.
import { call, clearToken, getToken } from "./lib/api.js";
import { deniedBy, deviceLabel, hostOf, originsFor, remaining, siteCandidates, toWire, ttlChoices } from "./lib/site.js";

const $ = (id) => document.getElementById(id);
let config = null;          // the intake's /v1/config: deny list and lifetimes, the ones the server enforces
let host = null;

function show(id, on) { $(id).hidden = !on; }

function say(text, kind = "") {
  const r = $("result");
  r.textContent = text;
  r.className = `status ${kind}`;
  r.hidden = !text;
}

function fill(select, values, chosen) {
  select.replaceChildren(...values.map((v) => {
    const o = document.createElement("option");
    o.value = o.textContent = v;
    o.selected = v === chosen;
    return o;
  }));
}

async function currentHost() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab && tab.url ? hostOf(tab.url) : null;
}

function refreshSiteStatus() {
  const site = $("site").value;
  const status = $("site-status");
  const pattern = config ? deniedBy(site, config) : null;
  $("prepare").disabled = !!pattern;
  $("revoke-this").disabled = !site;
  if (pattern) {
    status.textContent = `${site} is default-denied (${pattern}). The server refuses it too; only the owner un-denies a site, in the policy.`;
    status.className = "status bad";
  } else {
    status.textContent = "";
    status.className = "status";
  }
}

async function render() {
  say("");
  show("confirm-panel", false);
  host = await currentHost();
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
  const sites = host ? siteCandidates(host) : [];
  if (!sites.length) {
    show("site-panel", false);
    $("revoke-this").disabled = true;
    return say("This tab is not a website with a name — open the site you want to lend first.");
  }
  fill($("site"), sites, sites[0]);
  const ttls = ttlChoices(config);
  fill($("ttl"), ttls, ttls.includes(config.default_ttl) ? config.default_ttl : ttls[0]);
  show("site-panel", true);
  refreshSiteStatus();
}

async function readCookieNames(site) {
  const cookies = await chrome.cookies.getAll({ domain: site });
  return cookies.map((c) => c.name);       // names only: the cookie objects are dropped here
}

async function prepare() {
  const site = $("site").value;
  say("");
  // Must run inside the click: a permission prompt needs a user gesture.
  const granted = await chrome.permissions.request({ origins: originsFor(site) });
  if (!granted) return say(`No permission to read ${site}'s cookies — nothing was sent.`, "bad");
  const names = await readCookieNames(site);
  if (!names.length) {
    await chrome.permissions.remove({ origins: originsFor(site) });
    return say(`This browser holds no cookies for ${site} — sign in there first.`, "bad");
  }
  $("names").replaceChildren(...names.sort().map((n) => {
    const li = document.createElement("li");
    li.textContent = n;
    return li;
  }));
  $("send").textContent = `Send ${names.length} cookie${names.length === 1 ? "" : "s"} for ${$("ttl").value}`;
  show("site-panel", false);
  show("confirm-panel", true);
}

async function cancel() {
  await chrome.permissions.remove({ origins: originsFor($("site").value) });
  await render();
}

async function send() {
  const site = $("site").value;
  $("send").disabled = true;
  try {
    const r = await call("/v1/sessions", {
      method: "POST",
      // read at the send, straight into the body — no variable outlives this call
      body: { site, ttl: $("ttl").value, device: deviceLabel(navigator),
              cookies: (await chrome.cookies.getAll({ domain: site })).map(toWire) },
    });
    await chrome.permissions.remove({ origins: originsFor(site) });
    await render();
    if (!r.ok) return say(r.body.error || `the intake answered HTTP ${r.status}`, "bad");
    const a = r.body;
    const lines = [`Sent ${a.site}: ${a.cookies} cookie(s), usable by the agents until ${a.expires} (${a.ttl}).`];
    if (a.dropped && a.dropped.length) lines.push(`Dropped (another site's): ${a.dropped.join(", ")}`);
    if (a.grant_note) lines.push(`⚠ ${a.grant_note}`);
    say(lines.join("\n"), "ok");
  } finally {
    $("send").disabled = false;
  }
}

// A second click within 5 s confirms (window.confirm() can close an extension popup on some platforms).
let armed = { site: null, until: 0 };

async function revoke(site) {
  if (armed.site !== site || Date.now() > armed.until) {
    armed = { site, until: Date.now() + 5000 };
    return say(`Click Revoke again to destroy our copy of ${site}'s session.`);
  }
  armed = { site: null, until: 0 };
  const r =await call(`/v1/sessions/${encodeURIComponent(site)}`, { method: "DELETE" });
  const note = r.body.note || r.body.error || `the intake answered HTTP ${r.status}`;
  say(note, r.ok ? "ok" : (r.status === 404 ? "" : "bad"));
  if (!$("sessions").hidden) await list();
}

async function list() {
  const r = await call("/v1/sessions");
  if (!r.ok) return say(r.body.error || `the intake answered HTTP ${r.status}`, "bad");
  const rows = r.body.sessions || [];
  const tbody = $("sessions").querySelector("tbody");
  tbody.replaceChildren(...rows.map((s) => {
    const tr = document.createElement("tr");
    for (const text of [s.site, s.live ? remaining(s.expires_in_s) : "EXPIRED", s.source]) {
      const td = document.createElement("td");
      td.textContent = text;
      tr.append(td);
    }
    const td = document.createElement("td");
    const b = document.createElement("button");
    b.className = "link danger";
    b.textContent = "Revoke";
    b.addEventListener("click", () => revoke(s.site));
    td.append(b);
    tr.append(td);
    return tr;
  }));
  show("sessions", rows.length > 0);
  if (!rows.length) say("No sessions are lent to the agents.");
}

$("signin").addEventListener("click", async () => {
  say("Signing in through authentik…");
  const r = await chrome.runtime.sendMessage({ type: "login" });
  if (!r || !r.ok) return say(`Sign-in failed: ${r ? r.error : "no answer"}`, "bad");
  await render();
});
$("signout").addEventListener("click", async () => { await clearToken(); await render(); });
$("site").addEventListener("change", refreshSiteStatus);
$("prepare").addEventListener("click", prepare);
$("cancel").addEventListener("click", cancel);
$("send").addEventListener("click", send);
$("list").addEventListener("click", list);
$("revoke-this").addEventListener("click", () => revoke($("site").value));

render();
