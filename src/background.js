// The service worker does ONE thing: sign in. launchWebAuthFlow opens a window, which closes the popup, so the
// flow must live here or its answer is lost with the popup.
//
// ⚠ The token goes to chrome.storage.session only — memory, cleared when the browser closes, readable by this
//   extension's own pages and never by a content script (there are none, and the access level is pinned below).
// ⚠ On startup and install, every OPTIONAL permission still held (site hosts, "tabs") is dropped: a site's permission exists only
//   between "Send this site…" and the send, and a popup closed mid-way must not leave standing access to a site.
import { CONFIG } from "./config.js";

chrome.storage.session.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });

async function dropStandingSitePermissions() {
  const m = chrome.runtime.getManifest();
  const fixed = new Set(m.host_permissions || []);
  const optional = new Set(m.optional_permissions || []);       // "tabs": held only while the tab list is read
  const { origins = [], permissions = [] } = await chrome.permissions.getAll();
  const extra = origins.filter((o) => !fixed.has(o));
  const held = permissions.filter((p) => optional.has(p));
  if (extra.length || held.length) await chrome.permissions.remove({ origins: extra, permissions: held });
}
chrome.runtime.onStartup.addListener(dropStandingSitePermissions);
chrome.runtime.onInstalled.addListener(dropStandingSitePermissions);

function b64url(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function login() {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const state = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const redirect = chrome.identity.getRedirectURL();          // https://<extension id>.chromiumapp.org/
  const url = new URL(CONFIG.authorizeUrl);
  url.search = new URLSearchParams({
    client_id: CONFIG.clientId, response_type: "code", redirect_uri: redirect, scope: CONFIG.scope,
    state, code_challenge: challenge, code_challenge_method: "S256",
  }).toString();
  const final = await chrome.identity.launchWebAuthFlow({ url: url.href, interactive: true });
  const back = new URL(final);
  if (back.searchParams.get("state") !== state) throw new Error("the sign-in answer does not match this request");
  if (back.searchParams.get("error")) throw new Error(`authentik: ${back.searchParams.get("error")}`);
  const code = back.searchParams.get("code");
  if (!code) throw new Error("authentik returned no code");
  const r = await fetch(CONFIG.intake + "/v1/token", {
    method: "POST", credentials: "omit", cache: "no-store", headers: { "content-type": "application/json" },
    body: JSON.stringify({ code, code_verifier: verifier, redirect_uri: redirect }),
  });
  let a = {};
  try { a = await r.json(); } catch { /* keep {} */ }
  if (!r.ok || typeof a.access_token !== "string") throw new Error(a.error || `the intake answered HTTP ${r.status}`);
  const lifetime = Math.max(30, (Number(a.expires_in) || 300) - 30) * 1000;
  await chrome.storage.session.set({ auth: { token: a.access_token, exp: Date.now() + lifetime } });
  return { ok: true };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || msg?.type !== "login") return false;
  login().then(sendResponse, (e) => sendResponse({ ok: false, error: String(e?.message || e) }));
  return true;   // answer asynchronously
});
