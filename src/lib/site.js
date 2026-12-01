// Pure logic for the popup — no chrome.*, no network — so tests/site.test.mjs runs it under node.
//
// ⚠ THE SERVER IS THE ENFORCER, AND THE ONLY MATCHER. The popup greys out what the intake's GET /v1/check says is
//   denied — decided by the broker's policy.py, the code every send passes (kubi#559) — and holds no copy of the
//   deny list or of its glob rules. `verdicts` below is that answer: a Map of site -> the pattern that denies it,
//   or null. It only offers lifetimes /v1/config says the server takes; the server checks the ttl again.

// Public suffixes of two labels the owner is likely to meet. Not the whole Public Suffix List, deliberately: the
// guess only picks the DEFAULT in the site picker, and the owner can choose any other suffix of the host there.
const MULTI_LABEL_SUFFIXES = new Set([
  "co.uk", "org.uk", "ac.uk", "gov.uk", "me.uk", "ltd.uk", "plc.uk",
  "com.au", "net.au", "org.au", "co.nz", "org.nz", "co.jp", "ne.jp", "or.jp", "co.kr",
  "com.br", "com.mx", "com.ar", "co.in", "co.za", "com.cn", "com.hk", "com.sg", "com.tr", "co.il",
  "github.io", "gitlab.io", "pages.dev", "netlify.app", "vercel.app", "blogspot.com",
]);

/** The page's hostname, lower-case, or null for anything that is not an http(s) site with a name. */
export function hostOf(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  if (!host || host.startsWith("[") || /^[0-9.]+$/.test(host)) return null;
  return host;
}

/** Every suffix of `host` that could be a site, registrable domain first; [] if the host has under two labels. */
export function siteCandidates(host) {
  const labels = host.split(".");
  if (labels.length < 2) return [];
  const all = [];
  for (let i = labels.length - 2; i >= 0; i--) all.push(labels.slice(i).join("."));
  const start = MULTI_LABEL_SUFFIXES.has(all[0]) ? 1 : 0;   // skip a bare public suffix ("co.uk")
  return all.slice(start);
}

const LABEL = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

/** Why `site` is not a site name, or null — the intake's validate_site (baoctl validateSite). */
export function siteProblem(site) {
  if (typeof site !== "string" || site === "") return "empty";
  if (site.length > 253) return "longer than 253 characters";
  if (/[/:]/.test(site)) return "a hostname, not a URL";
  if (site !== site.toLowerCase()) return "not lowercase";
  const labels = site.split(".");
  if (labels.length < 2) return "needs at least two labels";
  for (const l of labels) {
    if (l === "") return "an empty label";
    if (l.length > 63 || !LABEL.test(l)) return `label "${l}" is not 1-63 of [a-z0-9-]`;
  }
  if (/^[0-9]+$/.test(labels[labels.length - 1])) return "an all-numeric last label reads as an IP address";
  return null;
}

/** The /v1/check query strings for `sites`: each site once, at most `max` per call (the intake's MAX_CHECK). */
export function checkQueries(sites, max = 50) {
  const uniq = [...new Set((sites || []).filter((x) => typeof x === "string" && x))];
  const out = [];
  for (let i = 0; i < uniq.length; i += max) {
    out.push(uniq.slice(i, i + max).map((x) => `site=${encodeURIComponent(x)}`).join("&"));
  }
  return out;
}

/** The deny pattern the intake named for `site`, or null — including when it was not asked (the server decides). */
export function deniedOf(site, verdicts) {
  return (verdicts && verdicts.get(site)) || null;
}

const UNIT = { s: 1, m: 60, h: 3600, d: 86400 };

/** `<int><s|m|h|d>` in seconds, or null. */
export function durationSeconds(s) {
  const m = /^([0-9]{1,7})([smhd])$/.exec(String(s ?? "").trim());
  if (!m || Number(m[1]) <= 0) return null;
  return Number(m[1]) * UNIT[m[2]];
}

