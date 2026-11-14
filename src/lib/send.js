// The send's browser half, with `chrome` passed in — so tests/send.test.mjs drives it with a fake and checks the
// permission lifecycle, not just the arithmetic.
//
// ⚠ A COOKIE VALUE IS A LIVE LOGIN: `entryCookies` returns values for the request body and nothing else keeps
//   them; `readNames` returns NAMES only.
// ⚠ A HOST PERMISSION EXISTS ONLY WHILE IT IS NEEDED: asked for at the click (every domain of every entry in ONE
//   prompt), removed after the send or the cancel; the "tabs" permission (B) only while the tab list is read.
import { originsForAll, toWire, within } from "./site.js";

/** Runs IN THE PAGE (chrome.scripting, under activeTab): the hosts it loaded from. Self-contained by necessity. */
export function collectPageHosts() {
  const out = new Set([location.hostname]);
  const add = (u) => { try { out.add(new URL(u, location.href).hostname); } catch (e) { /* not a URL */ } };
  for (const e of performance.getEntriesByType("resource")) add(e.name);
  for (const el of document.querySelectorAll("iframe[src],form[action],script[src]")) add(el.src || el.action);
  return [...out].slice(0, 500);
}

/** The active tab's hosts, or [] if the page cannot be scripted (a store page, a PDF): the owner can still type. */
export async function pageHosts(chromeApi, tabId) {
  try {
    const res = await chromeApi.scripting.executeScript({ target: { tabId }, func: collectPageHosts });
    return (res || []).flatMap((r) => (Array.isArray(r.result) ? r.result : [])).filter((h) => typeof h === "string");
  } catch {
    return [];
  }
}

/** Every domain an entry spans: the site, then its ticked others. */
export function entryDomains(entry) {
  return [entry.site, ...(entry.domains || [])];
}

/** One permission prompt for every domain of every entry; false if the owner declined. */
export async function askForEntries(chromeApi, entries) {
  return chromeApi.permissions.request({ origins: originsForAll(entries.flatMap(entryDomains)) });
}

export async function releaseEntries(chromeApi, entries) {
  await chromeApi.permissions.remove({ origins: originsForAll(entries.flatMap(entryDomains)) });
}

async function cookiesOf(chromeApi, domain) {
  return (await chromeApi.cookies.getAll({ domain })).filter((c) => within(c.domain, domain));
}

/** {site, names: {domain: [names…]}, empty: [domains with no cookie]} — names only, for the confirm panel. */
export async function readNames(chromeApi, entry) {
  const names = {};
  const empty = [];
  for (const d of entryDomains(entry)) {
    const n = (await cookiesOf(chromeApi, d)).map((c) => c.name).sort();
    if (n.length) names[d] = n; else empty.push(d);
  }
  return { site: entry.site, names, empty };
}

/** The request body's cookies for one entry: each read from its own domain, deduplicated by domain/path/name. */
export async function entryCookies(chromeApi, entry) {
  const seen = new Set();
  const out = [];
  for (const d of entryDomains(entry)) {
    for (const c of await cookiesOf(chromeApi, d)) {
      const k = `${c.domain} ${c.path} ${c.name}`;
      if (!seen.has(k)) { seen.add(k); out.push(toWire(c)); }
    }
  }
  return out;
}

/** The open tabs (B), under the "tabs" permission held only for this read. null if the owner declined it. */
export async function openTabs(chromeApi) {
  if (!(await chromeApi.permissions.request({ permissions: ["tabs"] }))) return null;
  try {
    return (await chromeApi.tabs.query({})).map((t) => ({ url: t.url, title: t.title }));
  } finally {
    await chromeApi.permissions.remove({ permissions: ["tabs"] });
  }
}