/** The TTL picker's choices: the usual ones within the policy's cap, the default always among them. */
export function ttlChoices(cfg) {
  const cap = durationSeconds(cfg.max_ttl) ?? 7 * 86400;
  const def = cfg.default_ttl || "24h";
  const set = ["1h", "6h", "24h", "3d", "7d"].filter((t) => durationSeconds(t) <= cap);
  if (!set.includes(def) && durationSeconds(def) !== null && durationSeconds(def) <= cap) set.push(def);
  return set.sort((a, b) => durationSeconds(a) - durationSeconds(b));
}

/** The optional host permissions that let chrome.cookies read `site` and its subdomains — and nothing else. */
export function originsFor(site) {
  return [`https://*.${site}/*`, `http://*.${site}/*`];
}

/** A chrome.cookies.Cookie as the intake takes it: the fields session-send's JSON path reads, nothing more. */
export function toWire(c) {
  return {
    name: c.name, value: c.value, domain: c.domain, path: c.path, secure: !!c.secure, httpOnly: !!c.httpOnly,
    sameSite: c.sameSite ?? null, session: !!c.session,
    expirationDate: c.session ? null : (typeof c.expirationDate === "number" ? c.expirationDate : null),
  };
}

/** "Brave on Linux" — the device label the intake's audit line carries. Never anything identifying beyond that. */
export function deviceLabel(nav) {
  const brand = nav && nav.brave ? "Brave" : "Chrome";
  const platform = (nav && nav.userAgentData && nav.userAgentData.platform) || "desktop";
  return `${brand} on ${platform}`;
}

/** "3h12m" / "2d4h" / "EXPIRED" — the list's time left, coarse like `estate bao session-list`. */
export function remaining(seconds) {
  if (!(seconds > 0)) return "EXPIRED";
  const d = Math.floor(seconds / 86400), h = Math.floor((seconds % 86400) / 3600), m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d${h}h`;
  if (h > 0) return `${h}h${m}m`;
  return m > 0 ? `${m}m` : "<1m";
}

// ── kubi#549: one login over several domains (A), several tabs in one send (B), sign-out links ───────────────

/** Is `host` the domain `d` or under it (a cookie's domain without its leading dot)? */
export function within(host, d) {
  const h = String(host || "").toLowerCase().replace(/^\./, "");
  const dd = String(d || "").toLowerCase().replace(/^\./, "");
  return h === dd || h.endsWith("." + dd);
}

/** The OTHER domains the page at `site` talks to, as the popup offers them for ticking: the registrable guess of
 *  each host, outside the site, deduplicated, each with the deny pattern the intake named for it (the server
 *  refuses a send carrying one, as it refuses the site itself). Hosts come from the page and are untrusted:
 *  anything that is not a site name is dropped. */
export function extraDomainCandidates(site, hosts, verdicts) {
  const seen = new Map();
  for (const h of hosts || []) {
    const host = typeof h === "string" ? h.toLowerCase().replace(/\.$/, "") : "";
    if (!host || within(host, site) || /^[0-9.]+$/.test(host) || host.startsWith("[")) continue;
    const [domain] = siteCandidates(host);
    if (!domain || siteProblem(domain) !== null || within(site, domain) || seen.has(domain)) continue;
    seen.set(domain, { domain, denied: deniedOf(domain, verdicts) });
  }
  return [...seen.values()].sort((a, b) => a.domain.localeCompare(b.domain));
}

/** The optional host permissions for several sites at once — one prompt, one gesture. */
export function originsForAll(sites) {
  return [...new Set((sites || []).flatMap(originsFor))];
}

/** The open tabs' sites for the multi-select (B): one row per registrable guess, first tab's title kept. */
export function tabSites(tabs, verdicts) {
  const rows = new Map();
  for (const t of tabs || []) {
    const host = t && t.url ? hostOf(t.url) : null;
    if (!host) continue;
    const [s] = siteCandidates(host);
    if (!s || rows.has(s)) continue;
    rows.set(s, { site: s, title: String((t && t.title) || "").slice(0, 80), denied: deniedOf(s, verdicts) });
  }
  return [...rows.values()].sort((a, b) => a.site.localeCompare(b.site));
}

/** Where "Sign out at <site>" sends the owner: the site's own front page, in a new tab — revoking our copy does not
 *  end the session there, and only the site can (its account menu, or its sessions/devices page). */
export function signOutUrl(site) {
  return siteProblem(site) === null ? `https://${site}/` : null;
}
